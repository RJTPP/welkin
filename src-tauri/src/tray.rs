use tauri::{
    App, AppHandle, Emitter, Manager, Wry,
    image::Image,
    menu::{CheckMenuItem, MenuBuilder, MenuItem, SubmenuBuilder},
    tray::TrayIconBuilder,
};
use tauri_plugin_store::StoreExt;

const CLOCKS: [&str; 3] = ["hover", "always", "hidden"];

struct Controls {
    visibility: MenuItem<Wry>,
    restore: MenuItem<Wry>,
    clock: [CheckMenuItem<Wry>; 3],
    top: CheckMenuItem<Wry>,
    #[cfg(target_os = "macos")]
    sizes: [CheckMenuItem<Wry>; 3],
}

pub fn install(app: &App) -> tauri::Result<()> {
    let visibility = MenuItem::with_id(app, "toggle", "Show Welkin", true, None::<&str>)?;
    let restore = MenuItem::with_id(app, "restore", "Restore Interaction", false, None::<&str>)?;
    let check = |id: &str, title: &str, key: Option<&str>| {
        CheckMenuItem::with_id(app, id, title, true, false, key)
    };
    let clock = [
        check("clock-hover", "Show on Hover", None)?,
        check("clock-always", "Always Visible", None)?,
        check("clock-hidden", "Hidden", None)?,
    ];
    let top = check("top", "Keep on Top", Some("CmdOrCtrl+T"))?;
    #[cfg(target_os = "macos")]
    let sizes = [
        check("size-100", "100%  ·  480 × 320", Some("Cmd+1"))?,
        check("size-70", "70%  ·  336 × 224", Some("Cmd+2"))?,
        check("size-50", "50%  ·  240 × 160", Some("Cmd+3"))?,
    ];
    let submenu = |title: &str, items: &[CheckMenuItem<Wry>; 3]| {
        SubmenuBuilder::new(app, title)
            .items(&[&items[0], &items[1], &items[2]])
            .build()
    };
    let menu = MenuBuilder::new(app)
        .item(&visibility)
        .item(&restore)
        .separator();
    #[cfg(target_os = "macos")]
    let menu = menu.item(&submenu("Window Size", &sizes)?);
    let menu = menu
        .item(&submenu("Clock", &clock)?)
        .item(&top)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "settings",
            "Settings…",
            true,
            Some("CmdOrCtrl+Comma"),
        )?)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "quit",
            "Quit Welkin",
            true,
            Some("CmdOrCtrl+Q"),
        )?)
        .build()?;

    TrayIconBuilder::new()
        .icon_templated(sunrise())
        .tooltip("Welkin")
        .menu(&menu)
        .on_menu_event(|app, event| dispatch(app, event.id().as_ref()))
        .build(app)?;
    app.manage(Controls {
        visibility,
        restore,
        clock,
        top,
        #[cfg(target_os = "macos")]
        sizes,
    });
    Ok(())
}

fn shown(window: &tauri::WebviewWindow) -> bool {
    window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false)
}

#[cfg(any(target_os = "macos", test))]
fn preset_index(width: f64, height: f64) -> Option<usize> {
    [(480., 320.), (336., 224.), (240., 160.)]
        .iter()
        .position(|&size| size == (width, height))
}

// Use the actual AppKit frame in points, including temporary Settings previews.
pub fn sync_window(app: &AppHandle) {
    let Some(controls) = app.try_state::<Controls>() else {
        return;
    };
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let _ = controls.visibility.set_text(if shown(&window) {
        "Hide Welkin"
    } else {
        "Show Welkin"
    });
    #[cfg(target_os = "macos")]
    if let Ok(native) = crate::frame::native(&window) {
        let size = native.frame().size;
        let selected = preset_index(size.width, size.height);
        for (index, item) in controls.sizes.iter().enumerate() {
            let _ = item.set_checked(Some(index) == selected);
        }
    }
}

pub fn sync_interaction(app: &AppHandle, click_through: bool) {
    if let Some(controls) = app.try_state::<Controls>() {
        let _ = controls.restore.set_enabled(click_through);
    }
}

fn sync_preferences(app: &AppHandle, clock: &str, top: bool) {
    if let Some(controls) = app.try_state::<Controls>() {
        for (mode, item) in CLOCKS.iter().zip(&controls.clock) {
            let _ = item.set_checked(*mode == clock);
        }
        let _ = controls.top.set_checked(top);
    }
}

pub fn sync_saved(app: &AppHandle) {
    if app.try_state::<Controls>().is_none() || cfg!(feature = "benchmark") {
        return;
    }
    let store = app.get_store("settings.json").or_else(|| {
        if !crate::preferences::preferences_supported(app.clone()) {
            return None;
        }
        app.store_builder("settings.json")
            .disable_auto_save()
            .build()
            .ok()
    });
    let saved = store.and_then(|s| s.get("preferences")).unwrap_or_default();
    let clock = saved["clock"]
        .as_str()
        .filter(|mode| CLOCKS.contains(mode))
        .unwrap_or("hover");
    sync_preferences(app, clock, saved["alwaysOnTop"].as_bool().unwrap_or(true));
}

// Only the editor can preview checks. Never pass coordinates or write a draft to disk.
#[tauri::command]
pub fn preview_menu(window: tauri::WebviewWindow, clock: String, top: bool) {
    if window.label() == "settings" && CLOCKS.contains(&clock.as_str()) {
        sync_preferences(window.app_handle(), &clock, top);
    }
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

fn edit_preference(next: &mut serde_json::Value, action: &str) {
    if action == "top" {
        next["alwaysOnTop"] = (!next["alwaysOnTop"].as_bool().unwrap_or(true)).into();
    } else if action == "clock" {
        next["clock"] = match next["clock"].as_str() {
            Some("always") => "hidden",
            Some("hidden") => "hover",
            _ => "always",
        }
        .into();
    } else if let Some(mode) = action
        .strip_prefix("clock-")
        .filter(|mode| CLOCKS.contains(mode))
    {
        next["clock"] = mode.into();
    }
}

fn change_preference(app: &tauri::AppHandle, action: &str) -> Result<(), ()> {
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
    let mut next = previous.clone().unwrap_or_else(|| {
        // A first menu write must preserve the new-install season default.
        if store.get("setupComplete").and_then(|v| v.as_bool()) == Some(true) {
            serde_json::json!({"season": "original"})
        } else {
            serde_json::json!({"season": "automatic", "setupPending": true})
        }
    });
    edit_preference(&mut next, action);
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
                && shown(&w)
            {
                w.hide()
            } else {
                crate::reveal(app)
            }
        }
        "clock" | "clock-hover" | "clock-always" | "clock-hidden" | "top" => {
            let result = change_preference(app, id);
            if app.get_webview_window("settings").is_none() || result.is_err() {
                sync_saved(app);
            }
            if result.is_err() {
                let _ = app.emit_to("main", "welkin:command-error", ());
            }
            return;
        }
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
    sync_window(app);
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

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn sizes_use_points_and_leave_custom_frames_unchecked() {
        assert_eq!(preset_index(480., 320.), Some(0));
        assert_eq!(preset_index(336., 224.), Some(1));
        assert_eq!(preset_index(240., 160.), Some(2));
        assert_eq!(preset_index(360., 240.), None);
        assert_eq!(preset_index(480., 321.), None);
    }

    #[test]
    fn clock_selection_is_exclusive_and_repeatable() {
        let mut prefs = json!({"motion":false, "alwaysOnTop":true});
        for mode in CLOCKS {
            let action = format!("clock-{mode}");
            edit_preference(&mut prefs, &action);
            edit_preference(&mut prefs, &action);
            assert_eq!(
                prefs,
                json!({"motion":false, "alwaysOnTop":true,"clock":mode})
            );
        }
    }

    #[test]
    fn keyboard_cycle_and_top_follow_the_same_preferences() {
        let mut prefs = json!(null);
        for mode in ["always", "hidden", "hover"] {
            edit_preference(&mut prefs, "clock");
            assert_eq!(prefs["clock"], mode);
        }
        edit_preference(&mut prefs, "top");
        assert_eq!(prefs, json!({"clock":"hover", "alwaysOnTop":false}));
        edit_preference(&mut prefs, "top");
        assert_eq!(prefs["alwaysOnTop"], true);
    }
}
