use serde_json::json;
use std::{collections::HashMap, path::{Path, PathBuf}, process::Stdio, sync::Arc};
use tauri::{AppHandle, Emitter, State};
use tokio::{
    io::AsyncReadExt,
    process::Command,
    sync::Mutex,
};

#[derive(Clone, Default)]
pub struct TerminalState {
    pids: Arc<Mutex<HashMap<String, u32>>>,
}

fn clean_path(path: PathBuf) -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        let text = path.to_string_lossy().to_string();
        if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
            return PathBuf::from(format!(r"\\{rest}"));
        }
        if let Some(rest) = text.strip_prefix(r"\\?\") {
            return PathBuf::from(rest);
        }
    }
    path
}

fn home_directory() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        std::env::var_os("USERPROFILE").map(PathBuf::from)
    }
    #[cfg(not(target_os = "windows"))]
    {
        std::env::var_os("HOME").map(PathBuf::from)
    }
}

fn parse_cd_command(command: &str, cwd: &Path) -> Option<Result<PathBuf, String>> {
    let trimmed = command.trim();
    if trimmed.is_empty() || trimmed.contains(['&', '|', ';', '\n', '\r']) {
        return None;
    }
    let mut parts = trimmed.splitn(2, char::is_whitespace);
    let head = parts.next().unwrap_or_default().to_ascii_lowercase();
    if !matches!(head.as_str(), "cd" | "chdir" | "set-location" | "sl") {
        return None;
    }
    let rest = parts.next().unwrap_or_default().trim();
    let unquoted = if rest.len() >= 2
        && ((rest.starts_with('"') && rest.ends_with('"'))
            || (rest.starts_with('\'') && rest.ends_with('\'')))
    {
        &rest[1..rest.len() - 1]
    } else {
        rest
    };

    let target_text = if unquoted.is_empty() || unquoted == "~" {
        match home_directory() {
            Some(home) => home.to_string_lossy().to_string(),
            None => return Some(Err("Could not resolve the home directory.".into())),
        }
    } else if let Some(rest) = unquoted.strip_prefix("~/").or_else(|| unquoted.strip_prefix("~\\")) {
        match home_directory() {
            Some(home) => home.join(rest).to_string_lossy().to_string(),
            None => return Some(Err("Could not resolve the home directory.".into())),
        }
    } else {
        unquoted.to_string()
    };

    let target = PathBuf::from(target_text);
    let candidate = if target.is_absolute() {
        target
    } else {
        cwd.join(target)
    };
    match std::fs::canonicalize(&candidate) {
        Ok(resolved) if resolved.is_dir() => Some(Ok(clean_path(resolved))),
        Ok(_) => Some(Err(format!("Not a directory: {}", candidate.display()))),
        Err(_) => Some(Err(format!("Cannot find path: {}", candidate.display()))),
    }
}

fn build_shell_command(workspace: &Path, command: &str) -> Result<Command, String> {
    #[cfg(target_os = "windows")]
    let mut cmd = {
        let script = format!(
            "try {{ [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); $OutputEncoding = [Console]::OutputEncoding }} catch {{}}; $ProgressPreference = 'SilentlyContinue'; {command}"
        );
        let mut command = Command::new("powershell.exe");
        command.args([
            "-NoLogo",
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-Command",
            &script,
        ]);
        command
    };
    #[cfg(not(target_os = "windows"))]
    let mut cmd = {
        let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/bash".to_string());
        let mut command = Command::new(shell);
        command.args(["-lc", command]);
        command
    };

    cmd.current_dir(workspace)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);

    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(0x08000000);
    }
    Ok(cmd)
}

#[cfg(target_os = "windows")]
fn kill_process_tree(pid: u32) {
    use std::os::windows::process::CommandExt;
    let _ = std::process::Command::new("taskkill")
        .args(["/PID", &pid.to_string(), "/T", "/F"])
        .creation_flags(0x08000000)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
}

#[cfg(not(target_os = "windows"))]
fn kill_process_tree(pid: u32) {
    let _ = std::process::Command::new("kill")
        .args(["-TERM", &pid.to_string()])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
}

#[tauri::command]
pub async fn terminal_run(
    app: AppHandle,
    state: State<'_, TerminalState>,
    terminal_id: String,
    workspace: String,
    cwd: String,
    command: String,
) -> Result<(), String> {
    let command = command.trim().to_string();
    if command.is_empty() {
        return Ok(());
    }
    let root = PathBuf::from(&workspace);
    if !root.is_dir() {
        return Err("Choose an existing project folder before using the terminal.".into());
    }
    let requested_cwd = PathBuf::from(cwd.trim());
    let current_cwd = if requested_cwd.is_dir() {
        requested_cwd
    } else {
        root
    };

    if let Some(result) = parse_cd_command(&command, &current_cwd) {
        match result {
            Ok(new_cwd) => {
                let _ = app.emit(
                    "terminal-done",
                    json!({
                        "terminalId": terminal_id,
                        "exitCode": 0,
                        "cwd": new_cwd.to_string_lossy(),
                    }),
                );
            }
            Err(message) => {
                let _ = app.emit(
                    "terminal-output",
                    json!({
                        "terminalId": terminal_id,
                        "stream": "stderr",
                        "data": format!("{message}\n"),
                    }),
                );
                let _ = app.emit(
                    "terminal-done",
                    json!({
                        "terminalId": terminal_id,
                        "exitCode": 1,
                        "cwd": current_cwd.to_string_lossy(),
                    }),
                );
            }
        }
        return Ok(());
    }

    {
        let pids = state.pids.lock().await;
        if pids.contains_key(&terminal_id) {
            return Err("A command is already running in this terminal.".into());
        }
    }

    let mut cmd = build_shell_command(&current_cwd, &command)?;
    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Could not start command: {e}"))?;
    let pid = child.id().unwrap_or(0);
    if pid != 0 {
        state.pids.lock().await.insert(terminal_id.clone(), pid);
    }

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    let stdout_task = tokio::spawn(stream_output(app.clone(), terminal_id.clone(), stdout, "stdout"));
    let stderr_task = tokio::spawn(stream_output(app.clone(), terminal_id.clone(), stderr, "stderr"));

    let app_done = app.clone();
    let done_id = terminal_id.clone();
    let cwd_text = clean_path(current_cwd).to_string_lossy().to_string();
    let pids = state.pids.clone();
    tokio::spawn(async move {
        let status = child.wait().await;
        // Give the reader tasks a moment to drain output, but never hang on a
        // detached grandchild that keeps the pipes open after the shell exits.
        let _ = tokio::time::timeout(std::time::Duration::from_millis(1500), async {
            let _ = stdout_task.await;
            let _ = stderr_task.await;
        })
        .await;
        if pid != 0 {
            let mut guard = pids.lock().await;
            if guard.get(&done_id) == Some(&pid) {
                guard.remove(&done_id);
            }
        }
        let exit_code = status.ok().and_then(|value| value.code()).unwrap_or(1);
        let _ = app_done.emit(
            "terminal-done",
            json!({
                "terminalId": done_id,
                "exitCode": exit_code,
                "cwd": cwd_text,
            }),
        );
    });

    Ok(())
}

async fn stream_output<R>(
    app: AppHandle,
    terminal_id: String,
    stream: Option<R>,
    stream_name: &'static str,
) where
    R: tokio::io::AsyncRead + Unpin,
{
    let Some(mut reader) = stream else {
        return;
    };
    let mut buffer = vec![0u8; 8192];
    loop {
        match reader.read(&mut buffer).await {
            Ok(0) | Err(_) => break,
            Ok(read) => {
                let data = String::from_utf8_lossy(&buffer[..read]).to_string();
                let _ = app.emit(
                    "terminal-output",
                    json!({
                        "terminalId": terminal_id,
                        "stream": stream_name,
                        "data": data,
                    }),
                );
            }
        }
    }
}

#[tauri::command]
pub async fn terminal_kill(state: State<'_, TerminalState>, terminal_id: String) -> Result<(), String> {
    let pid = state.pids.lock().await.remove(&terminal_id);
    if let Some(pid) = pid {
        kill_process_tree(pid);
    }
    Ok(())
}
