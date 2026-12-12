//! Keep global key registration and command delivery on the application event loop.
use std::{cell::RefCell, collections::HashSet};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
use tauri_plugin_store::StoreExt;

type Keys = [String; 2];
#[derive(Default)]
struct Bindings {
    saved: Keys,
    active: Keys,
    held: HashSet<u32>,
    available: bool,
}
thread_local! {
    static STATE: RefCell<Bindings> = RefCell::default();
}

fn shortcut(key: &str) -> Result<Shortcut, &'static str> {
    let letter = key.strip_prefix("Control+Command+").unwrap_or("");
    if letter.len() != 1
        || !letter
            .bytes()
            .all(|b| b.is_ascii_uppercase() || b.is_ascii_digit())
    {
        return Err("Use Control and Command with a letter or number.");
    }
    key.parse().map_err(|_| "Unsupported shortcut.")
}

fn replace(
    old: &Keys,
    next: &Keys,
    register: impl Fn(&str, bool) -> bool,
    save: impl FnOnce() -> bool,
) -> Result<(), &'static str> {
    if !next[0].is_empty() && next[0] == next[1] {
        return Err("Choose different shortcuts for each action.");
    }
    for key in next.iter().filter(|key| !key.is_empty()) {
        shortcut(key)?;
    }
    let mut added = Vec::new();
    let mut removed = Vec::new();
    let result = (|| {
        for key in next.iter().filter(|k| !k.is_empty() && !old.contains(k)) {
            if !register(key, true) {
                return Err("Shortcut unavailable. Try another combination.");
            }
            added.push(key);
        }
        for key in old.iter().filter(|k| !k.is_empty() && !next.contains(k)) {
            if !register(key, false) {
                return Err("Could not remove shortcut. Restart Welkin.");
            }
            removed.push(key);
        }
        if !save() {
            return Err("Could not save shortcuts. Please retry.");
        }
        Ok(())
    })();
    if result.is_err() {
        let mut restored = true;
        for key in added {
            restored &= register(key, false);
        }
        for key in removed {
            restored &= register(key, true);
        }
        if !restored {
            return Err("Restart Welkin to restore your previous shortcuts.");
        }
    }
    result
}

fn register(app: &AppHandle, key: &str, enable: bool) -> bool {
    let Ok(key) = shortcut(key) else { return false };
    let manager = app.global_shortcut();
    if enable {
        manager.register(key).is_ok()
    } else {
        manager.unregister(key).is_ok()
    }
}

impl Bindings {
    fn action(&mut self, id: u32, pressed: bool) -> Option<&'static str> {
        if !pressed {
            self.held.remove(&id);
            return None;
        }
        if !self.held.insert(id) {
            return None;
        }
        let index = self
            .active
            .iter()
            .position(|k| shortcut(k).is_ok_and(|s| s.id() == id))?;
        Some(["toggle", "restore"][index])
    }
}

static CAPTURING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

#[tauri::command]
pub fn capture_binding(window: WebviewWindow, active: bool) {
    if window.label() == "settings" {
        CAPTURING.store(active, std::sync::atomic::Ordering::Relaxed);
    }
}

pub fn end_capture() {
    CAPTURING.store(false, std::sync::atomic::Ordering::Relaxed);
}

pub fn initialize(app: &AppHandle) {
    if cfg!(feature = "benchmark") {
        return;
    }
    let plugin = tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app: &AppHandle, key, event| {
            let handle = app.clone();
            let id = key.id();
            let _ = app.run_on_main_thread(move || {
                let action =
                    STATE.with_borrow_mut(|s| s.action(id, event.state == ShortcutState::Pressed));
                if let Some(action) = action {
                    if CAPTURING.load(std::sync::atomic::Ordering::Relaxed)
                        && let Some(editor) = handle.get_webview_window("settings")
                        && editor.is_focused().unwrap_or(false)
                    {
                        let key = STATE
                            .with_borrow(|s| s.active[usize::from(action == "restore")].clone());
                        let _ = editor.emit_to("settings", "welkin:capture", key);
                        return;
                    }
                    crate::tray::dispatch(&handle, action);
                }
            });
        })
        .build();
    if app.plugin(plugin).is_err() {
        return;
    }
    let Ok(store) = app
        .store_builder("shortcuts.json")
        .disable_auto_save()
        .build()
    else {
        return;
    };
    let saved = store.get("bindings");
    STATE.with_borrow_mut(|s| {
        s.available = true;
        for i in 0..2 {
            let key = saved
                .as_ref()
                .and_then(|v| v.get(i))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            s.saved[i] = key.to_owned();
            if !key.is_empty() && !s.active.iter().any(|k| k == key) && register(app, key, true) {
                s.active[i] = key.to_owned();
            }
        }
    });
}

fn configure(app: &AppHandle, keys: Option<Keys>) -> Result<(Keys, [bool; 2]), String> {
    STATE.with_borrow_mut(|s| {
        if !s.available {
            return Err("Global shortcuts unavailable.".into());
        }
        if let Some(next) = keys {
            let store = app
                .store_builder("shortcuts.json")
                .disable_auto_save()
                .build()
                .map_err(|_| "Could not open shortcut settings.")?;
            replace(
                &s.active,
                &next,
                |key, enable| register(app, key, enable),
                || {
                    store.set("bindings", next.to_vec());
                    if store.save().is_err() {
                        store.set("bindings", s.saved.to_vec());
                        return false;
                    }
                    true
                },
            )?;
            s.held.retain(|id| {
                next.iter()
                    .any(|k| shortcut(k).is_ok_and(|s| s.id() == *id))
            });
            s.saved = next.clone();
            s.active = next;
        }
        Ok((
            s.saved.clone(),
            std::array::from_fn(|i| s.saved[i] != s.active[i]),
        ))
    })
}

#[tauri::command]
pub async fn bindings(
    window: WebviewWindow,
    keys: Option<Keys>,
) -> Result<(Keys, [bool; 2]), String> {
    if window.label() != "settings" {
        return Err("Open Settings to configure shortcuts.".into());
    }
    let app = window.app_handle().clone();
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    window
        .run_on_main_thread(move || {
            let _ = tx.try_send(configure(&app, keys));
        })
        .map_err(|_| "Shortcuts unavailable.")?;
    rx.recv().await.ok_or("Settings closed.")?
}

#[cfg(test)]
mod tests {
    use super::*;
    const A: &str = "Control+Command+A";
    const B: &str = "Control+Command+2";

    #[test]
    fn rejects_unmodified_and_duplicate_keys() {
        for k in ["A", "Command+Q", "Control+Command+F10", "Control+Command+a"] {
            assert!(shortcut(k).is_err());
        }
        assert!(
            replace(
                &Keys::default(),
                &[A.into(), A.into()],
                |_, _| panic!(),
                || panic!()
            )
            .is_err()
        );
    }

    #[test]
    fn rolls_back_conflicts_and_save_failures() {
        let active = RefCell::new(HashSet::new());
        let register = |k: &str, on: bool| {
            if on {
                active.borrow_mut().insert(k.to_string())
            } else {
                active.borrow_mut().remove(k)
            }
        };
        let next = [A.into(), B.into()];
        assert!(
            replace(
                &Keys::default(),
                &next,
                |k, on| k != B && register(k, on),
                || panic!()
            )
            .is_err()
        );
        assert!(active.borrow().is_empty());
        let one = [A.into(), String::new()];
        assert!(replace(&Keys::default(), &one, register, || true).is_ok());
        assert!(replace(&one, &[B.into(), String::new()], register, || false).is_err());
        assert_eq!(*active.borrow(), HashSet::from([A.to_owned()]));
        assert!(replace(&one, &Keys::default(), register, || true).is_ok());
        assert!(active.borrow().is_empty());
    }

    #[test]
    fn one_action_per_press() {
        let mut bindings = Bindings {
            active: [A.into(), B.into()],
            ..Default::default()
        };
        let id = shortcut(B).unwrap().id();
        assert_eq!(bindings.action(id, true), Some("restore"));
        assert_eq!(bindings.action(id, true), None);
        assert_eq!(bindings.action(id, false), None);
        assert_eq!(bindings.action(id, true), Some("restore"));
    }
}
