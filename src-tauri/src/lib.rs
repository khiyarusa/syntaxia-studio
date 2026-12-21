//! Desktop shell wiring: Tauri window, minimal capabilities, and IPC commands
//! backed by the versioned IR and crash-safe project store.

mod commands;

use commands::AppState;
use syntaxia_ir::ProjectStore;
use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            let store = ProjectStore::new(data_dir.join("projects"));
            app.manage(AppState::new(
                store,
                data_dir.join("sandbox"),
                data_dir.join("builds"),
                data_dir.join("packages"),
                data_dir.join("gallery"),
            ));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::app_info,
            commands::list_templates,
            commands::create_project,
            commands::load_project,
            commands::save_project,
            commands::validate_project,
            commands::parse_program,
            commands::run_program,
            commands::generate_rust,
            commands::build_native,
            commands::export_web,
            commands::export_vscode_extension,
            commands::export_docs,
            commands::list_packages,
            commands::install_package,
            commands::uninstall_package,
            commands::load_gallery_state,
            commands::save_gallery_state,
            commands::check_program,
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Syntaxia Studio desktop shell");
}
