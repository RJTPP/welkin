//! Only the scene ignores clicks. Menu recovery is independent of its webview.

use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};
use tauri_plugin_store::StoreExt;

pub struct Interaction {
    pub menu: bool,
    enabled: AtomicBool,
    pending: AtomicBool,
}

impl Interaction {
    fn enabled(&self) -> bool {
        self.enabled.load(Ordering::Relaxed)
    }
}

fn saved_mode(menu: bool, benchmark: bool, saved: Option<bool>) -> bool {
    menu && !benchmark && saved.unwrap_or(false)
}

fn store(
    app: &AppHandle,
) -> tauri_plugin_store::Result<std::sync::Arc<tauri_plugin_store::Store<tauri::Wry>>> {
    // Keep menu recovery separate from an open, unsaved preferences draft.
    app.store_builder("interaction.json")
        .disable_auto_save()
        .build()
}

pub fn initialize(app: &AppHandle, menu: bool) {
    app.manage(Interaction {
        menu,
        enabled: AtomicBool::new(false),
        pending: AtomicBool::new(false),
    });
    if !menu || cfg!(feature = "benchmark") {
        return;
    }
    let saved = store(app)
        .ok()
        .and_then(|s| s.get("clickThrough"))
        .and_then(|v| v.as_bool());
    if saved_mode(menu, cfg!(feature = "benchmark"), saved) && apply(app, true).is_err() {
        eprintln!("Could not restore click-through. Keeping the scene interactive.");
    }
}

// Serialize native changes and menu recovery on the AppKit event loop.
fn apply(app: &AppHandle, enabled: bool) -> Result<(), String> {
    let state = app.state::<Interaction>();
    if enabled && !state.menu {
        return Err("Click-through needs the menu bar icon.".into());
    }
    let scene = app.get_webview_window("main").ok_or("Scene unavailable.")?;
    #[cfg(target_os = "macos")]
    {
        let native = crate::frame::native(&scene).map_err(|_| "Could not access the scene.")?;
        if enabled {
            native.setAlphaValue(1.);
        }
        native.setIgnoresMouseEvents(enabled);
    }
    #[cfg(not(target_os = "macos"))]
    scene
        .set_ignore_cursor_events(enabled)
        .map_err(|_| "Could not change click-through.")?;
    state.enabled.store(enabled, Ordering::Relaxed);
    crate::tray::sync_interaction(app, enabled);
    Ok(())
}

fn change(app: &AppHandle, enabled: bool) -> Result<(), String> {
    apply(app, enabled)?;
    let result = store(app).and_then(|store| {
        store.set("clickThrough", enabled);
        if let Err(error) = store.save() {
            // A failed write must never leave a newly passive window or
            // a cached true value that the store can flush on exit.
            store.set("clickThrough", false);
            return Err(error);
        }
        Ok(())
    });
    if result.is_err() && enabled {
        apply(app, false)?;
    }
    // A failed recovery is effective in memory. Settings must still retry
    // the disk write, including when it is reopened during this session.
    app.state::<Interaction>()
        .pending
        .store(result.is_err(), Ordering::Relaxed);
    let _ = app.emit_to("main", "welkin:interaction", ());
    result.map_err(|_| "Interaction restored, but the change could not be saved.".into())
}

pub fn restore(app: &AppHandle) -> tauri::Result<()> {
    #[cfg(target_os = "macos")]
    if objc2_foundation::MainThreadMarker::new().is_none() {
        let handle = app.clone();
        return app.run_on_main_thread(move || {
            let _ = restore(&handle);
        });
    }
    if let Err(message) = change(app, false) {
        eprintln!("{message}");
        let _ = app.emit_to("main", "welkin:interaction-error", message);
    }
    let _ = app.emit_to("settings", "welkin:interaction-restored", ());
    crate::reveal(app)
}

#[tauri::command]
pub fn interaction_state(state: tauri::State<'_, Interaction>) -> BTreeMap<&'static str, bool> {
    BTreeMap::from([
        ("available", state.menu),
        ("enabled", state.enabled()),
        ("pending", state.pending.load(Ordering::Relaxed)),
    ])
}

#[tauri::command]
pub async fn set_click_through(window: WebviewWindow, enabled: bool) -> Result<(), String> {
    if window.label() != "settings" {
        return Err("Open Settings to change click-through.".into());
    }
    let app = window.app_handle().clone();
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    window
        .run_on_main_thread(move || {
            let _ = tx.try_send(change(&app, enabled));
        })
        .map_err(|_| "Could not change interaction.")?;
    rx.recv().await.ok_or("Window closed.")?
}

#[tauri::command]
pub fn set_faded(window: WebviewWindow, faded: bool, opacity: u8) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Only the scene can fade.".into());
    }
    #[cfg(target_os = "macos")]
    {
        let scene = window.clone();
        window
            .run_on_main_thread(move || {
                if let Ok(native) = crate::frame::native(&scene) {
                    let fade = faded && !native.ignoresMouseEvents() && !native.inLiveResize();
                    native.setAlphaValue(
                        f64::from(opacity.clamp(40, 100)) / 100. * if fade { 0.42 } else { 1. },
                    );
                }
            })
            .map_err(|_| "Could not fade the scene.")?;
    }
    #[cfg(not(target_os = "macos"))]
    let _ = (faded, opacity);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn click_through_requires_explicit_opt_in_and_a_recovery_menu() {
        for preference in [None, Some(false), Some(true)] {
            assert!(!saved_mode(false, false, preference));
            assert!(!saved_mode(true, true, preference));
            assert_eq!(
                saved_mode(true, false, preference),
                preference == Some(true)
            );
        }
    }
}
