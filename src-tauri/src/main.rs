#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod opencode_server;
mod runtime;
mod terminal;
mod workspace;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(runtime::AgentState::default())
        .manage(terminal::TerminalState::default())
        .invoke_handler(tauri::generate_handler![
            runtime::send_prompt,
            runtime::stop_execution,
            runtime::respond_interactive,
            runtime::get_open_code_status,
            runtime::open_code_auth_login,
            runtime::list_open_code_models,
            runtime::muse_usage,
            runtime::git_status,
            runtime::get_workspace_changes,
            runtime::open_workspace,
            runtime::save_clipboard_image,
            workspace::list_directory,
            workspace::read_workspace_file,
            workspace::open_workspace_path,
            workspace::open_external_url,
            terminal::terminal_run,
            terminal::terminal_kill
        ])
        .run(tauri::generate_context!())
        .expect("Muse Studio failed to start");
}
