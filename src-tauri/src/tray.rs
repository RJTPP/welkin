use tauri::{App, Emitter, Manager, image::Image, menu::MenuBuilder, tray::TrayIconBuilder};
use tauri_plugin_store::StoreExt;

pub fn install(app: &App) -> tauri::Result<()> {
    let menu = MenuBuilder::new(app)
        .text("show", "Show Welkin")
        .text("hide", "Hide Welkin")
        .text("restore", "Restore interaction");
    #[cfg(target_os = "macos")]
    let menu = menu
        .separator()
        .text("size-100", "100%  ·  480 × 320")
        .text("size-70", "70%  ·  336 × 224")
        .text("size-50", "50%  ·  240 × 160");
    let menu = menu
        .separator()
        .text("clock", "Cycle clock")
        .text("top", "Toggle Keep on top")
        .text("settings", "Settings…")
        .separator()
        .text("quit", "Quit Welkin")
        .build()?;

    TrayIconBuilder::new()
        .icon_templated(sunrise())
        .tooltip("Welkin")
        .menu(&menu)
        .on_menu_event(|app, event| dispatch(app, event.id().as_ref()))
        .build(app)?;
    Ok(())
}

#[tauri::command]
pub fn local_action(window: tauri::WebviewWindow, action: String) -> tauri::Result<()> {
    if !matches!(
        action.as_str(),
        "settings" | "size-100" | "size-70" | "size-50" | "clock" | "top" | "hide" | "quit"
    ) {
        return Ok(());
    }
    let app = window.app_handle().clone();
    window.run_on_main_thread(move || dispatch(&app, &action))
}

fn toggle_preference(app: &tauri::AppHandle, action: &str) -> Result<(), ()> {
    if app.get_webview_window("settings").is_some() {
        crate::show_settings(app).map_err(|_| ())?;
        return app
            .emit_to("settings", "welkin:command", action)
            .map_err(|_| ());
    }
    if !crate::preferences::preferences_supported(app.clone()) {
        return Err(());
    }
    let store = app
        .store_builder("settings.json")
        .disable_auto_save()
        .build()
        .map_err(|_| ())?;
    let previous = store.get("preferences");
    if store.has("schemaVersion")
        || store.has("version")
        || previous.as_ref().is_some_and(|v| {
            !v.is_object() || v.get("version").is_some() || v.get("schemaVersion").is_some()
        })
    {
        return Err(());
    }
    let mut next = previous.clone().unwrap_or_default();
    if action == "clock" {
        next["clock"] = match next["clock"].as_str().unwrap_or("hover") {
            "hover" => "always",
            "always" => "hidden",
            _ => "hover",
        }
        .into();
    } else {
        next["alwaysOnTop"] = (!next["alwaysOnTop"].as_bool().unwrap_or(true)).into();
    }
    store.set("preferences", next);
    if store.save().is_err() {
        if let Some(old) = previous {
            store.set("preferences", old)
        } else {
            store.delete("preferences");
        }
        return Err(());
    }
    app.emit_to("main", "welkin:settings", ()).map_err(|_| ())
}

pub fn dispatch(app: &tauri::AppHandle, id: &str) {
    let result = match id {
        "toggle" => {
            if let Some(w) = app.get_webview_window("main")
                && w.is_visible().unwrap_or(false)
                && !w.is_minimized().unwrap_or(false)
            {
                w.hide()
            } else {
                crate::reveal(app)
            }
        }
        "clock" | "top" => {
            if toggle_preference(app, id).is_err() {
                let _ = app.emit_to("main", "welkin:command-error", ());
            }
            return;
        }
        "show" => crate::reveal(app),
        "hide" => app.get_webview_window("main").map_or(Ok(()), |w| w.hide()),
        "restore" => crate::interaction::restore(app),
        #[cfg(target_os = "macos")]
        id @ ("size-100" | "size-70" | "size-50") => {
            let percent = match id {
                "size-50" => 50,
                "size-70" => 70,
                _ => 100,
            };
            app.get_webview_window("main").map_or(Ok(()), |w| {
                crate::placement::preset(&w, percent)?;
                crate::reveal(app)
            })
        }
        "settings" => crate::show_settings(app),
        "quit" => return app.exit(0),
        _ => return,
    };
    if let Err(error) = result {
        eprintln!("Menu action failed: {error}");
    }
}

// A monochrome sun with five rays above two lines of water. The system
// applies the light or dark menu bar color to this alpha mask.
fn sunrise() -> Image<'static> {
    let mut pixels = Vec::with_capacity(36 * 36 * 4);
    for y in -20i32..16 {
        for x in -18i32..18 {
            let x = x.abs();
            let sun = y < 0 && x * x + y * y <= 9 * 9;
            let rays = (x <= 1 && (-17..=-13).contains(&y))
                || ((x + y).abs() <= 2 && (18..=23).contains(&(x - y)))
                || ((13..=16).contains(&x) && (-3..=-1).contains(&y));
            let water = ((2..=4).contains(&y) && x <= 16) || ((8..=10).contains(&y) && x <= 10);
            let alpha = if sun || rays || water { 255 } else { 0 };
            pixels.extend_from_slice(&[0, 0, 0, alpha]);
        }
    }
    Image::new_owned(pixels, 36, 36)
}

// AppKit's predefined Quit terminates directly. Keep the rest of Tauri's
// standard Mac menus and send Command-Q through the Settings close decision.
#[cfg(target_os = "macos")]
pub fn mac_menu(app: &tauri::AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{Menu, MenuItemBuilder, MenuItemKind};
    let menu = Menu::default(app)?;
    if let Some(MenuItemKind::Submenu(application)) = menu.items()?.first() {
        let items = application.items()?;
        // Tauri 2.13 puts Quit last in the application submenu.
        if let Some(MenuItemKind::Predefined(_)) = items.last() {
            application.remove_at(items.len() - 1)?;
            application.append(
                &MenuItemBuilder::with_id("app-quit", "Quit Welkin")
                    .accelerator("Cmd+Q")
                    .build(app)?,
            )?;
        }
    }
    Ok(menu)
}
