//! Only an explicit settings request should ever ask for location.

#[cfg(target_os = "macos")]
unsafe extern "C" {
    fn welkin_on_battery() -> bool;
    fn welkin_locate(latitude: *mut f64, longitude: *mut f64) -> i32;
}

#[tauri::command]
pub fn on_battery() -> bool {
    #[cfg(target_os = "macos")]
    // SAFETY: The native function takes no arguments and releases its own snapshot.
    unsafe {
        welkin_on_battery()
    }
    #[cfg(not(target_os = "macos"))]
    false
}

#[tauri::command]
pub async fn locate(window: tauri::WebviewWindow) -> Result<[f64; 2], String> {
    if window.label() != "settings" {
        return Err("Open Settings to request device location.".into());
    }
    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(|| {
            let (mut latitude, mut longitude) = (0.0, 0.0);
            // SAFETY: Both output pointers are distinct, writable and valid for
            // the duration of the call. The native code never retains them.
            let status = unsafe { welkin_locate(&mut latitude, &mut longitude) };
            decode_location(status, latitude, longitude)
        })
        .await
        .map_err(|_| "Could not request location. Enter coordinates manually.".to_owned())?
    }
    #[cfg(not(target_os = "macos"))]
    Err("Device location is unavailable. Enter coordinates manually.".to_owned())
}

#[cfg(any(target_os = "macos", test))]
fn decode_location(status: i32, lat: f64, lon: f64) -> Result<[f64; 2], String> {
    match status {
        0 if (-90.0..=90.0).contains(&lat) && (-180.0..=180.0).contains(&lon) => {
            Ok([lat, lon].map(|degrees| (degrees * 100.0).round() / 100.0))
        }
        2 => Err("Location access is off. Enter coordinates manually.".into()),
        3 => Err("Location timed out. Try again or enter coordinates manually.".into()),
        _ => Err("Location is unavailable. Enter coordinates manually.".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::decode_location;

    #[test]
    fn location_rounds_before_leaving_native_code() {
        assert_eq!(decode_location(0, -12.347, 34.564), Ok([-12.35, 34.56]));
        assert_eq!(decode_location(0, 0.0, 0.0), Ok([0.0, 0.0]));
    }

    #[test]
    fn invalid_or_failed_fixes_never_return_coordinates() {
        for code in [1, 2, 3] {
            assert!(decode_location(code, 0.0, 0.0).is_err());
        }
        assert!(decode_location(0, f64::NAN, 0.0).is_err());
        assert!(decode_location(0, 0.0, 180.1).is_err());
    }
}
