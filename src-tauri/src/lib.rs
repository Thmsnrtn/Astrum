use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Manager, Wry};

const TRAY_ID: &str = "astrum-hour";

// The menu's first row, kept so the hour can rewrite it.
struct HourRow(MenuItem<Wry>);

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

// The web layer computes the planetary hour and hands over the strings:
// title "♃︎ 42m" beside the tray icon (macOS), tooltip and first menu row
// "Hour of Jupiter · ends 13:32 · then Mars".
#[tauri::command]
fn set_menu_bar_hour(app: AppHandle, title: String, tooltip: String) -> Result<(), String> {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        tray.set_title(Some(title)).map_err(|e| e.to_string())?;
        tray.set_tooltip(Some(tooltip.clone())).map_err(|e| e.to_string())?;
    }
    if let Some(row) = app.try_state::<HourRow>() {
        row.0.set_text(tooltip).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![set_menu_bar_hour])
        .setup(|app| {
            let hour = MenuItem::with_id(app, "hour", "Astrum", false, None::<&str>)?;
            let open = MenuItem::with_id(app, "open", "Open Astrum", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Astrum", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(app, &[&hour, &sep, &open, &quit])?;
            app.manage(HourRow(hour));

            let mut tray = TrayIconBuilder::with_id(TRAY_ID)
                .tooltip("Astrum")
                .menu(&menu)
                .show_menu_on_left_click(true)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "open" => show_main(app),
                    "quit" => app.exit(0),
                    _ => {}
                });
            // On macOS the status item is the hour text alone, like the clock;
            // elsewhere a tray needs an icon to appear at all.
            #[cfg(target_os = "macos")]
            {
                tray = tray.title("Astrum");
            }
            #[cfg(not(target_os = "macos"))]
            {
                if let Some(icon) = app.default_window_icon() {
                    tray = tray.icon(icon.clone());
                }
            }
            tray.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // macOS: closing the window hides it, so the hour, the notification
            // timers and the sync keep running. Quit from the menu bar or ⌘Q.
            #[cfg(target_os = "macos")]
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
            #[cfg(not(target_os = "macos"))]
            let _ = (window, event);
        })
        .build(tauri::generate_context!())
        .expect("error while building Astrum application")
        .run(|app, event| {
            // Clicking the Dock icon brings the hidden window back.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { has_visible_windows, .. } = event {
                if !has_visible_windows {
                    show_main(app);
                }
            }
            #[cfg(not(target_os = "macos"))]
            let _ = (app, event);
        });
}
