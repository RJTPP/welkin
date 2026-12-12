//! Use AppKit points throughout, including on mixed-scale displays.

use objc2_app_kit::{NSScreen, NSWindow};
use objc2_foundation::{MainThreadMarker, NSPoint, NSRect, NSSize, ns_string};
use tauri::WebviewWindow;

pub fn initialize(window: &WebviewWindow) -> tauri::Result<()> {
    configure(window, true)
}

pub fn reveal(window: &WebviewWindow) -> tauri::Result<()> {
    configure(window, false)
}

fn configure(window: &WebviewWindow, first: bool) -> tauri::Result<()> {
    let Some(main_thread) = MainThreadMarker::new() else {
        let handle = window.clone();
        return window.run_on_main_thread(move || {
            if let Err(error) = configure(&handle, first) {
                eprintln!("Could not place Welkin: {error}");
            }
        });
    };

    // SAFETY: Tauri owns this live NSWindow. Access stays on the main thread,
    // and the reference does not escape this call.
    let native = unsafe { &*window.ns_window()?.cast::<NSWindow>() };
    let mut use_default = first;
    if first {
        native.setContentAspectRatio(NSSize::new(3.0, 2.0));
        if !cfg!(feature = "benchmark") {
            let key = ns_string!("WelkinScene");
            use_default = !native.setFrameUsingName(key);
            native.setFrameAutosaveName(key);
        }
    }
    let screen = native
        .screen()
        .or_else(|| NSScreen::mainScreen(main_thread));
    if let Some(screen) = screen {
        let fitted = fit(native.frame(), screen.visibleFrame(), use_default);
        native.setFrame_display(fitted, true);
    }
    Ok(())
}

fn fit(saved: NSRect, visible: NSRect, use_default: bool) -> NSRect {
    let width = saved
        .size
        .width
        .max(240.0)
        .min(visible.size.width)
        .min(visible.size.height * 1.5);
    let size = NSSize::new(width, width / 1.5);
    let min = visible.origin;
    let right = (min.x + visible.size.width - size.width).max(min.x);
    let top = (min.y + visible.size.height - size.height).max(min.y);
    let origin = if use_default {
        NSPoint::new(right - 16.0, min.y + 16.0)
    } else {
        saved.origin
    };
    NSRect::new(
        NSPoint::new(origin.x.clamp(min.x, right), origin.y.clamp(min.y, top)),
        size,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rect(x: f64, y: f64, w: f64, h: f64) -> NSRect {
        NSRect::new(NSPoint::new(x, y), NSSize::new(w, h))
    }

    #[test]
    fn starts_in_the_corner_of_the_work_area() {
        let window = rect(0., 0., 480., 320.);
        let screen = rect(0., 40., 1200., 760.);
        assert_eq!(fit(window, screen, true), rect(704., 56., 480., 320.));
    }

    #[test]
    fn keeps_valid_placement_on_an_external_display() {
        let window = rect(-1100., 450., 600., 400.);
        let screen = rect(-1440., 90., 1440., 900.);
        assert_eq!(fit(window, screen, false), window);
    }

    #[test]
    fn restores_missing_or_oversized_window_with_correct_aspect() {
        let window = rect(-1100., 200., 1800., 1200.);
        let screen = rect(0., 40., 1200., 600.);
        assert_eq!(fit(window, screen, false), rect(0., 40., 900., 600.));
        let tiny = rect(2300., -800., 160., 130.);
        assert_eq!(fit(tiny, screen, false), rect(960., 40., 240., 160.));
    }
}
