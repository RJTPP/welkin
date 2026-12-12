#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(feature = "benchmark")]
mod benchmark;

fn main() {
    let builder = tauri::Builder::default();

    #[cfg(feature = "benchmark")]
    let builder = builder
        .invoke_handler(tauri::generate_handler![benchmark::report_benchmark])
        .setup(benchmark::start);

    builder
        .run(tauri::generate_context!())
        .expect("failed to run Welkin");
}
