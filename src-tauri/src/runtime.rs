use chrono::{Local, TimeZone, Utc};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    env,
    ffi::OsString,
    path::{Path, PathBuf},
    process::Stdio,
    sync::atomic::{AtomicU64, Ordering},
    sync::Arc,
};
use tauri::{AppHandle, Emitter, State};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    process::{Child, Command},
    sync::{watch, Mutex},
};
use uuid::Uuid;

use crate::opencode_server;

static EVENT_ID: AtomicU64 = AtomicU64::new(1);

#[derive(Clone)]
pub struct AgentState {
    pub(crate) runs: Arc<Mutex<HashMap<String, watch::Sender<bool>>>>,
    pub(crate) open_code: Arc<Mutex<Value>>,
    pub(crate) opencode_servers: Arc<Mutex<opencode_server::ServerState>>,
}

impl Default for AgentState {
    fn default() -> Self {
        Self {
            runs: Arc::new(Mutex::new(HashMap::new())),
            open_code: Arc::new(Mutex::new(json!({
                "model": null,
                "provider": null,
                "reportedCostUsd": null,
                "sessionTokens": null
            }))),
            opencode_servers: Arc::new(Mutex::new(opencode_server::ServerState::default())),
        }
    }
}

fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

fn now_ms() -> u64 {
    Utc::now().timestamp_millis().max(0) as u64
}

pub(crate) fn emit_stream(app: &AppHandle, event: Value) {
    let _ = app.emit("agent-stream", event);
}

pub(crate) fn emit_raw(app: &AppHandle, session_id: &str, engine: &str, level: &str, payload: &str) {
    let _ = app.emit(
        "agent-raw-log",
        json!({
            "id": format!("log_{}_{}", now_iso(), EVENT_ID.fetch_add(1, Ordering::Relaxed)),
            "sessionId": session_id,
            "engine": engine,
            "timestamp": now_iso(),
            "level": level,
            "payload": payload,
        }),
    );
}

pub(crate) struct CliErrorInfo {
    pub detail: String,
    pub is_quota_error: bool,
    pub retry_at_ms: Option<u64>,
    pub error_type: Option<String>,
}

fn is_quota_text(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    [
        "quota", "free-limit", "free usage limit", "free messages", "limit reached",
        "token limit", "usage limit", "rate limit", "spend limit", "out of tokens",
        "no tokens remaining", "exhausted", "insufficient credits", "out of credits",
        "no credits", "billing", "payment required", "http 429", "status 429", "429",
        "resets at", "retry after", "try again in", "throttl", "ratelimit", "overloaded",
    ]
    .iter()
    .any(|needle| lower.contains(needle))
}

fn parse_epoch_ms(text: &str) -> Option<u64> {
    let text = text.trim();
    if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(text) {
        return Some(dt.timestamp_millis().max(0) as u64);
    }
    if let Ok(seconds) = text.parse::<u64>() {
        return Some(if seconds > 10_000_000_000 {
            seconds
        } else {
            seconds.saturating_mul(1000)
        });
    }
    None
}

fn parse_duration_to_ms(raw: &str, unit: &str) -> Option<u64> {
    let value = raw.trim().parse::<u64>().ok()?;
    let multiplier = match unit.to_ascii_lowercase().as_str() {
        "ms" => 1,
        "s" | "sec" | "secs" | "second" | "seconds" => 1000,
        "m" | "min" | "mins" | "minute" | "minutes" => 60_000,
        "h" | "hr" | "hrs" | "hour" | "hours" => 3_600_000,
        "d" | "day" | "days" => 86_400_000,
        _ => return None,
    };
    Some(value.saturating_mul(multiplier))
}

fn parse_reset_time_from_text(text: &str, now: u64) -> Option<u64> {
    let lower = text.to_ascii_lowercase();

    // "Resets at 2026-12-28T12:34:56Z" (ISO timestamp inside a message)
    if let Some(pos) = lower.find("resets at ") {
        let rest = text[pos + "resets at ".len()..].trim_start();
        let token: String = rest
            .chars()
            .take_while(|c| !matches!(c, '.' | ',' | ';' | ')' | ']' | '"' | ' '))
            .collect();
        if let Some(epoch) = parse_epoch_ms(&token) {
            return Some(epoch);
        }
    }

    // "Resets at 07:30" / "resets at 7:30 PM" (local clock time shown by the CLI)
    if let Some(pos) = lower.find("resets at ") {
        let rest = &lower[pos + "resets at ".len()..];
        let bytes = rest.as_bytes();
        let mut idx = 0;
        while idx + 4 < bytes.len() && bytes[idx].is_ascii_digit() {
            idx += 1;
        }
        if idx > 0 && idx + 1 < bytes.len() && bytes[idx] == b':' {
            let hour = rest[..idx].parse::<u32>().ok()?;
            let mut min_idx = idx + 1;
            while min_idx < bytes.len() && bytes[min_idx].is_ascii_digit() {
                min_idx += 1;
            }
            let minute = rest[idx + 1..min_idx].parse::<u32>().ok()?;
            let tail = &rest[min_idx..min_idx + 8.min(rest.len() - min_idx)];
            let is_pm = tail.contains("pm");
            let hour = if is_pm && hour < 12 { hour + 12 } else { hour };
            if hour < 24 && minute < 60 {
                let current = Local.timestamp_millis_opt(now as i64).single()?;
                let mut target = current
                    .date_naive()
                    .and_hms_opt(hour, minute, 0)?
                    .and_local_timezone(Local)
                    .single()?;
                if target.timestamp_millis() <= now as i64 {
                    target = target + chrono::Duration::days(1);
                }
                return Some(target.timestamp_millis().max(0) as u64);
            }
        }
    }

    // "Retry after 5m" / "Try again in 2h 15m" / "Try again shortly"
    for prefix in ["retry after ", "try again in ", "available in "] {
        if let Some(pos) = lower.find(prefix) {
            let rest = &lower[pos + prefix.len()..];
            let mut total = 0u64;
            let mut found = false;
            for token in rest.split(|c: char| !c.is_ascii_alphanumeric()) {
                if token.is_empty() {
                    continue;
                }
                let split = token
                    .find(|c: char| !c.is_ascii_digit())
                    .unwrap_or(token.len());
                if split == 0 {
                    continue;
                }
                if let Some(ms) = parse_duration_to_ms(&token[..split], &token[split..]) {
                    total = total.saturating_add(ms);
                    found = true;
                }
                if token == "shortly" {
                    return Some(now.saturating_add(60_000));
                }
            }
            if found && total > 0 {
                return Some(now.saturating_add(total));
            }
        }
    }
    None
}

fn find_retry_at(value: &Value, depth: usize, now: u64) -> Option<u64> {
    if depth > 12 {
        return None;
    }
    match value {
        Value::Object(object) => {
            for (key, child) in object {
                let lower = key.to_ascii_lowercase();
                if matches!(
                    lower.as_str(),
                    "retryafterms" | "retry_after_ms" | "retryafter" | "retry_after" | "retryafterhint"
                ) {
                    if let Some(number) = child.as_u64().or_else(|| child.as_str().and_then(|t| t.parse().ok())) {
                        // OpenCode uses milliseconds; small values are seconds.
                        let ms = if number <= 1000 {
                            number.saturating_mul(1000)
                        } else {
                            number
                        };
                        return Some(now.saturating_add(ms));
                    }
                    if let Some(text) = child.as_str() {
                        if let Some(epoch) = parse_reset_time_from_text(text, now) {
                            return Some(epoch);
                        }
                    }
                }
                if matches!(lower.as_str(), "resetsat" | "resetat" | "nextretryat" | "at" | "next") {
                    if let Some(text) = child.as_str() {
                        if let Some(epoch) = parse_epoch_ms(text) {
                            return Some(if epoch <= 10_000_000_000 {
                                now.saturating_add(epoch)
                            } else {
                                epoch
                            });
                        }
                        if let Some(epoch) = parse_reset_time_from_text(text, now) {
                            return Some(epoch);
                        }
                    }
                    if let Some(number) = child.as_u64() {
                        return Some(if number > 10_000_000_000 {
                            number
                        } else {
                            now.saturating_add(number)
                        });
                    }
                }
                if let Some(epoch) = find_retry_at(child, depth + 1, now) {
                    return Some(epoch);
                }
            }
            None
        }
        Value::Array(items) => items.iter().find_map(|item| find_retry_at(item, depth + 1, now)),
        Value::String(text) => serde_json::from_str::<Value>(text)
            .ok()
            .and_then(|nested| find_retry_at(&nested, depth + 1, now))
            .or_else(|| parse_reset_time_from_text(text, now)),
        _ => None,
    }
}

fn find_error_message(value: &Value, depth: usize) -> Option<String> {
    if depth > 12 {
        return None;
    }
    match value {
        Value::Object(object) => {
            if let Some(error) = object.get("error") {
                if let Some(message) = find_error_message(error, depth + 1) {
                    return Some(message);
                }
            }
            if let Some(message) = object.get("message").and_then(Value::as_str) {
                if !message.trim().is_empty() {
                    return Some(message.to_string());
                }
            }
            if let Some(message) = object.get("data").and_then(|d| d.get("message")).and_then(Value::as_str) {
                return Some(message.to_string());
            }
            if let Some(body) = object.get("body") {
                if let Some(message) = find_error_message(body, depth + 1) {
                    return Some(message);
                }
            }
            object.values().find_map(|child| find_error_message(child, depth + 1))
        }
        Value::Array(items) => items.iter().find_map(|item| find_error_message(item, depth + 1)),
        Value::String(text) => {
            let trimmed = text.trim();
            if trimmed.is_empty() {
                return None;
            }
            serde_json::from_str::<Value>(trimmed)
                .ok()
                .and_then(|nested| find_error_message(&nested, depth + 1))
                .or_else(|| Some(trimmed.to_string()))
        }
        _ => None,
    }
}

fn find_error_type(value: &Value, depth: usize) -> Option<String> {
    if depth > 8 {
        return None;
    }
    match value {
        Value::Object(object) => {
            if let Some(error) = object.get("error") {
                if let Some(kind) = find_error_type(error, depth + 1) {
                    return Some(kind);
                }
            }
            for key in ["type", "_tag", "name", "code", "kind"] {
                if let Some(text) = object.get(key).and_then(Value::as_str) {
                    let lower = text.to_ascii_lowercase();
                    if !text.is_empty() && lower != "unknown" && lower != "error" {
                        return Some(text.to_string());
                    }
                }
            }
            object.values().find_map(|child| find_error_type(child, depth + 1))
        }
        Value::Array(items) => items.iter().find_map(|item| find_error_type(item, depth + 1)),
        Value::String(text) => serde_json::from_str::<Value>(text)
            .ok()
            .and_then(|nested| find_error_type(&nested, depth + 1)),
        _ => None,
    }
}

pub(crate) fn parse_cli_error(line: &str, parsed: Option<&Value>) -> Option<CliErrorInfo> {
    let kind = parsed.and_then(|value| object_text(value, &["type", "event", "kind"])).unwrap_or("");
    let is_structured_error = parsed.is_some_and(|value| {
        kind.eq_ignore_ascii_case("error")
            || kind == "session.error"
            || kind == "session.execution.failed"
            || kind == "session.retry.scheduled"
            || value.get("error").is_some()
            || value.get("retryAfterMs").is_some()
    });
    if parsed.is_some() && !is_structured_error {
        return None;
    }
    let quota_ish = is_quota_text(line);
    if !is_structured_error && !(quota_ish && line.to_ascii_lowercase().starts_with("error")) {
        return None;
    }

    let now = now_ms();
    let detail = parsed
        .and_then(|value| find_error_message(value, 0))
        .unwrap_or_else(|| line.trim().to_string());
    let detail: String = detail.chars().take(1400).collect();
    let error_type = parsed.and_then(|value| find_error_type(value, 0));
    let retry_at_ms = parsed
        .and_then(|value| find_retry_at(value, 0, now))
        .or_else(|| parse_reset_time_from_text(&detail, now));
    let is_quota_error = quota_ish
        || is_quota_text(&detail)
        || error_type
            .as_ref()
            .is_some_and(|kind| is_quota_text(kind));

    Some(CliErrorInfo {
        detail: if detail.is_empty() { line.chars().take(500).collect() } else { detail },
        is_quota_error,
        retry_at_ms,
        error_type,
    })
}

pub(crate) fn emit_cli_error(app: &AppHandle, session_id: &str, engine: &str, line: &str) {
    let parsed = serde_json::from_str::<Value>(line).ok();
    let Some(info) = parse_cli_error(line, parsed.as_ref()) else {
        return;
    };
    let now = now_ms();
    emit_stream(
        app,
        json!({
            "type": "cli_error",
            "sessionId": session_id,
            "engine": engine,
            "detail": info.detail,
            "retryAfterMs": info.retry_at_ms.map(|at| at.saturating_sub(now)),
            "retryAt": info.retry_at_ms,
            "isQuotaError": info.is_quota_error,
            "errorType": info.error_type,
        }),
    );
}

pub(crate) fn resolve_cli(input: &str) -> Result<PathBuf, String> {
    let input = input.trim();
    if input.is_empty() {
        return Err("CLI path is empty. Set it in Settings.".into());
    }
    let direct = PathBuf::from(input);
    if direct.is_file() {
        return Ok(resolve_shim_target(&direct).unwrap_or(direct));
    }
    if direct.components().count() > 1 || input.contains('\\') || input.contains('/') {
        return Err(format!("CLI was not found: {input}"));
    }

    // Prefer native executables over shell shims across the entire PATH.
    // npm's `.ps1`/`.cmd` wrappers fail with STATUS_CONTROL_C_EXIT (0xc000013a)
    // when spawned from a GUI app with piped stdio, because they expect a console.
    let extensions = if cfg!(windows) {
        vec!["exe", "cmd", "bat", "ps1"]
    } else {
        vec![""]
    };
    let path_dirs: Vec<PathBuf> = env::split_paths(&env::var_os("PATH").unwrap_or_default()).collect();
    for extension in &extensions {
        for dir in &path_dirs {
            let candidate = if extension.is_empty() {
                dir.join(input)
            } else {
                dir.join(format!("{input}.{extension}"))
            };
            if !candidate.is_file() {
                continue;
            }
            if let Some(target) = resolve_shim_target(&candidate) {
                return Ok(target);
            }
            return Ok(candidate);
        }
    }
    Err(format!(
        "Could not find '{input}' on PATH. Set its full path in Settings."
    ))
}

#[cfg(windows)]
fn resolve_shim_target(shim: &Path) -> Option<PathBuf> {
    // npm creates `.cmd` / `.ps1` wrappers that forward to a binary inside
    // `node_modules/<package>/bin/<name>.exe`. Running those wrappers from a
    // GUI app with piped stdio can fail with STATUS_CONTROL_C_EXIT (0xc000013a)
    // or hang waiting for stdin, so launch the native binary directly.
    let content = std::fs::read_to_string(shim).ok()?;
    let base = shim.parent()?;
    let marker = content.find("node_modules")?;
    let tail = &content[marker..];
    let end = tail
        .find(|c: char| c == '"' || c == '\'' || c.is_whitespace())
        .unwrap_or(tail.len());
    let relative = tail[..end].trim_start_matches(|c| c == '/' || c == '\\');
    let candidate = base.join(relative);
    if candidate.is_file()
        && candidate
            .extension()
            .and_then(|ext| ext.to_str())
            .map(|ext| ext.eq_ignore_ascii_case("exe"))
            .unwrap_or(false)
    {
        return Some(candidate);
    }
    None
}

#[cfg(not(windows))]
fn resolve_shim_target(_shim: &Path) -> Option<PathBuf> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_npm_shim_to_native_executable() {
        let shim = PathBuf::from(r"C:\Users\Admin\AppData\Roaming\npm\opencode.cmd");
        if shim.is_file() {
            let resolved = resolve_cli("opencode").expect("opencode should resolve");
            assert_eq!(
                resolved.file_name().and_then(|name| name.to_str()),
                Some("opencode.exe")
            );
        }
    }

    #[test]
    fn parses_structured_quota_error_with_retry_after_ms() {
        let line = r#"{"type":"error","timestamp":1780384623,"sessionID":"ses_1","error":{"type":"unknown","message":"Quota exhausted. Resets at 2026-12-28T10:00:00Z. Check your account billing and usage limits.","retryAfterMs":3600000}}"#;
        let parsed = serde_json::from_str::<Value>(line).ok();
        let info = parse_cli_error(line, parsed.as_ref()).expect("should parse error");
        assert!(info.is_quota_error);
        assert_eq!(info.error_type, None);
        assert!(info.detail.contains("Quota exhausted"));
        assert!(info.retry_at_ms.is_some());
    }

    #[test]
    fn parses_reset_time_from_error_message() {
        let line = r#"{"type":"error","error":{"type":"unknown","message":"Quota exhausted. Resets at 07:30. Check your plan."}}"#;
        let parsed = serde_json::from_str::<Value>(line).ok();
        let info = parse_cli_error(line, parsed.as_ref()).expect("should parse error");
        assert!(info.is_quota_error);
        assert!(info.retry_at_ms.is_some());
    }

    #[test]
    fn parses_plain_text_quota_error() {
        let line = "Error: Free usage limit reached. Try again in 2h 15m";
        let info = parse_cli_error(line, None).expect("should parse plain text error");
        assert!(info.is_quota_error);
        assert!(info.retry_at_ms.is_some());
    }

    #[test]
    fn ignores_normal_text_events() {
        let line = r#"{"type":"text","text":"We hit the usage limit in the code"}"#;
        let parsed = serde_json::from_str::<Value>(line).ok();
        assert!(parse_cli_error(line, parsed.as_ref()).is_none());
    }

    #[test]
    fn extracts_meaningful_error_type() {
        let line = r#"{"type":"error","error":{"type":"RateLimit","message":"Too many requests"}}"#;
        let parsed = serde_json::from_str::<Value>(line).ok();
        let info = parse_cli_error(line, parsed.as_ref()).expect("should parse error");
        assert!(info.is_quota_error);
        assert_eq!(info.error_type.as_deref(), Some("RateLimit"));
    }
}

pub(crate) fn base_command(program: &Path, args: &[OsString]) -> Command {
    let extension = program
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    #[cfg(windows)]
    if extension == "ps1" {
        let mut command = Command::new("powershell.exe");
        command.args([
            "-NoLogo",
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
        ]);
        command.arg(program);
        command.args(args);
        return command;
    }
    #[cfg(windows)]
    if extension == "cmd" || extension == "bat" {
        let mut command = Command::new("cmd.exe");
        command.args(["/d", "/s", "/c"]);
        let mut line = format!("call \"{}\"", program.display());
        for arg in args {
            let value = arg.to_string_lossy();
            line.push(' ');
            line.push_str(&cmd_quote(&value));
        }
        command.arg(line);
        return command;
    }
    let mut command = Command::new(program);
    command.args(args);
    command
}

#[cfg(windows)]
fn cmd_quote(value: &str) -> String {
    // Arguments from the UI are passed separately to the CLI. Escape cmd.exe
    // metacharacters because a .cmd shim requires a command-shell hop.
    let escaped = value
        .replace('^', "^^")
        .replace('%', "%%")
        .replace('!', "^!")
        .replace('&', "^&")
        .replace('|', "^|")
        .replace('<', "^<")
        .replace('>', "^>");
    format!("\"{}\"", escaped.replace('"', "\\\""))
}

pub(crate) fn object_text<'a>(value: &'a Value, keys: &[&str]) -> Option<&'a str> {
    keys.iter()
        .find_map(|key| value.get(*key).and_then(Value::as_str))
}

pub(crate) fn number_at(value: &Value, keys: &[&str]) -> Option<u64> {
    keys.iter()
        .find_map(|key| value.get(*key).and_then(Value::as_u64))
}

fn map_cli_event(
    app: &AppHandle,
    state: &AgentState,
    session_id: &str,
    message_id: &str,
    engine: &str,
    line: &str,
    turn_tokens: &mut u64,
    turn_cost: &mut f64,
) {
    emit_cli_error(app, session_id, engine, line);
    let parsed: Value = match serde_json::from_str(line) {
        Ok(value) => value,
        Err(_) => {
            if !line.trim().is_empty() {
                emit_raw(app, session_id, engine, "stdout", line);
                emit_stream(
                    app,
                    json!({"type":"text_delta","sessionId":session_id,"messageId":message_id,"delta":format!("{}\n", line)}),
                );
            }
            return;
        }
    };

    emit_raw(app, session_id, engine, "stdout", line);
    let kind = object_text(&parsed, &["type", "event", "kind"]).unwrap_or("");
    let part = parsed
        .get("part")
        .or_else(|| parsed.get("item"))
        .unwrap_or(&parsed);
    let part_type = object_text(part, &["type", "kind"]).unwrap_or("");

    if engine == "opencode" {
        if let Some(cli_id) = object_text(&parsed, &["sessionID", "sessionId"]) {
            emit_stream(
                app,
                json!({"type":"session_linked","sessionId":session_id,"cliSessionId":cli_id}),
            );
        }
        if kind == "text" || part_type == "text" {
            if let Some(text) = part.get("text").and_then(Value::as_str) {
                emit_stream(
                    app,
                    json!({"type":"text_delta","sessionId":session_id,"messageId":message_id,"delta":text}),
                );
            }
        }
        if kind == "step_finish" || kind == "step-finish" || part_type == "step-finish" {
            if let Some(tokens) = part.get("tokens").or_else(|| parsed.get("tokens")) {
                let total = number_at(tokens, &["total"]).unwrap_or_else(|| {
                    number_at(tokens, &["input"]).unwrap_or(0)
                        + number_at(tokens, &["output"]).unwrap_or(0)
                        + number_at(tokens, &["reasoning"]).unwrap_or(0)
                });
                *turn_tokens = turn_tokens.saturating_add(total);
                let cost = part
                    .get("cost")
                    .or_else(|| parsed.get("cost"))
                    .and_then(Value::as_f64);
                if let Some(actual_cost) = cost {
                    *turn_cost += actual_cost;
                }
                let model = object_text(&parsed, &["modelID", "modelId"])
                    .or_else(|| object_text(part, &["modelID", "modelId"]))
                    .map(Value::from)
                    .unwrap_or(Value::Null);
                let provider = object_text(&parsed, &["providerID", "providerId"])
                    .or_else(|| object_text(part, &["providerID", "providerId"]))
                    .map(Value::from)
                    .unwrap_or(Value::Null);
                let status = json!({
                    "model": model,
                    "provider": provider,
                    "reportedCostUsd": *turn_cost,
                    "sessionTokens": *turn_tokens,
                });
                let state = state.open_code.clone();
                let status_for_task = status.clone();
                tauri::async_runtime::spawn(async move {
                    *state.lock().await = status_for_task;
                });
                emit_stream(
                    app,
                    json!({"type":"opencode_status_updated","status":status}),
                );
            }
        }
    } else {
        let low_kind = kind.to_ascii_lowercase();
        let low_part = part_type.to_ascii_lowercase();
        if low_kind.contains("usage") || low_part.contains("usage") {
            if let Some(usage) = parsed.get("usage").or_else(|| part.get("usage")) {
                let input =
                    number_at(usage, &["inputTokens", "input_tokens", "input"]).unwrap_or(0);
                let output =
                    number_at(usage, &["outputTokens", "output_tokens", "output"]).unwrap_or(0);
                let total = number_at(usage, &["totalTokens", "total_tokens", "total"])
                    .unwrap_or(input.saturating_add(output));
                *turn_tokens = total;
                emit_stream(
                    app,
                    json!({"type":"message_usage","sessionId":session_id,"messageId":message_id,"tokensUsed":total}),
                );
            }
        }

        let text = object_text(&parsed, &["delta", "text", "content"])
            .or_else(|| object_text(part, &["delta", "text", "content"]));
        if let Some(text) = text {
            let text_event = low_kind.contains("text")
                || low_kind.contains("assistant")
                || low_kind.contains("message")
                || low_part.contains("text");
            if text_event && !text.is_empty() {
                emit_stream(
                    app,
                    json!({"type":"text_delta","sessionId":session_id,"messageId":message_id,"delta":text}),
                );
            }
        }
    }

    let tool = object_text(part, &["tool", "name"]).unwrap_or("");
    if !tool.is_empty() || kind.contains("tool") || part_type.contains("tool") {
        let summary = if tool.is_empty() { kind } else { tool };
        emit_stream(
            app,
            json!({
                "type":"log_step",
                "sessionId":session_id,
                "messageId":message_id,
                "step":{
                    "id":format!("step_{}_{}", now_iso(), EVENT_ID.fetch_add(1, Ordering::Relaxed)),
                    "timestamp":now_iso(),
                    "kind":"tool_call",
                    "tool":if tool.is_empty() { "tool" } else { tool },
                    "summary":summary,
                    "args":part.get("state").and_then(|s|s.get("input")).cloned().unwrap_or_else(||part.clone()),
                    "output":part.get("state").and_then(|s|s.get("output")).and_then(Value::as_str),
                    "status":part.get("state").and_then(|s|s.get("status")).and_then(Value::as_str).filter(|status| matches!(*status, "running" | "success" | "denied" | "error")).unwrap_or("running")
                }
            }),
        );
    }
}

fn prompt_file_path() -> Result<PathBuf, String> {
    let mut path = env::temp_dir();
    path.push(format!("muse-studio-{}.txt", Uuid::new_v4()));
    Ok(path)
}

fn image_extension(data: &[u8]) -> Option<&'static str> {
    if data.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]) {
        Some("png")
    } else if data.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some("jpg")
    } else if data.len() >= 6 && (&data[..6] == b"GIF87a" || &data[..6] == b"GIF89a") {
        Some("gif")
    } else if data.len() >= 12 && &data[..4] == b"RIFF" && &data[8..12] == b"WEBP" {
        Some("webp")
    } else if data.starts_with(b"BM") {
        Some("bmp")
    } else {
        None
    }
}

#[tauri::command]
pub async fn save_clipboard_image(data: Vec<u8>) -> Result<String, String> {
    const MAX_IMAGE_BYTES: usize = 30 * 1024 * 1024;
    if data.is_empty() {
        return Err("The pasted image is empty.".into());
    }
    if data.len() > MAX_IMAGE_BYTES {
        return Err("The pasted image is too large (max 30 MB).".into());
    }
    let extension = image_extension(&data)
        .ok_or("Unsupported image format. Use PNG, JPG, WebP, GIF or BMP.")?;
    let dir = env::temp_dir().join("muse-studio-attachments");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Could not create attachment folder: {e}"))?;
    let short_id = Uuid::new_v4().simple().to_string();
    let file_name = format!(
        "screenshot-{}-{}.{}",
        Utc::now().format("%Y%m%d-%H%M%S"),
        &short_id[..8],
        extension
    );
    let path = dir.join(file_name);
    std::fs::write(&path, &data).map_err(|e| format!("Could not save pasted image: {e}"))?;
    Ok(path.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn send_prompt(
    app: AppHandle,
    state: State<'_, AgentState>,
    session_id: String,
    cli_session_id: Option<String>,
    workspace: String,
    prompt: String,
    attachments: Vec<String>,
    engine: String,
    mode: String,
    muse_cli_path: String,
    open_code_cli_path: String,
    open_code_endpoint: String,
    open_code_model: String,
    open_code_configured_model: String,
) -> Result<(), String> {
    let root = PathBuf::from(&workspace);
    if !root.is_dir() {
        return Err("Choose an existing project folder before sending a prompt.".into());
    }
    let engine = if engine == "opencode" {
        "opencode"
    } else {
        "muse"
    };
    if engine == "opencode" && mode != "custom_local" {
        return opencode_server::start_prompt(
            &app,
            &state,
            &session_id,
            cli_session_id,
            &workspace,
            &prompt,
            &attachments,
            &open_code_configured_model,
            &open_code_cli_path,
        )
        .await;
    }
    let program = resolve_cli(if engine == "opencode" {
        &open_code_cli_path
    } else {
        &muse_cli_path
    })?;
    let cli_session_id = if engine == "muse" {
        cli_session_id.unwrap_or_else(|| Uuid::new_v4().to_string())
    } else {
        cli_session_id.unwrap_or_default()
    };
    let message_id = format!("msg_{}", Uuid::new_v4().simple());
    let mut command_args: Vec<OsString> = Vec::new();
    let mut prompt_for_process = prompt.clone();
    let mut cleanup_prompt_file = None;

    if engine == "muse" {
        command_args.extend([
            "exec".into(),
            "--json".into(),
            "--disable-approval".into(),
            "--session-id".into(),
            cli_session_id.clone().into(),
            "--workspace".into(),
            workspace.clone().into(),
        ]);
        if mode == "fast" {
            command_args.extend(["--reasoning-effort".into(), "low".into()]);
        } else {
            command_args.extend(["--reasoning-effort".into(), "high".into()]);
        }
        if !attachments.is_empty() {
            prompt_for_process
                .push_str("\n\nAttached local files (read these files as part of this request):\n");
            for path in attachments {
                prompt_for_process.push_str("- ");
                prompt_for_process.push_str(&path);
                prompt_for_process.push('\n');
            }
        }
        let prompt_path = prompt_file_path()?;
        std::fs::write(&prompt_path, &prompt_for_process).map_err(|e| e.to_string())?;
        command_args.extend(["--prompt-file".into(), prompt_path.as_os_str().to_owned()]);
        cleanup_prompt_file = Some(prompt_path);
    } else {
        command_args.extend(["run".into(), "--format".into(), "json".into(), "--auto".into()]);
        if mode != "custom_local" && !open_code_configured_model.trim().is_empty() {
            command_args.extend(["--model".into(), open_code_configured_model.trim().into()]);
        }
        if !cli_session_id.is_empty() {
            command_args.extend(["--session".into(), cli_session_id.clone().into()]);
        }
        for path in &attachments {
            command_args.extend(["--file".into(), path.into()]);
        }
        // OpenCode's `run` command accepts the prompt as positional arguments.
        // Its CLI does not support the `--dir` flag; current_dir selects the project.
        command_args.push(prompt.clone().into());
        if mode == "custom_local" {
            let endpoint = open_code_endpoint.trim();
            let model = open_code_model.trim();
            if endpoint.is_empty() || model.is_empty() {
                return Err("Set both the local API endpoint and model in Settings before using Custom API / Local.".into());
            }
            let config = json!({
                "model": format!("muse-studio-local/{model}"),
            "providers": {
                    "muse-studio-local": {
                        "name": "Custom / Local API",
                        "package": "aisdk:@ai-sdk/openai-compatible",
                        "settings": {"baseURL": endpoint},
                        "models": {}
                    }
                }
            });
            let mut config = config;
            let mut models = serde_json::Map::new();
            models.insert(
                model.to_string(),
                json!({
                    "name": model,
                    "limit": {"context": 128000, "output": 8192}
                }),
            );
            config["providers"]["muse-studio-local"]["models"] = Value::Object(models);
            prompt_for_process = format!("{}", prompt);
            let mut cmd = base_command(&program, &command_args);
            cmd.current_dir(&root)
                .env("OPENCODE_CONFIG_CONTENT", config.to_string())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped());
            return start_run(
                app,
                state,
                cmd,
                &session_id,
                &message_id,
                engine,
                &mode,
                &workspace,
                prompt_for_process,
                cli_session_id,
                false,
                None,
            )
            .await;
        }
    }

    let mut cmd = base_command(&program, &command_args);
    cmd.current_dir(&root)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    start_run(
        app,
        state,
        cmd,
        &session_id,
        &message_id,
        engine,
        &mode,
        &workspace,
        prompt_for_process,
        cli_session_id,
        false,
        cleanup_prompt_file,
    )
    .await
}

async fn start_run(
    app: AppHandle,
    state: State<'_, AgentState>,
    mut command: Command,
    session_id: &str,
    message_id: &str,
    engine: &str,
    mode: &str,
    workspace: &str,
    prompt: String,
    cli_session_id: String,
    prompt_on_stdin: bool,
    cleanup_prompt_file: Option<PathBuf>,
) -> Result<(), String> {
    {
        let runs = state.runs.lock().await;
        if runs.contains_key(session_id) {
            return Err("This session already has a running turn.".into());
        }
    }
    // An open stdin pipe makes shell shims wait forever for EOF, while a GUI
    // child with no console can terminate on a control-C event. Close stdin
    // unless the prompt is explicitly streamed through it.
    command.stdin(if prompt_on_stdin {
        Stdio::piped()
    } else {
        Stdio::null()
    });
    let (cancel_tx, mut cancel_rx) = watch::channel(false);
    state
        .runs
        .lock()
        .await
        .insert(session_id.to_string(), cancel_tx);
    emit_stream(
        &app,
        json!({"type":"message_start","sessionId":session_id,"messageId":message_id,"engine":engine,"mode":mode,"timestamp":now_iso()}),
    );
    if engine == "muse" {
        emit_stream(
            &app,
            json!({"type":"session_linked","sessionId":session_id,"cliSessionId":cli_session_id}),
        );
    }
    emit_stream(
        &app,
        json!({"type":"status_changed","sessionId":session_id,"status":"running"}),
    );

    let child_result = command.spawn();
    let mut child: Child = match child_result {
        Ok(child) => child,
        Err(error) => {
            if let Some(path) = &cleanup_prompt_file {
                let _ = std::fs::remove_file(path);
            }
            state.runs.lock().await.remove(session_id);
            emit_stream(
                &app,
                json!({"type":"status_changed","sessionId":session_id,"status":"idle"}),
            );
            emit_stream(
                &app,
                json!({"type":"message_complete","sessionId":session_id,"messageId":message_id,"tokensUsed":0}),
            );
            return Err(format!("Could not start the {engine} CLI: {error}"));
        }
    };
    if prompt_on_stdin {
        if let Some(mut stdin) = child.stdin.take() {
            stdin
                .write_all(prompt.as_bytes())
                .await
                .map_err(|e| e.to_string())?;
            stdin.shutdown().await.map_err(|e| e.to_string())?;
        }
    }
    let stdout = child.stdout.take().ok_or("CLI stdout was not available")?;
    let stderr = child.stderr.take().ok_or("CLI stderr was not available")?;
    let mut out_lines = BufReader::new(stdout).lines();
    let mut err_lines = BufReader::new(stderr).lines();
    let app_for_task = app.clone();
    let state_for_task = state.inner().clone();
    let session_for_task = session_id.to_string();
    let message_for_task = message_id.to_string();
    let engine_for_task = engine.to_string();
    let workspace_for_task = workspace.to_string();
    tauri::async_runtime::spawn(async move {
        let mut tokens = 0u64;
        let mut cost = 0.0f64;
        let mut stopped = false;
        let mut stdout_done = false;
        let mut stderr_done = false;
        let mut saw_cli_error = false;
        let mut recent_output: Vec<String> = Vec::new();
        let exit_status;
        loop {
            if stdout_done && stderr_done {
                exit_status = child.wait().await.ok();
                break;
            }
            tokio::select! {
                result = out_lines.next_line(), if !stdout_done => match result {
                    Ok(Some(line)) => {
                        if parse_cli_error(&line, serde_json::from_str(&line).ok().as_ref()).is_some() {
                            saw_cli_error = true;
                        }
                        if !line.trim().is_empty() {
                            recent_output.push(line.clone());
                            if recent_output.len() > 6 { recent_output.remove(0); }
                        }
                        map_cli_event(&app_for_task, &state_for_task, &session_for_task, &message_for_task, &engine_for_task, &line, &mut tokens, &mut cost);
                    },
                    Ok(None) => stdout_done = true,
                    Err(error) => { emit_raw(&app_for_task, &session_for_task, &engine_for_task, "error", &error.to_string()); stdout_done = true; }
                },
                result = err_lines.next_line(), if !stderr_done => match result {
                    Ok(Some(line)) => {
                        if parse_cli_error(&line, serde_json::from_str(&line).ok().as_ref()).is_some() {
                            saw_cli_error = true;
                        }
                        emit_cli_error(&app_for_task, &session_for_task, &engine_for_task, &line);
                        emit_raw(&app_for_task, &session_for_task, &engine_for_task, "stderr", &line);
                        if !line.trim().is_empty() {
                            recent_output.push(line.clone());
                            if recent_output.len() > 6 { recent_output.remove(0); }
                        }
                    },
                    Ok(None) => stderr_done = true,
                    Err(error) => { emit_raw(&app_for_task, &session_for_task, &engine_for_task, "error", &error.to_string()); stderr_done = true; }
                },
                changed = cancel_rx.changed() => {
                    if changed.is_ok() && *cancel_rx.borrow() {
                        stopped = true;
                        let _ = child.kill().await;
                        exit_status = child.wait().await.ok();
                        break;
                    }
                }
            }
        }
        if let Some(status) = exit_status {
            if !status.success() && !stopped {
                let raw_status = format!("CLI exited with status {status}");
                emit_raw(
                    &app_for_task,
                    &session_for_task,
                    &engine_for_task,
                    "error",
                    &raw_status,
                );
                if !saw_cli_error {
                    let detail = recent_output
                        .last()
                        .map(|line| format!("{raw_status}\n{line}"))
                        .unwrap_or(raw_status);
                    emit_stream(
                        &app_for_task,
                        json!({
                            "type": "cli_error",
                            "sessionId": session_for_task,
                            "engine": engine_for_task,
                            "detail": detail,
                            "retryAfterMs": Value::Null,
                            "retryAt": Value::Null,
                            "isQuotaError": false,
                            "errorType": Value::Null,
                        }),
                    );
                }
            }
        }
        emit_stream(
            &app_for_task,
            json!({"type":"message_complete","sessionId":session_for_task,"messageId":message_for_task,"tokensUsed":tokens,"costUsd":if cost > 0.0 { Some(cost) } else { None },"stopped":stopped}),
        );
        emit_stream(
            &app_for_task,
            json!({"type":"status_changed","sessionId":session_for_task,"status":"idle"}),
        );
        if let Ok(changes) = read_workspace_changes(Path::new(&workspace_for_task)) {
            emit_stream(
                &app_for_task,
                json!({"type":"files_updated","sessionId":session_for_task,"files":changes}),
            );
        }
        if let Some(path) = cleanup_prompt_file {
            let _ = std::fs::remove_file(path);
        }
        state_for_task.runs.lock().await.remove(&session_for_task);
    });
    Ok(())
}

#[tauri::command]
pub async fn stop_execution(
    app: AppHandle,
    state: State<'_, AgentState>,
    session_id: String,
) -> Result<(), String> {
    if let Some(sender) = state.runs.lock().await.get(&session_id) {
        let _ = sender.send(true);
    }
    let (workspace, cli_session_id) = {
        let servers = state.opencode_servers.lock().await;
        (
            servers.ui_to_workspace.get(&session_id).cloned(),
            servers.ui_to_cli.get(&session_id).cloned(),
        )
    };
    if let (Some(workspace), Some(cli_session_id)) = (workspace, cli_session_id) {
        // Reject a pending permission first so OpenCode cannot stay blocked on it.
        if let Some((request_id, kind)) = opencode_server::pending_request(&state, &cli_session_id).await {
            if kind == "permission" {
                let _ = opencode_server::respond_interactive(
                    &state,
                    &workspace,
                    &cli_session_id,
                    &request_id,
                    "permission",
                    Some("reject"),
                    None,
                )
                .await;
            }
        }
        if let Err(error) = opencode_server::interrupt(&state, &workspace, &cli_session_id).await {
            emit_cli_error(
                &app,
                &session_id,
                "opencode",
                &json!({"type":"error","error":{"type":"InterruptFailed","message":error}}).to_string(),
            );
        }
        // Always release the UI turn: interrupt is a no-op when the server is
        // already idle, and its `session.idle` event may never arrive.
        opencode_server::force_finish_turn(&app, &state, &cli_session_id, true).await;
    }
    Ok(())
}

#[tauri::command]
pub async fn respond_interactive(
    state: State<'_, AgentState>,
    workspace: String,
    cli_session_id: String,
    request_id: String,
    kind: String,
    decision: Option<String>,
    answer: Option<Value>,
) -> Result<(), String> {
    opencode_server::respond_interactive(
        &state,
        &workspace,
        &cli_session_id,
        &request_id,
        &kind,
        decision.as_deref(),
        answer.as_ref(),
    )
    .await
}

#[tauri::command]
pub async fn get_open_code_status(state: State<'_, AgentState>) -> Result<Value, String> {
    Ok(state.open_code.lock().await.clone())
}

#[tauri::command]
pub async fn open_code_auth_login(open_code_cli_path: String) -> Result<(), String> {
    let program = resolve_cli(&open_code_cli_path)?;
    let mut command = std::process::Command::new(program);
    command.args(["auth", "login"]);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x00000010); // CREATE_NEW_CONSOLE for OAuth prompts.
    }
    command
        .spawn()
        .map_err(|error| format!("Could not open OpenCode sign-in: {error}"))?;
    Ok(())
}

#[tauri::command]
pub async fn list_open_code_models(open_code_cli_path: String, workspace: String) -> Result<Vec<String>, String> {
    let program = resolve_cli(&open_code_cli_path)?;
    let mut command = base_command(&program, &["models".into()]);
    if !workspace.trim().is_empty() && Path::new(&workspace).is_dir() {
        command.current_dir(&workspace);
    }
    command.stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
    let output = command.output().await.map_err(|error| format!("Could not load OpenCode models: {error}"))?;
    if !output.status.success() {
        let detail = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if detail.is_empty() { format!("OpenCode models exited with {}", output.status) } else { detail });
    }
    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut models: Vec<String> = stdout
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .map(|line| {
            line.split_whitespace()
                .find(|part| part.contains('/') && !part.starts_with('/') && !part.ends_with('/'))
                .unwrap_or(line)
                .trim_matches(|character: char| matches!(character, '*' | '>' | '-' | '`' | '"' | '\''))
                .to_string()
        })
        .filter(|line| line.contains('/') && !line.contains(':'))
        .collect();
    models.sort();
    models.dedup();
    Ok(models)
}

#[tauri::command]
pub async fn muse_usage(muse_cli_path: String, workspace: String) -> Result<String, String> {
    let program = resolve_cli(&muse_cli_path)?;
    let mut command = base_command(&program, &["usage".into()]);
    command
        .current_dir(&workspace)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let output = command
        .output()
        .await
        .map_err(|e| format!("Could not read Muse usage: {e}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    Ok(if stdout.is_empty() { stderr } else { stdout })
}

#[tauri::command]
pub async fn git_status(workspace: String) -> Result<String, String> {
    let output = Command::new("git")
        .args([
            "-c",
            "core.fsmonitor=false",
            "status",
            "--short",
            "--branch",
            "--untracked-files=all",
        ])
        .current_dir(&workspace)
        .output()
        .await
        .map_err(|e| format!("Could not run git status: {e}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceFileChange {
    path: String,
    status: String,
    additions: u64,
    deletions: u64,
    timestamp: String,
    diff: String,
}

pub(crate) fn read_workspace_changes(root: &Path) -> Result<Vec<WorkspaceFileChange>, String> {
    let status = std::process::Command::new("git")
        .args([
            "-c",
            "core.fsmonitor=false",
            "status",
            "--porcelain=v1",
            "--untracked-files=all",
        ])
        .current_dir(root)
        .output()
        .map_err(|e| e.to_string())?;
    if !status.status.success() {
        return Ok(Vec::new());
    }
    let mut changes = Vec::new();
    for line in String::from_utf8_lossy(&status.stdout).lines() {
        if line.len() < 4 {
            continue;
        }
        let state = &line[..2];
        let relative = line[3..].trim().trim_matches('"').to_string();
        let code = if state.contains('A') || state.contains('?') {
            "A"
        } else if state.contains('D') {
            "D"
        } else {
            "M"
        };
        let diff = if code == "A" {
            std::fs::read_to_string(root.join(&relative))
                .map(|contents| {
                    contents
                        .lines()
                        .map(|l| format!("+{l}"))
                        .collect::<Vec<_>>()
                        .join("\n")
                })
                .unwrap_or_default()
        } else {
            let result = std::process::Command::new("git")
                .args([
                    "-c",
                    "core.fsmonitor=false",
                    "diff",
                    "HEAD",
                    "--no-ext-diff",
                    "--no-color",
                    "--unified=3",
                    "--",
                    &relative,
                ])
                .current_dir(root)
                .output();
            result
                .map(|v| String::from_utf8_lossy(&v.stdout).to_string())
                .unwrap_or_default()
        };
        let (mut additions, mut deletions) = (0u64, 0u64);
        for diff_line in diff.lines() {
            if diff_line.starts_with("+++") || diff_line.starts_with("---") {
                continue;
            }
            if diff_line.starts_with('+') {
                additions += 1;
            }
            if diff_line.starts_with('-') {
                deletions += 1;
            }
        }
        changes.push(WorkspaceFileChange {
            path: relative,
            status: code.into(),
            additions,
            deletions,
            timestamp: now_iso(),
            diff,
        });
    }
    Ok(changes)
}

#[tauri::command]
pub async fn get_workspace_changes(workspace: String) -> Result<Vec<WorkspaceFileChange>, String> {
    read_workspace_changes(Path::new(&workspace))
}

#[tauri::command]
pub async fn open_workspace(workspace: String) -> Result<(), String> {
    let path = PathBuf::from(workspace);
    if !path.is_dir() {
        return Err("The selected project folder no longer exists.".into());
    }
    #[cfg(target_os = "windows")]
    let mut command = {
        let mut c = std::process::Command::new("explorer.exe");
        c.arg(&path);
        c
    };
    #[cfg(target_os = "macos")]
    let mut command = {
        let mut c = std::process::Command::new("open");
        c.arg(&path);
        c
    };
    #[cfg(all(unix, not(target_os = "macos")))]
    let mut command = {
        let mut c = std::process::Command::new("xdg-open");
        c.arg(&path);
        c
    };
    command.spawn().map(|_| ()).map_err(|e| e.to_string())
}
