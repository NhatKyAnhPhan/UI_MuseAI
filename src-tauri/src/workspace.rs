use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
    process::Stdio,
};
use tauri::ipc::Response;

const MAX_PREVIEW_BYTES: u64 = 80 * 1024 * 1024;
const MAX_DIRECTORY_ENTRIES: usize = 2000;
const SKIPPED_DIRECTORIES: &[&str] = &[
    "node_modules",
    ".git",
    "target",
    ".next",
    ".nuxt",
    ".turbo",
    "__pycache__",
    ".venv",
    "venv",
    ".svelte-kit",
];

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryEntry {
    name: String,
    path: String,
    is_dir: bool,
    size: u64,
}

fn canonical_workspace(workspace: &str) -> Result<PathBuf, String> {
    if workspace.trim().is_empty() {
        return Err("Choose a project folder first.".into());
    }
    let root = fs::canonicalize(workspace).map_err(|_| "The selected project folder no longer exists.".to_string())?;
    if !root.is_dir() {
        return Err("The selected project path is not a folder.".into());
    }
    Ok(root)
}

fn resolve_in_workspace(workspace: &str, relative_path: &str) -> Result<PathBuf, String> {
    let root = canonical_workspace(workspace)?;
    let relative = relative_path.trim().trim_start_matches(['/', '\\']);
    let candidate = if relative.is_empty() {
        root.clone()
    } else {
        root.join(relative)
    };
    let resolved = fs::canonicalize(&candidate)
        .map_err(|_| format!("File or folder not found: {relative_path}"))?;
    if !resolved.starts_with(&root) {
        return Err("Path is outside the current workspace.".into());
    }
    Ok(resolved)
}

#[tauri::command]
pub async fn list_directory(workspace: String, relative_path: String) -> Result<Vec<DirectoryEntry>, String> {
    let directory = resolve_in_workspace(&workspace, &relative_path)?;
    if !directory.is_dir() {
        return Err("The requested path is not a folder.".into());
    }

    let relative_prefix = relative_path
        .trim()
        .trim_matches('/')
        .replace('\\', "/");

    let mut entries = Vec::new();
    let read_dir = fs::read_dir(&directory).map_err(|e| format!("Could not read folder: {e}"))?;
    for item in read_dir.flatten() {
        let name = item.file_name().to_string_lossy().to_string();
        let metadata = match item.metadata() {
            Ok(metadata) => metadata,
            Err(_) => continue,
        };
        let is_dir = metadata.is_dir();
        if is_dir && SKIPPED_DIRECTORIES.contains(&name.as_str()) {
            continue;
        }
        let path = if relative_prefix.is_empty() {
            name.clone()
        } else {
            format!("{relative_prefix}/{name}")
        };
        entries.push(DirectoryEntry {
            name,
            path,
            is_dir,
            size: if is_dir { 0 } else { metadata.len() },
        });
    }

    entries.sort_by(|left, right| {
        right
            .is_dir
            .cmp(&left.is_dir)
            .then_with(|| left.name.to_lowercase().cmp(&right.name.to_lowercase()))
    });
    entries.truncate(MAX_DIRECTORY_ENTRIES);
    Ok(entries)
}

#[tauri::command]
pub async fn read_workspace_file(workspace: String, path: String) -> Result<Response, String> {
    let resolved = resolve_in_workspace(&workspace, &path)?;
    let metadata = fs::metadata(&resolved).map_err(|e| format!("Could not read file: {e}"))?;
    if metadata.is_dir() {
        return Err("Cannot read a folder as a file.".into());
    }
    if metadata.len() > MAX_PREVIEW_BYTES {
        return Err(format!(
            "File is too large to preview ({:.1} MB, limit {} MB).",
            metadata.len() as f64 / (1024.0 * 1024.0),
            MAX_PREVIEW_BYTES / (1024 * 1024)
        ));
    }
    let bytes = fs::read(&resolved).map_err(|e| format!("Could not read file: {e}"))?;
    Ok(Response::new(bytes))
}

#[tauri::command]
pub async fn open_workspace_path(workspace: String, path: String) -> Result<(), String> {
    let resolved = resolve_in_workspace(&workspace, &path)?;
    open_with_os(&resolved)
}

#[tauri::command]
pub async fn open_external_url(url: String) -> Result<(), String> {
    let url = url.trim().to_string();
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("Only http:// and https:// URLs can be opened.".into());
    }
    if url.chars().any(|ch| ch.is_control() || ch == '"' || ch == '\'') {
        return Err("The URL contains invalid characters.".into());
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", &url])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Could not open the browser: {e}"))
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&url)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Could not open the browser: {e}"))
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&url)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Could not open the browser: {e}"))
    }
}

fn open_with_os(path: &Path) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    let mut command = {
        let mut command = std::process::Command::new("explorer.exe");
        command.arg(path);
        command
    };
    #[cfg(target_os = "macos")]
    let mut command = {
        let mut command = std::process::Command::new("open");
        command.arg(path);
        command
    };
    #[cfg(all(unix, not(target_os = "macos")))]
    let mut command = {
        let mut command = std::process::Command::new("xdg-open");
        command.arg(path);
        command
    };
    command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Could not open the file: {e}"))
}
