//! A short, main-thread start/read/cancel protocol, scoped to Settings.
use std::sync::atomic::{AtomicU32, Ordering};
use tauri_plugin_store::JsonValue;

static NEXT: AtomicU32 = AtomicU32::new(1);

#[tauri::command]
pub fn location_token(window: tauri::WebviewWindow) -> Result<u32, String> {
    if window.label() != "settings" {
        return Err("Open Settings.".into());
    }
    Ok(NEXT.fetch_add(1, Ordering::Relaxed))
}

#[cfg(target_os = "macos")]
unsafe extern "C" {
    fn welkin_location(action: i32, id: u32, lat: *mut f64, lon: *mut f64) -> i32;
}

#[cfg(target_os = "macos")]
pub fn closed() {
    // SAFETY: cancel never accesses the outputs. Window destruction runs on the event loop.
    unsafe {
        welkin_location(
            3,
            NEXT.load(Ordering::Relaxed) - 1,
            std::ptr::null_mut(),
            std::ptr::null_mut(),
        );
    }
}

#[tauri::command]
pub fn location_request(
    window: tauri::WebviewWindow,
    action: &str,
    id: u32,
) -> Result<JsonValue, String> {
    if window.label() != "settings" || id == 0 {
        return Err("Open Settings to request device location.".into());
    }
    #[cfg(target_os = "macos")]
    {
        let operation = match action {
            "start" => 0,
            "read" => 1,
            "cancel" => 2,
            _ => return Err("Invalid location action".into()),
        };
        let (mut lat, mut lon) = (0.0, 0.0);
        // SAFETY: the native function writes only during this call.
        let status = unsafe { welkin_location(operation, id, &mut lat, &mut lon) };
        if operation == 2 {
            return Ok(JsonValue::Null);
        }
        match status {
            4 => Ok("permission".into()),
            5 => Ok("finding".into()),
            6 => Err("Location is restricted. Enter coordinates manually.".into()),
            _ => decode_location(status, lat, lon).map(JsonValue::from),
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = action;
        Err("Device location is unavailable. Enter coordinates manually.".into())
    }
}

#[cfg(any(target_os = "macos", test))]
fn decode_location(status: i32, lat: f64, lon: f64) -> Result<[f64; 2], String> {
    match status {
        0 if (-90.0..=90.0).contains(&lat) && (-180.0..=180.0).contains(&lon) => {
            Ok([lat, lon].map(|degrees| (degrees * 10.0).round() / 10.0))
        }
        2 => Err("Check System Settings → Privacy & Security → Location Services or enter coordinates manually.".into()),
        3 => Err("Location timed out. Try again or enter coordinates manually.".into()),
        _ => Err("Location is unavailable. Enter coordinates manually.".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::decode_location;

    #[test]
    fn location_rounds_before_leaving_native_code() {
        assert_eq!(decode_location(0, -12.347, 34.564), Ok([-12.3, 34.6]));
        assert_eq!(decode_location(0, 89.99, -179.99), Ok([90.0, -180.0]));
        assert_eq!(decode_location(0, 0.0, 0.0), Ok([0.0, 0.0]));
    }

    #[test]
    fn invalid_or_failed_fixes_never_return_coordinates() {
        for code in [1, 2, 3] {
            assert!(decode_location(code, 0.0, 0.0).is_err());
        }
        assert!(decode_location(0, f64::NAN, 0.0).is_err());
        assert!(decode_location(0, 0.0, 180.01).is_err());
    }
}
