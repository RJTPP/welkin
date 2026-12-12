//! Opt-in desktop profiling. Only included with the benchmark feature.

use std::thread;
use std::time::{Duration, Instant};
use tauri::Manager;

#[tauri::command]
pub fn report_benchmark(report: String) {
    println!("[welkin] {report}");
}

pub fn start(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let window = app
        .get_webview_window("main")
        .ok_or("missing main window")?;
    let start = Instant::now();
    println!("[welkin] 0s visible");
    thread::spawn(move || {
        thread::sleep(Duration::from_secs(18));
        // Exercise the same hide/show path as the menu bar. A borderless
        // accessory window has no standard minimize control or Dock tile.
        if let Err(err) = window.hide() {
            eprintln!("[welkin] hide failed: {err}");
            return;
        }
        println!(
            "[welkin] {:?} hidden, visible={:?}",
            start.elapsed(),
            window.is_visible()
        );
        thread::sleep(Duration::from_secs(15));
        if let Err(err) = window.show() {
            eprintln!("[welkin] restore failed: {err}");
            return;
        }
        println!(
            "[welkin] {:?} restored, visible={:?}",
            start.elapsed(),
            window.is_visible()
        );
    });
    Ok(())
}
