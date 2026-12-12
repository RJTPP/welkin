//! Check before opening the store. The plugin saves all open stores at exit.
use serde_json::Value;

fn supported(bytes: &[u8]) -> bool {
    let Ok(data) = serde_json::from_slice::<Value>(bytes) else {
        return false;
    };
    data.is_object()
        && ["schemaVersion", "version"]
            .iter()
            .all(|key| data.get(*key).is_none() && data["preferences"].get(*key).is_none())
}

#[tauri::command]
pub fn preferences_supported(app: tauri::AppHandle) -> bool {
    let Ok(path) = tauri_plugin_store::resolve_store_path(&app, "settings.json") else {
        return false;
    };
    match std::fs::read(path) {
        Ok(bytes) => supported(&bytes),
        Err(error) => error.kind() == std::io::ErrorKind::NotFound,
    }
}

#[test]
fn detects_unsupported_files_before_the_store_can_rewrite_them() {
    assert!(supported(br#"{"preferences":{"clock":"hover"}}"#));
    assert!(!supported(br#"{"preferences":{"schemaVersion":2}}"#));
    assert!(!supported(br#"{"version":null}"#));
    assert!(!supported(b"bad"));
}
