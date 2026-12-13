//! Request snapshots and forward Mac lifecycle hints without any input data.

use std::collections::BTreeMap;
use tauri::WebviewWindow;

#[cfg(target_os = "macos")]
use std::ffi::c_void;

#[cfg(target_os = "macos")]
unsafe extern "C" {
    fn welkin_on_battery() -> bool;
    fn welkin_idle_seconds() -> f64;
    fn welkin_observe_ambient(
        window: *mut c_void,
        context: *mut c_void,
        notify: unsafe extern "C" fn(*mut c_void, bool),
        release: unsafe extern "C" fn(*mut c_void),
    );
}

#[cfg(target_os = "macos")]
pub fn observe(window: &WebviewWindow) -> tauri::Result<()> {
    use tauri::{AppHandle, Emitter, Manager};

    unsafe extern "C" fn notify(context: *mut c_void, clock: bool) {
        // SAFETY: The observer retains the context until delivery completes.
        let app = unsafe { &*context.cast::<AppHandle>() };
        crate::tray::sync_window(app);
        if clock {
            let _ = app.emit_to("settings", "welkin:ambient", true);
        }
        let _ = app.emit_to("main", "welkin:ambient", clock);
    }

    unsafe extern "C" fn release(context: *mut c_void) {
        // SAFETY: Called exactly once by the window observer's dealloc.
        drop(unsafe { Box::from_raw(context.cast::<AppHandle>()) });
    }

    let native = window.ns_window()?;
    let app = Box::into_raw(Box::new(window.app_handle().clone()));
    // SAFETY: Setup runs on the AppKit thread. The observer owns this box
    // and borrows the window only to register notifications.
    unsafe { welkin_observe_ambient(native, app.cast(), notify, release) };
    Ok(())
}

#[cfg(any(target_os = "macos", test))]
fn is_idle(seconds: f64) -> bool {
    seconds.is_finite() && seconds >= 300.0
}

#[cfg(target_os = "macos")]
async fn is_occluded(window: &WebviewWindow) -> Result<bool, String> {
    use objc2_app_kit::{NSWindow, NSWindowOcclusionState};

    // Tauri commands can run off the AppKit thread. Send only the result
    // back to the worker. A missed snapshot leaves the previous policy intact.
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    let handle = window.clone();
    let _ = window.run_on_main_thread(move || {
        if let Ok(ptr) = handle.ns_window() {
            // SAFETY: The live Tauri window owns this NSWindow. The reference
            // is created and consumed entirely on the main thread.
            let native = unsafe { &*ptr.cast::<NSWindow>() };
            crate::placement::refresh_if_needed(native);
            let visible = native
                .occlusionState()
                .contains(NSWindowOcclusionState::Visible);
            let _ = tx.try_send(!visible);
        }
    });
    rx.recv().await.ok_or_else(|| "Window unavailable.".into())
}

#[tauri::command]
pub async fn ambient_state(window: WebviewWindow) -> Result<BTreeMap<&'static str, bool>, String> {
    if window.label() != "main" {
        return Err("Only the scene can request ambient state.".into());
    }
    #[cfg(target_os = "macos")]
    let (battery, idle, occluded) = {
        // SAFETY: Both helpers take no parameters, return scalar snapshots
        // and retain no state. Benchmarks still measure power and visibility.
        let battery = unsafe { welkin_on_battery() };
        let idle = !cfg!(feature = "benchmark") && is_idle(unsafe { welkin_idle_seconds() });
        (battery, idle, is_occluded(&window).await?)
    };
    #[cfg(not(target_os = "macos"))]
    let (battery, idle, occluded) = (false, false, false);
    Ok(BTreeMap::from([
        ("battery", battery),
        ("idle", idle),
        ("occluded", occluded),
    ]))
}

#[cfg(test)]
mod tests {
    use super::is_idle;

    #[test]
    fn five_minutes_of_continuous_inactivity_pauses_motion() {
        assert!(!is_idle(299.999));
        assert!(is_idle(300.0));
        assert!(is_idle(3600.0));
        assert!(!is_idle(0.0));
    }

    #[test]
    fn invalid_idle_duration_does_not_freeze_the_scene() {
        for invalid in [-1.0, f64::NAN, f64::INFINITY] {
            assert!(!is_idle(invalid));
        }
    }
}
