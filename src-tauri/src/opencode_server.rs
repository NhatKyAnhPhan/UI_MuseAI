use chrono::Utc;
use reqwest::{Client, Response};
use serde_json::{json, Value};
use std::{collections::HashMap, ffi::OsString, net::TcpListener, process::Stdio, time::{Duration, Instant}};
use tauri::AppHandle;
use tokio::{
    io::{AsyncBufReadExt, BufReader},
    process::Child,
};
use uuid::Uuid;

use crate::runtime::{
    base_command, emit_cli_error, emit_raw, emit_stream, number_at, object_text, resolve_cli,
    AgentState,
};

pub struct ServerInstance {
    pub port: u16,
    pub password: String,
    pub client: Client,
    pub child: Child,
    _event_task: tauri::async_runtime::JoinHandle<()>,
}

impl Drop for ServerInstance {
    fn drop(&mut self) {
        self._event_task.abort();
        let _ = self.child.start_kill();
    }
}

pub struct ActiveTurn {
    pub ui_session_id: String,
    pub message_id: String,
    pub tokens: u64,
    pub cost: f64,
    pub text_seen: HashMap<String, String>,
    pub waiting: bool,
    pub pending_request_id: Option<String>,
    pub pending_kind: Option<String>,
    pub started_at: Instant,
}

#[derive(Default)]
pub struct ServerState {
    pub servers: HashMap<String, ServerInstance>,
    pub cli_to_ui: HashMap<String, String>,
    pub ui_to_cli: HashMap<String, String>,
    pub ui_to_workspace: HashMap<String, String>,
    pub turns: HashMap<String, ActiveTurn>,
}

fn base64_encode(input: &[u8]) -> String {
    const ALPHABET: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::new();
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = *chunk.get(1).unwrap_or(&0) as u32;
        let b2 = *chunk.get(2).unwrap_or(&0) as u32;
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(ALPHABET[((n >> 18) & 63) as usize] as char);
        out.push(ALPHABET[((n >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 {
            ALPHABET[((n >> 6) & 63) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            ALPHABET[(n & 63) as usize] as char
        } else {
            '='
        });
    }
    out
}

fn auth_header(password: &str) -> String {
    format!(
        "Basic {}",
        base64_encode(format!("opencode:{password}").as_bytes())
    )
}

fn base_url(port: u16) -> String {
    format!("http://127.0.0.1:{port}")
}

fn unwrap_data(value: Value) -> Value {
    if value.get("data").is_some() {
        value.get("data").cloned().unwrap_or(value)
    } else {
        value
    }
}

async fn api_request(
    client: &Client,
    port: u16,
    password: &str,
    method: reqwest::Method,
    path: &str,
    body: Option<&Value>,
) -> Result<Response, String> {
    let mut request = client
        .request(method, format!("{}{}", base_url(port), path))
        .header("Authorization", auth_header(password))
        .header("Accept", "application/json");
    if let Some(body) = body {
        request = request.json(body);
    }
    request
        .send()
        .await
        .map_err(|error| format!("OpenCode server unreachable: {error}"))
}

async fn response_detail(response: Response) -> String {
    let status = response.status();
    let text = response.text().await.unwrap_or_default();
    if let Ok(value) = serde_json::from_str::<Value>(&text) {
        if let Some(message) = value.get("message").and_then(Value::as_str) {
            return format!("HTTP {status}: {message}");
        }
    }
    let trimmed = text.trim();
    if trimmed.is_empty() {
        format!("HTTP {status}")
    } else {
        format!("HTTP {status}: {}", trimmed.chars().take(600).collect::<String>())
    }
}

fn pick_free_port() -> Result<u16, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|error| format!("Could not allocate a port for OpenCode server: {error}"))?;
    listener
        .local_addr()
        .map(|addr| addr.port())
        .map_err(|error| error.to_string())
}

fn parse_model(model: &str) -> Option<Value> {
    let trimmed = model.trim();
    let (without_variant, variant) = match trimmed.split_once('#') {
        Some((base, variant)) if !variant.is_empty() => (base, Some(variant)),
        _ => (trimmed, None),
    };
    let (provider_id, rest) = without_variant.split_once('/')?;
    if provider_id.is_empty() || rest.is_empty() {
        return None;
    }
    let mut value = json!({ "providerID": provider_id, "id": rest });
    if let Some(variant) = variant {
        value["variant"] = json!(variant);
    }
    Some(value)
}

async fn ensure_server(
    app: &AppHandle,
    state: &AgentState,
    workspace: &str,
    cli_path: &str,
) -> Result<(u16, String), String> {
    let program = resolve_cli(cli_path)?;
    let mut servers = state.opencode_servers.lock().await;
    if let Some(server) = servers.servers.get_mut(workspace) {
        if server.child.try_wait().ok().flatten().is_none() {
            return Ok((server.port, server.password.clone()));
        }
    }
    // The previous OpenCode server exited (crash, restart, or killed externally).
    // Clear any in-flight turns bound to it so the UI cannot stay stuck on "running".
    let stale_cli_ids: Vec<String> = servers
        .turns
        .iter()
        .filter(|(_, turn)| {
            servers.ui_to_workspace.get(&turn.ui_session_id).map(String::as_str) == Some(workspace)
        })
        .map(|(cli_id, _)| cli_id.clone())
        .collect();
    for cli_id in stale_cli_ids {
        if let Some(turn) = servers.turns.remove(&cli_id) {
            emit_stream(
                app,
                json!({
                    "type": "message_complete",
                    "sessionId": turn.ui_session_id,
                    "messageId": turn.message_id,
                    "tokensUsed": turn.tokens,
                    "costUsd": if turn.cost > 0.0 { Some(turn.cost) } else { None },
                    "stopped": true,
                }),
            );
            emit_stream(
                app,
                json!({"type":"status_changed","sessionId":turn.ui_session_id,"status":"idle"}),
            );
        }
    }
    servers.servers.remove(workspace);

    let port = pick_free_port()?;
    let password = Uuid::new_v4().simple().to_string();
    let args: Vec<OsString> = vec![
        "serve".into(),
        "--hostname".into(),
        "127.0.0.1".into(),
        "--port".into(),
        port.to_string().into(),
    ];
    let mut command = base_command(&program, &args);
    command
        .current_dir(workspace)
        .env("OPENCODE_SERVER_PASSWORD", &password)
        .env("OPENCODE_CLIENT", "Muse Studio")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = command
        .spawn()
        .map_err(|error| format!("Could not start OpenCode server: {error}"))?;

    if let Some(stdout) = child.stdout.take() {
        tauri::async_runtime::spawn(async move {
            let mut lines = BufReader::new(stdout).lines();
            while let Ok(Some(_)) = lines.next_line().await {}
        });
    }
    if let Some(stderr) = child.stderr.take() {
        tauri::async_runtime::spawn(async move {
            let mut lines = BufReader::new(stderr).lines();
            while let Ok(Some(_)) = lines.next_line().await {}
        });
    }

    let client = Client::builder()
        .no_proxy()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|error| format!("Could not create HTTP client: {error}"))?;
    let mut ready = false;
    for _ in 0..100 {
        if child.try_wait().ok().flatten().is_some() {
            break;
        }
        if let Ok(response) = api_request(&client, port, &password, reqwest::Method::GET, "/api/session", None).await {
            if response.status().is_success() {
                ready = true;
                break;
            }
        }
        tokio::time::sleep(Duration::from_millis(120)).await;
    }
    if !ready {
        let _ = child.start_kill();
        return Err("OpenCode server did not become ready. Check the CLI path and try again.".into());
    }

    let event_task = tauri::async_runtime::spawn(listen_events(
        app.clone(),
        state.clone(),
        port,
        password.clone(),
    ));
    servers.servers.insert(
        workspace.to_string(),
        ServerInstance {
            port,
            password: password.clone(),
            client,
            child,
            _event_task: event_task,
        },
    );
    Ok((port, password))
}

async fn listen_events(app: AppHandle, state: AgentState, port: u16, password: String) {
    let client = match Client::builder().no_proxy().build() {
        Ok(client) => client,
        Err(_) => return,
    };
    loop {
        let request = client
            .get(format!("{}/api/event", base_url(port)))
            .header("Authorization", auth_header(&password))
            .header("Accept", "text/event-stream");
        let Ok(mut response) = request.send().await else {
            tokio::time::sleep(Duration::from_secs(1)).await;
            continue;
        };
        if !response.status().is_success() {
            tokio::time::sleep(Duration::from_secs(1)).await;
            continue;
        }
        let mut buffer = String::new();
        // Reconcile periodically: if a `session.idle` event is missed during a
        // disconnect/reconnect, /api/session/active tells us the turn is over.
        let mut reconcile = tokio::time::interval(Duration::from_secs(3));
        reconcile.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            tokio::select! {
                chunk = response.chunk() => {
                    let chunk = match chunk {
                        Ok(Some(chunk)) => chunk,
                        Ok(None) | Err(_) => break,
                    };
                    buffer.push_str(&String::from_utf8_lossy(&chunk));
                    while let Some(pos) = buffer.find('\n') {
                        let line = buffer[..pos].trim_end_matches('\r').to_string();
                        buffer.drain(..pos + 1);
                        if let Some(payload) = line.strip_prefix("data:") {
                            let payload = payload.trim();
                            if payload.is_empty() || payload == "[DONE]" {
                                continue;
                            }
                            if let Ok(event) = serde_json::from_str::<Value>(payload) {
                                handle_event(&app, &state, event).await;
                            }
                        }
                    }
                    if buffer.len() > 4 * 1024 * 1024 {
                        buffer.clear();
                    }
                }
                _ = reconcile.tick() => {
                    reconcile_turns(&app, &state, port, &password, &client).await;
                }
            }
        }
        reconcile_turns(&app, &state, port, &password, &client).await;
        tokio::time::sleep(Duration::from_millis(400)).await;
    }
}

async fn reconcile_turns(app: &AppHandle, state: &AgentState, port: u16, password: &str, client: &Client) {
    let Ok(response) = api_request(client, port, password, reqwest::Method::GET, "/api/session/active", None).await else {
        return;
    };
    if !response.status().is_success() {
        return;
    }
    let Ok(body) = response.json::<Value>().await else {
        return;
    };
    let Some(active) = unwrap_data(body).as_object().map(|map| map.clone()) else {
        return;
    };
    let inactive: Vec<String> = {
        let servers = state.opencode_servers.lock().await;
        servers
            .turns
            .iter()
            .filter(|(cli_id, turn)| {
                let belongs_to_server = servers
                    .ui_to_workspace
                    .get(&turn.ui_session_id)
                    .is_some_and(|workspace| {
                        servers
                            .servers
                            .get(workspace)
                            .is_some_and(|instance| instance.port == port)
                    });
                belongs_to_server
                    && !active.contains_key(*cli_id)
                    && turn.started_at.elapsed() >= Duration::from_secs(3)
            })
            .map(|(cli_id, _)| cli_id.clone())
            .collect()
    };
    for cli_id in inactive {
        finish_turn(app, state, &cli_id, true, false).await;
    }
}

fn session_id_from_event(event: &Value) -> Option<String> {
    let data = event.get("data").or_else(|| event.get("properties"))?;
    object_text(data, &["sessionID", "sessionId"])
        .or_else(|| data.get("form").and_then(|form| object_text(form, &["sessionID", "sessionId"])))
        .or_else(|| data.get("info").and_then(|info| object_text(info, &["id"])))
        .map(str::to_string)
}

async fn finish_turn(
    app: &AppHandle,
    state: &AgentState,
    cli_session_id: &str,
    emit_complete: bool,
    stopped: bool,
) {
    let mut servers = state.opencode_servers.lock().await;
    let Some(turn) = servers.turns.remove(cli_session_id) else {
        if let Some(ui_session_id) = servers.cli_to_ui.get(cli_session_id).cloned() {
            drop(servers);
            emit_stream(
                app,
                json!({"type":"status_changed","sessionId":ui_session_id,"status":"idle"}),
            );
        }
        return;
    };
    let ui_session_id = turn.ui_session_id.clone();
    let message_id = turn.message_id.clone();
    let tokens = turn.tokens;
    let cost = turn.cost;
    let workspace = servers.ui_to_workspace.get(&ui_session_id).cloned();
    drop(servers);

    if emit_complete {
        emit_stream(
            app,
            json!({
                "type": "message_complete",
                "sessionId": ui_session_id,
                "messageId": message_id,
                "tokensUsed": tokens,
                "costUsd": if cost > 0.0 { Some(cost) } else { None },
                "stopped": stopped,
            }),
        );
    }
    emit_stream(
        app,
        json!({"type":"status_changed","sessionId":ui_session_id,"status":"idle"}),
    );
    if let Some(workspace) = workspace {
        if let Ok(changes) = crate::runtime::read_workspace_changes(std::path::Path::new(&workspace)) {
            emit_stream(
                app,
                json!({"type":"files_updated","sessionId":ui_session_id,"files":changes}),
            );
        }
    }
}

/// Release the UI status for a CLI session even when OpenCode's interrupt was a
/// no-op (already idle) or its `session.idle` event never reached us.
pub async fn force_finish_turn(app: &AppHandle, state: &AgentState, cli_session_id: &str, stopped: bool) {
    finish_turn(app, state, cli_session_id, true, stopped).await;
}

/// Returns the pending interactive request for a CLI session, if any.
pub async fn pending_request(state: &AgentState, cli_session_id: &str) -> Option<(String, String)> {
    let servers = state.opencode_servers.lock().await;
    let turn = servers.turns.get(cli_session_id)?;
    Some((turn.pending_request_id.clone()?, turn.pending_kind.clone()?))
}

async fn handle_event(app: &AppHandle, state: &AgentState, mut event: Value) {
    if event.get("data").is_none() {
        if let Some(properties) = event.get("properties").cloned() {
            event["data"] = properties;
        }
    }
    let kind = object_text(&event, &["type"]).unwrap_or("").to_string();
    if kind.is_empty() || kind == "server.connected" || kind.starts_with("rpc.") {
        return;
    }
    let cli_session_id = session_id_from_event(&event);
    let Some(cli_id) = cli_session_id else {
        return;
    };

    let (ui_session_id, message_id_for_turn) = {
        let servers = state.opencode_servers.lock().await;
        match servers.cli_to_ui.get(&cli_id) {
            Some(ui) => (
                ui.clone(),
                servers
                    .turns
                    .get(&cli_id)
                    .map(|turn| turn.message_id.clone())
                    .unwrap_or_else(|| format!("msg_{cli_id}")),
            ),
            None => return,
        }
    };
    let data = event.get("data").cloned().unwrap_or(json!({}));

    match kind.as_str() {
        "session.text.delta" => {
            if let Some(delta) = data.get("delta").and_then(Value::as_str) {
                if !delta.is_empty() {
                    emit_stream(
                        app,
                        json!({"type":"text_delta","sessionId":ui_session_id,"messageId":message_id_for_turn,"delta":delta}),
                    );
                }
            }
        }
        "session.text.ended" => {
            if let Some(text) = data.get("text").and_then(Value::as_str) {
                let key = format!(
                    "{}:{}",
                    object_text(&data, &["assistantMessageID", "messageID"]).unwrap_or(""),
                    data.get("ordinal").and_then(Value::as_u64).unwrap_or(0)
                );
                let mut servers = state.opencode_servers.lock().await;
                if let Some(turn) = servers.turns.get_mut(&cli_id) {
                    let seen = turn.text_seen.entry(key).or_default();
                    let delta = text.strip_prefix(seen.as_str()).unwrap_or(text);
                    if !delta.is_empty() {
                        emit_stream(
                            app,
                            json!({"type":"text_delta","sessionId":ui_session_id,"messageId":turn.message_id.clone(),"delta":delta}),
                        );
                        *seen = text.to_string();
                    }
                }
            }
        }
        "session.tool.called" | "session.tool.success" | "session.tool.failed" => {
            let status = match kind.as_str() {
                "session.tool.success" => "success",
                "session.tool.failed" => "error",
                _ => "running",
            };
            let tool = object_text(&data, &["name", "tool"]).unwrap_or("tool");
            let output = data
                .get("content")
                .and_then(Value::as_str)
                .map(str::to_string)
                .or_else(|| data.get("error").and_then(Value::as_str).map(str::to_string))
                .or_else(|| data.get("metadata").map(|v| v.to_string()))
                .filter(|s| !s.is_empty())
                .map(|s| s.chars().take(1000).collect::<String>());
            emit_stream(
                app,
                json!({
                    "type":"log_step",
                    "sessionId":ui_session_id,
                    "messageId":message_id_for_turn,
                    "step":{
                        "id":format!("step_{}", Uuid::new_v4().simple()),
                        "timestamp":Utc::now().to_rfc3339(),
                        "kind":"tool_call",
                        "tool":tool,
                        "summary":tool,
                        "args":data.get("input").cloned().unwrap_or(json!({})),
                        "output":output,
                        "status":status,
                    }
                }),
            );
        }
        "session.step.ended" => {
            let tokens = data
                .get("tokens")
                .map(|tokens| {
                    number_at(tokens, &["total"]).unwrap_or_else(|| {
                        number_at(tokens, &["input"]).unwrap_or(0)
                            + number_at(tokens, &["output"]).unwrap_or(0)
                            + number_at(tokens, &["reasoning"]).unwrap_or(0)
                    })
                })
                .unwrap_or(0);
            let cost = data.get("cost").and_then(Value::as_f64).unwrap_or(0.0);
            let model = data
                .get("snapshot")
                .and_then(|s| object_text(s, &["model", "modelID", "modelId"]))
                .or_else(|| object_text(&data, &["model", "modelID", "modelId"]))
                .map(Value::from)
                .unwrap_or(Value::Null);
            let provider = data
                .get("snapshot")
                .and_then(|s| object_text(s, &["provider", "providerID", "providerId"]))
                .or_else(|| object_text(&data, &["provider", "providerID", "providerId"]))
                .map(Value::from)
                .unwrap_or(Value::Null);
            {
                let mut servers = state.opencode_servers.lock().await;
                if let Some(turn) = servers.turns.get_mut(&cli_id) {
                    turn.tokens = turn.tokens.saturating_add(tokens);
                    turn.cost += cost;
                }
            }
            let status = json!({
                "model": model,
                "provider": provider,
                "reportedCostUsd": cost,
                "sessionTokens": tokens,
            });
            *state.open_code.lock().await = status.clone();
            emit_stream(app, json!({"type":"opencode_status_updated","status":status}));
        }
        "session.execution.failed" | "session.error" | "session.retry.scheduled" => {
            let error = data.get("error").cloned().unwrap_or_else(|| data.clone());
            let line = json!({ "type": "error", "error": error }).to_string();
            emit_raw(app, &ui_session_id, "opencode", "error", &line);
            emit_cli_error(app, &ui_session_id, "opencode", &line);
        }
        "session.execution.interrupted" => {
            finish_turn(app, state, &cli_id, true, true).await;
        }
        "session.execution.succeeded" => {
            finish_turn(app, state, &cli_id, true, false).await;
        }
        "session.status" => {
            if let Some(status) = data.get("status") {
                match object_text(status, &["type"]) {
                    Some("idle") => {
                        finish_turn(app, state, &cli_id, true, false).await;
                    }
                    Some("busy") => {
                        emit_stream(
                            app,
                            json!({"type":"status_changed","sessionId":ui_session_id,"status":"running"}),
                        );
                    }
                    Some("retry") => {
                        let line = json!({
                            "type": "error",
                            "error": {
                                "type": "RateLimit",
                                "message": status.get("message").and_then(Value::as_str).unwrap_or("OpenCode is retrying after a provider limit."),
                                "retryAfterMs": status.get("next").and_then(Value::as_u64),
                            }
                        })
                        .to_string();
                        emit_raw(app, &ui_session_id, "opencode", "warn", &line);
                        emit_cli_error(app, &ui_session_id, "opencode", &line);
                    }
                    _ => {}
                }
            }
        }
        "session.idle" => {
            // An idle session is never still waiting on a permission or form.
            {
                let mut servers = state.opencode_servers.lock().await;
                if let Some(turn) = servers.turns.get_mut(&cli_id) {
                    turn.waiting = false;
                    turn.pending_request_id = None;
                    turn.pending_kind = None;
                }
            }
            finish_turn(app, state, &cli_id, true, false).await;
        }
        "permission.asked" => {
            let request_id = object_text(&data, &["id", "requestID"]).unwrap_or("").to_string();
            let mut servers = state.opencode_servers.lock().await;
            if let Some(turn) = servers.turns.get_mut(&cli_id) {
                turn.waiting = true;
                turn.pending_request_id = Some(request_id.clone());
                turn.pending_kind = Some("permission".to_string());
            }
            drop(servers);
            emit_stream(
                app,
                json!({
                    "type": "interactive_request",
                    "sessionId": ui_session_id,
                    "requestId": request_id,
                    "kind": "permission",
                    "title": "OpenCode cần phê duyệt",
                    "description": data.get("message").and_then(Value::as_str),
                    "action": data.get("action").and_then(Value::as_str),
                    "resources": data.get("resources").cloned().unwrap_or(json!([])),
                    "metadata": data.get("metadata").cloned(),
                }),
            );
            emit_stream(
                app,
                json!({"type":"status_changed","sessionId":ui_session_id,"status":"waiting_approval"}),
            );
        }
        "permission.replied" => {
            let request_id = object_text(&data, &["requestID", "id"]).unwrap_or("").to_string();
            resolve_interactive(app, state, &cli_id, &ui_session_id, &request_id).await;
        }
        "form.created" => {
            let form = data.get("form").cloned().unwrap_or(json!({}));
            let request_id = object_text(&form, &["id"]).unwrap_or("").to_string();
            let fields = form.get("fields").cloned().unwrap_or(json!([]));
            let title = object_text(&form, &["title"]).unwrap_or("OpenCode cần bạn lựa chọn");
            let description = fields
                .as_array()
                .and_then(|items| items.first())
                .and_then(|field| field.get("description").and_then(Value::as_str));
            let mut servers = state.opencode_servers.lock().await;
            if let Some(turn) = servers.turns.get_mut(&cli_id) {
                turn.waiting = true;
                turn.pending_request_id = Some(request_id.clone());
                turn.pending_kind = Some("form".to_string());
            }
            drop(servers);
            emit_stream(
                app,
                json!({
                    "type": "interactive_request",
                    "sessionId": ui_session_id,
                    "requestId": request_id,
                    "kind": "form",
                    "title": title,
                    "description": description,
                    "fields": fields,
                }),
            );
            emit_stream(
                app,
                json!({"type":"status_changed","sessionId":ui_session_id,"status":"waiting_approval"}),
            );
        }
        "form.replied" | "form.cancelled" => {
            let request_id = object_text(&data, &["id", "formID"]).unwrap_or("").to_string();
            if kind == "form.cancelled" {
                let line = json!({
                    "type": "error",
                    "error": {
                        "type": "InputCancelled",
                        "message": data.get("message").and_then(Value::as_str).unwrap_or("OpenCode cancelled the question."),
                    }
                })
                .to_string();
                emit_cli_error(app, &ui_session_id, "opencode", &line);
            }
            resolve_interactive(app, state, &cli_id, &ui_session_id, &request_id).await;
        }
        _ => {}
    }
}

async fn resolve_interactive(
    app: &AppHandle,
    state: &AgentState,
    cli_id: &str,
    ui_session_id: &str,
    request_id: &str,
) {
    {
        let mut servers = state.opencode_servers.lock().await;
        if let Some(turn) = servers.turns.get_mut(cli_id) {
            turn.waiting = false;
            turn.pending_request_id = None;
            turn.pending_kind = None;
        }
    }
    emit_stream(
        app,
        json!({
            "type": "interactive_resolved",
            "sessionId": ui_session_id,
            "requestId": request_id,
        }),
    );
}

pub async fn start_prompt(
    app: &AppHandle,
    state: &AgentState,
    session_id: &str,
    cli_session_id: Option<String>,
    workspace: &str,
    prompt: &str,
    attachments: &[String],
    model_from_settings: &str,
    cli_path: &str,
) -> Result<(), String> {
    let configured_model = model_from_settings.trim();
    let parsed_model = if configured_model.is_empty() {
        None
    } else {
        match parse_model(configured_model) {
            Some(model) => Some(model),
            None => {
                let message = format!(
                    "Invalid model reference: {configured_model}. Use provider/model (e.g. opencode/big-pickle) or clear the model field to use OpenCode's default."
                );
                emit_cli_error(
                    app,
                    session_id,
                    "opencode",
                    &json!({"type":"error","error":{"type":"InvalidModelReference","message":message}}).to_string(),
                );
                return Err(message);
            }
        }
    };

    let (port, password) = ensure_server(app, state, workspace, cli_path).await?;
    let client = {
        let servers = state.opencode_servers.lock().await;
        servers
            .servers
            .get(workspace)
            .map(|s| s.client.clone())
            .ok_or_else(|| "OpenCode server was not initialized".to_string())?
    };

    let mut prompt_text = prompt.to_string();
    if !attachments.is_empty() {
        prompt_text.push_str("\n\nAttached local files (read these files as part of this request):\n");
        for path in attachments {
            prompt_text.push_str("- ");
            prompt_text.push_str(path);
            prompt_text.push('\n');
        }
    }

    let mut create_body = json!({ "location": { "directory": workspace } });
    if let Some(model) = parsed_model {
        create_body["model"] = model;
    }
    let cli_id = match cli_session_id.clone().filter(|id| !id.is_empty()) {
        Some(existing) => existing,
        None => {
            let response = api_request(
                &client,
                port,
                &password,
                reqwest::Method::POST,
                "/api/session",
                Some(&create_body),
            )
            .await?;
            if !response.status().is_success() {
                return Err(response_detail(response).await);
            }
            let body = unwrap_data(response.json::<Value>().await.map_err(|e| e.to_string())?);
            object_text(&body, &["id", "sessionID"])
                .ok_or_else(|| "OpenCode server did not return a session ID".to_string())?
                .to_string()
        }
    };

    let message_id = format!("msg_{}", Uuid::new_v4().simple());
    {
        let mut servers = state.opencode_servers.lock().await;
        servers.cli_to_ui.insert(cli_id.clone(), session_id.to_string());
        servers.ui_to_cli.insert(session_id.to_string(), cli_id.clone());
        servers.ui_to_workspace.insert(session_id.to_string(), workspace.to_string());
        servers.turns.insert(
            cli_id.clone(),
            ActiveTurn {
                ui_session_id: session_id.to_string(),
                message_id: message_id.clone(),
                tokens: 0,
                cost: 0.0,
                text_seen: HashMap::new(),
                waiting: false,
                pending_request_id: None,
                pending_kind: None,
                started_at: Instant::now(),
            },
        );
    }
    emit_stream(
        app,
        json!({"type":"message_start","sessionId":session_id,"messageId":message_id,"engine":"opencode","mode":"default","timestamp":Utc::now().to_rfc3339()}),
    );
    emit_stream(
        app,
        json!({"type":"session_linked","sessionId":session_id,"cliSessionId":cli_id}),
    );
    emit_stream(
        app,
        json!({"type":"status_changed","sessionId":session_id,"status":"running"}),
    );

    let path = format!(
        "/api/session/{}/prompt",
        urlencoding(&cli_id)
    );
    let response = api_request(
        &client,
        port,
        &password,
        reqwest::Method::POST,
        &path,
        Some(&json!({ "text": prompt_text })),
    )
    .await;
    match response {
        Ok(response) if response.status().is_success() => Ok(()),
        Ok(response) => {
            let detail = response_detail(response).await;
            emit_cli_error(
                app,
                session_id,
                "opencode",
                &json!({"type":"error","error":{"type":"RequestFailed","message":detail}}).to_string(),
            );
            finish_turn(app, state, &cli_id, true, false).await;
            Ok(())
        }
        Err(error) => {
            emit_cli_error(
                app,
                session_id,
                "opencode",
                &json!({"type":"error","error":{"type":"ServerUnavailable","message":error}}).to_string(),
            );
            finish_turn(app, state, &cli_id, true, false).await;
            Ok(())
        }
    }
}

fn urlencoding(value: &str) -> String {
    let mut out = String::new();
    for byte in value.as_bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            out.push(*byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

pub async fn respond_interactive(
    state: &AgentState,
    workspace: &str,
    cli_session_id: &str,
    request_id: &str,
    kind: &str,
    decision: Option<&str>,
    answer: Option<&Value>,
) -> Result<(), String> {
    let (port, password, client) = {
        let servers = state.opencode_servers.lock().await;
        let server = servers
            .servers
            .get(workspace)
            .ok_or_else(|| "OpenCode server is not running for this workspace".to_string())?;
        (server.port, server.password.clone(), server.client.clone())
    };
    let (path, body) = if kind == "permission" {
        (
            format!(
                "/api/session/{}/permission/{}/reply",
                urlencoding(cli_session_id),
                urlencoding(request_id)
            ),
            json!({ "decision": decision.unwrap_or("once") }),
        )
    } else {
        (
            format!(
                "/api/session/{}/form/{}/reply",
                urlencoding(cli_session_id),
                urlencoding(request_id)
            ),
            json!({ "answer": answer.cloned().unwrap_or(json!({})) }),
        )
    };
    let response = api_request(
        &client,
        port,
        &password,
        reqwest::Method::POST,
        &path,
        Some(&body),
    )
    .await?;
    if response.status().is_success() {
        Ok(())
    } else {
        Err(response_detail(response).await)
    }
}

pub async fn interrupt(state: &AgentState, workspace: &str, cli_session_id: &str) -> Result<bool, String> {
    let (port, password, client) = {
        let servers = state.opencode_servers.lock().await;
        let Some(server) = servers.servers.get(workspace) else {
            return Ok(false);
        };
        (server.port, server.password.clone(), server.client.clone())
    };
    let response = api_request(
        &client,
        port,
        &password,
        reqwest::Method::POST,
        &format!("/api/session/{}/interrupt", urlencoding(cli_session_id)),
        None,
    )
    .await?;
    if response.status().is_success() {
        let body = response.json::<Value>().await.unwrap_or(json!({}));
        Ok(unwrap_data(body).get("interrupted").and_then(Value::as_bool).unwrap_or(false))
    } else {
        Err(response_detail(response).await)
    }
}
