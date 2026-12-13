#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod about;
mod ambient;
#[cfg(feature = "benchmark")]
mod benchmark;
#[cfg(target_os = "macos")]
mod frame;
mod interaction;
mod location;
#[cfg(target_os = "macos")]
mod placement;
mod preferences;
mod shortcuts;
mod tray;
#[cfg(feature = "update-rehearsal")]
mod updates;

use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

#[tauri::command]
async fn open_settings(app: AppHandle) -> Result<(), String> {
    show_settings(&app).map_err(|error| error.to_string())
}

#[tauri::command]
fn offer_setup(window: tauri::WebviewWindow) -> Result<(), String> {
    if window.label() == "main"
        && !cfg!(feature = "benchmark")
        && !std::env::args_os().any(|v| v == "--login")
    {
        let app = window.app_handle().clone();
        window
            .run_on_main_thread(move || {
                let _ = show_settings_mode(&app, true);
            })
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn show_settings(app: &AppHandle) -> tauri::Result<()> {
    show_settings_mode(app, false)
}

fn show_settings_mode(app: &AppHandle, welcome: bool) -> tauri::Result<()> {
    let settings = match app.get_webview_window("settings") {
        Some(window) => window,
        None => WebviewWindowBuilder::new(
            app,
            "settings",
            WebviewUrl::App(
                if welcome {
                    "index.html?settings&welcome"
                } else {
                    "index.html?settings"
                }
                .into(),
            ),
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
        tray::sync_window(app);
    }
    Ok(())
}

static QUITTING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

#[tauri::command]
fn confirm_quit(window: tauri::WebviewWindow) {
    if window.label() == "settings" {
        QUITTING.store(true, std::sync::atomic::Ordering::Relaxed);
        window.app_handle().exit(0);
    }
}

fn main() {
    let mut context = tauri::generate_context!();
    context.package_info_mut().version = about::version();
    #[cfg(target_os = "macos")]
    let context = frame::configure(context);
    let mut builder = tauri::Builder::default().plugin(tauri_plugin_store::Builder::new().build());
    #[cfg(target_os = "macos")]
    {
        builder = builder.menu(tray::mac_menu).on_menu_event(|app, event| {
            if event.id().as_ref() == "app-quit" {
                tray::dispatch(app, "quit");
            }
        });
    }
    #[cfg(feature = "update-rehearsal")]
    if context.config().plugins.0.contains_key("updater") {
        builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    }
    // Only register launch-at-login for an installed or locally bundled app.
    // A development binary would launch without its Vite server at login.
    if !cfg!(any(debug_assertions, feature = "benchmark"))
        && std::env::current_exe().is_ok_and(|exe| {
            !cfg!(target_os = "macos")
                || exe.ancestors().nth(3).and_then(|p| p.extension())
                    == Some(std::ffi::OsStr::new("app"))
        })
    {
        builder = builder.plugin(
            tauri_plugin_autostart::Builder::new()
                .arg("--login")
                .build(),
        );
    }
    builder
        .invoke_handler(tauri::generate_handler![
            open_settings,
            preferences::preferences_supported,
            about::about,
            about::open_releases,
            #[cfg(feature = "update-rehearsal")]
            updates::check_update,
            #[cfg(feature = "update-rehearsal")]
            updates::cancel_update,
            #[cfg(feature = "update-rehearsal")]
            updates::download_update,
            #[cfg(feature = "update-rehearsal")]
            updates::install_update,
            confirm_quit,
            offer_setup,
            shortcuts::bindings,
            shortcuts::capture_binding,
            tray::local_action,
            tray::preview_menu,
            #[cfg(target_os = "macos")]
            placement::preview_size,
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
            shortcuts::initialize(app.handle());
            window.show()?;
            tray::sync_window(app.handle());
            tray::sync_saved(app.handle());
            #[cfg(feature = "benchmark")]
            benchmark::start(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main"
                && matches!(event, WindowEvent::Resized(_) | WindowEvent::Focused(_))
            {
                tray::sync_window(window.app_handle());
            }
            if window.label() == "settings" && matches!(event, WindowEvent::Destroyed) {
                tray::sync_saved(window.app_handle());
                #[cfg(target_os = "macos")]
                {
                    location::closed();
                    shortcuts::end_capture();
                    #[cfg(feature = "update-rehearsal")]
                    updates::clear();
                    if let Some(scene) = window.app_handle().get_webview_window("main") {
                        placement::end_preview(&scene, false);
                        let _ = scene.emit_to("main", "welkin:preview-end", ());
                    }
                }
            }
            if let WindowEvent::CloseRequested { api, .. } = event
                && window.label() == "main"
            {
                // The normal Dock icon handles reopen when the menu failed.
                if (cfg!(target_os = "macos") || window.state::<interaction::Interaction>().menu)
                    && window.hide().is_ok()
                {
                    api.prevent_close();
                    tray::sync_window(window.app_handle());
                }
            }
        })
        .build(context)
        .expect("failed to run Welkin")
        .run(|app, event| {
            if let tauri::RunEvent::ExitRequested { ref api, .. } = event
                && !QUITTING.load(std::sync::atomic::Ordering::Relaxed)
                && app.get_webview_window("settings").is_some()
                && show_settings(app).is_ok()
                && app.emit_to("settings", "welkin:quit", ()).is_ok()
            {
                api.prevent_exit();
            }
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event {
                let _ = reveal(app);
            }
        });
}
