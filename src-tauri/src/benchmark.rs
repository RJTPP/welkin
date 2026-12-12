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
        if let Err(err) = window.minimize() {
            eprintln!("[welkin] minimize failed: {err}");
            return;
        }
        println!("[welkin] {:?} minimized", start.elapsed());
        thread::sleep(Duration::from_secs(15));
        if let Err(err) = window.unminimize() {
            eprintln!("[welkin] restore failed: {err}");
            return;
        }
        println!("[welkin] {:?} restored", start.elapsed());
    });
    Ok(())
}
