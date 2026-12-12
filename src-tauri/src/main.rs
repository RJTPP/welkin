#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ambient;
#[cfg(feature = "benchmark")]
mod benchmark;
#[cfg(target_os = "macos")]
mod frame;
mod interaction;
mod location;
#[cfg(target_os = "macos")]
mod placement;
mod tray;

use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

#[tauri::command]
async fn open_settings(app: AppHandle) -> Result<(), String> {
    show_settings(&app).map_err(|error| error.to_string())
}

fn show_settings(app: &AppHandle) -> tauri::Result<()> {
    let settings = match app.get_webview_window("settings") {
        Some(window) => window,
        None => WebviewWindowBuilder::new(
            app,
            "settings",
            WebviewUrl::App("index.html?settings".into()),
        )
        .title("Welkin Settings")
        .inner_size(430.0, 620.0)
        .min_inner_size(380.0, 320.0)
        .always_on_top(true)
        .center()
        .build()?,
    };
    settings.unminimize()?;
    settings.show()?;
    settings.set_focus()
}

fn reveal(app: &AppHandle) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window("main") {
        #[cfg(target_os = "macos")]
        placement::reveal(&window)?;
        window.unminimize()?;
        window.show()?;
        window.set_focus()?;
    }
    Ok(())
}

fn main() {
    let context = tauri::generate_context!();
    #[cfg(target_os = "macos")]
    let context = frame::configure(context);
    let mut builder = tauri::Builder::default().plugin(tauri_plugin_store::Builder::new().build());
    // Only register launch-at-login for an installed or locally bundled app.
    // A development binary would launch without its Vite server at login.
    if !cfg!(any(debug_assertions, feature = "benchmark"))
        && std::env::current_exe().is_ok_and(|exe| {
            !cfg!(target_os = "macos")
                || exe.ancestors().nth(3).and_then(|p| p.extension())
                    == Some(std::ffi::OsStr::new("app"))
        })
    {
        builder = builder.plugin(tauri_plugin_autostart::Builder::new().build());
    }
    builder
        .invoke_handler(tauri::generate_handler![
            open_settings,
            interaction::interaction_state,
            interaction::set_click_through,
            interaction::set_faded,
            location::location_token,
            location::location_request,
            ambient::ambient_state,
            #[cfg(feature = "benchmark")]
            benchmark::report_benchmark
        ])
        .setup(|app| {
            let window = app
                .get_webview_window("main")
                .ok_or("missing main window")?;
            #[cfg(target_os = "macos")]
            {
                frame::decorate(&window)?;
                placement::initialize(&window)?;
                ambient::observe(&window)?;
            }
            let menu = tray::install(app).is_ok();
            if menu {
                #[cfg(target_os = "macos")]
                app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            } else {
                eprintln!("Menu unavailable. Click-through disabled.");
            }
            interaction::initialize(app.handle(), menu);
            window.show()?;
            #[cfg(feature = "benchmark")]
            benchmark::start(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(target_os = "macos")]
            if matches!(event, WindowEvent::Destroyed) && window.label() == "settings" {
                location::closed();
            }
            if let WindowEvent::CloseRequested { api, .. } = event
                && window.label() == "main"
            {
                // The normal Dock icon handles reopen when the menu failed.
                if (cfg!(target_os = "macos") || window.state::<interaction::Interaction>().menu)
                    && window.hide().is_ok()
                {
                    api.prevent_close();
                }
            }
        })
        .build(context)
        .expect("failed to run Welkin")
        .run(|app, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event {
                let _ = reveal(app);
            }
        });
}
