#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod runtime;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(runtime::AgentState::default())
        .invoke_handler(tauri::generate_handler![
            runtime::send_prompt,
            runtime::stop_execution,
            runtime::get_open_code_status,
            runtime::muse_usage,
            runtime::git_status,
            runtime::get_workspace_changes,
            runtime::open_workspace,
            runtime::save_clipboard_image
        ])
        .run(tauri::generate_context!())
        .expect("Muse Studio failed to start");
}
