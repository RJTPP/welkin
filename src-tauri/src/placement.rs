//! Keep window frames in AppKit points, including on mixed-scale displays.

use objc2_app_kit::{NSScreen, NSWindow};
use objc2_foundation::{MainThreadMarker, NSPoint, NSRect, NSSize, ns_string};
use std::ffi::c_void;
use tauri::WebviewWindow;

const INSET: f64 = 16.0;
const SNAP: f64 = 24.0;
const MIN_WIDTH: f64 = 240.0;

unsafe extern "C" {
    fn welkin_observe_placement(
        window: *const c_void,
        place: unsafe extern "C" fn(*const c_void, bool),
    );
    fn welkin_dragging(window: *const c_void) -> bool;
}

#[derive(Clone, Copy)]
enum Action {
    Start,
    Recover,
    DragEnded,
    Preset(u16),
}

pub fn initialize(window: &WebviewWindow) -> tauri::Result<()> {
    configure(window, Action::Start)
}

pub fn reveal(window: &WebviewWindow) -> tauri::Result<()> {
    configure(window, Action::Recover)
}

pub fn preset(window: &WebviewWindow, percent: u16) -> tauri::Result<()> {
    use tauri::Emitter;
    end_preview(window, false);
    let _ = window.emit_to("settings", "welkin:preset", ());
    configure(window, Action::Preset(percent))
}

// A preview is temporary geometry. Disable AppKit frame autosave until the
// user applies the size, cancels, or the Settings webview disappears.
thread_local! {
    static ORIGINAL: std::cell::Cell<Option<NSRect>> = const { std::cell::Cell::new(None) };
}

pub fn end_preview(window: &WebviewWindow, commit: bool) {
    if let Ok(native) = crate::frame::native(window)
        && let Some(frame) = ORIGINAL.take()
    {
        if !commit {
            native.setFrame_display(frame, true);
            refresh_if_needed(native);
        }
        let key = ns_string!("WelkinScene");
        native.setFrameAutosaveName(key);
        native.saveFrameUsingName(key);
    }
}

#[tauri::command]
pub async fn preview_size(window: WebviewWindow, percent: u16, commit: bool) -> Result<(), String> {
    use tauri::Manager;
    if window.label() != "settings" || !matches!(percent, 0 | 50 | 70 | 100) {
        return Err("Unsupported size".into());
    }
    let scene = window
        .get_webview_window("main")
        .ok_or("Scene unavailable")?;
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    window
        .run_on_main_thread(move || {
            if let Ok(native) = crate::frame::native(&scene) {
                if percent == 0 {
                    end_preview(&scene, false);
                } else if commit && ORIGINAL.get().is_none() {
                    // The menu already superseded the preview.
                } else {
                    let frame = ORIGINAL.get().unwrap_or_else(|| {
                        native.setFrameAutosaveName(ns_string!(""));
                        native.frame()
                    });
                    ORIGINAL.set(Some(frame));
                    if let Some(screen) = native.screen() {
                        native.setFrame_display(
                            fit(frame, screen.visibleFrame(), Action::Preset(percent)),
                            true,
                        );
                    }
                    if commit {
                        end_preview(&scene, true);
                    }
                }
                let _ = tx.try_send(());
            }
        })
        .map_err(|e| e.to_string())?;
    rx.recv().await.ok_or("Could not set size".into())
}

fn configure(window: &WebviewWindow, mut action: Action) -> tauri::Result<()> {
    let Some(main_thread) = MainThreadMarker::new() else {
        let handle = window.clone();
        return window.run_on_main_thread(move || {
            if let Err(error) = configure(&handle, action) {
                eprintln!("Could not place Welkin: {error}");
            }
        });
    };

    // SAFETY: Tauri owns this live NSWindow. Access stays on the main thread,
    // and the reference does not escape this call.
    let native = unsafe { &*window.ns_window()?.cast::<NSWindow>() };
    if matches!(action, Action::Start) {
        // Full-size content extends under the title bar. Constrain the entire
        // exterior so that no title bar height is added to the illustration.
        native.setMinSize(NSSize::new(MIN_WIDTH, MIN_WIDTH / 1.5));
        native.setAspectRatio(NSSize::new(3.0, 2.0));
        if !cfg!(feature = "benchmark") {
            let key = ns_string!("WelkinScene");
            if native.setFrameUsingName(key) {
                action = Action::Recover;
            }
            native.setFrameAutosaveName(key);
        }
        // SAFETY: AppKit owns the observer through the window. It only passes
        // back a live window on the main thread.
        unsafe { welkin_observe_placement(std::ptr::from_ref(native).cast(), geometry_changed) };
    }
    place(native, main_thread, action);
    Ok(())
}

unsafe extern "C" fn geometry_changed(window: *const c_void, released: bool) {
    if let Some(main_thread) = MainThreadMarker::new() {
        // SAFETY: Placement.m holds the window for the duration of this call.
        let native = unsafe { &*window.cast::<NSWindow>() };
        let action = if released {
            Action::DragEnded
        } else {
            Action::Recover
        };
        place(native, main_thread, action);
    }
}

// The Dock can change visibleFrame without a display notification. Reuse
// the existing native status check instead of adding a second polling timer.
pub fn refresh_if_needed(native: &NSWindow) {
    // SAFETY: Borrowed only while the status check holds this main-thread window.
    if !native.inLiveResize() && !unsafe { welkin_dragging(std::ptr::from_ref(native).cast()) } {
        place(native, MainThreadMarker::from(native), Action::Recover);
    }
}

fn place(native: &NSWindow, main_thread: MainThreadMarker, action: Action) {
    let screen = native
        .screen()
        .or_else(|| NSScreen::mainScreen(main_thread));
    if let Some(screen) = screen {
        let frame = native.frame();
        let fitted = fit(frame, screen.visibleFrame(), action);
        if fitted != frame {
            native.setFrame_display(fitted, true);
        }
    }
}

// Return a corner only when both edges are nearby. Dragging away requires
// no extra state and adjusting just one edge never snaps the other.
fn corner(saved: NSRect, visible: NSRect, distance: f64) -> Option<(bool, bool)> {
    let edge = |low: f64, high: f64| {
        (low.abs().min(high.abs()) <= distance).then_some(low.abs() > high.abs())
    };
    Some((
        edge(
            saved.min().x - visible.min().x,
            visible.max().x - saved.max().x,
        )?,
        edge(
            saved.min().y - visible.min().y,
            visible.max().y - saved.max().y,
        )?,
    ))
}

fn fit(saved: NSRect, visible: NSRect, action: Action) -> NSRect {
    let width = match action {
        Action::Start => 480.,
        Action::Preset(50) => 240.,
        Action::Preset(70) => 336.,
        Action::Preset(_) => 480.,
        _ => saved.size.width,
    };
    // AppKit can round a frame to whole points even on a Retina screen.
    // Keep the ratio exact and avoid reapplying the same fractional frame
    // on every status check after a resize or a change of display scale.
    let limit = (visible.size.width / 3.).min(visible.size.height / 2.);
    let units = (width / 3.)
        .round()
        .clamp(MIN_WIDTH / 3., limit.floor().max(MIN_WIDTH / 3.));
    let size = NSSize::new(units * 3., units * 2.);
    let min = visible.origin;
    let right = (visible.max().x - size.width).max(min.x);
    let top = (visible.max().y - size.height).max(min.y);
    let anchor = match action {
        Action::Start => Some((true, false)),
        Action::DragEnded => corner(saved, visible, SNAP),
        Action::Preset(_) => corner(saved, visible, INSET),
        Action::Recover => None,
    };
    let origin = if let Some((x, y)) = anchor {
        NSPoint::new(
            if x { right - INSET } else { min.x + INSET },
            if y { top - INSET } else { min.y + INSET },
        )
    } else if matches!(action, Action::Preset(_)) {
        NSPoint::new(
            saved.mid().x - size.width / 2.,
            saved.mid().y - size.height / 2.,
        )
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
        let screen = rect(0., 40., 1200., 760.);
        let initial = fit(NSRect::ZERO, screen, Action::Start);
        assert_eq!(initial, rect(704., 56., 480., 320.));
        for (percent, width, height) in [(70, 336., 224.), (50, 240., 160.), (100, 480., 320.)] {
            let resized = fit(initial, screen, Action::Preset(percent));
            assert_eq!(resized, rect(1184. - width, 56., width, height));
            assert_eq!(fit(resized, screen, Action::Recover), resized);
        }
    }

    #[test]
    fn keeps_valid_placement_on_an_external_display() {
        let window = rect(-1100., 450., 600., 400.);
        let screen = rect(-1440., 90., 1440., 900.);
        assert_eq!(fit(window, screen, Action::Recover), window);
        let resized = fit(window, screen, Action::Preset(50));
        assert_eq!(resized.mid(), window.mid());
    }

    #[test]
    fn restores_missing_or_oversized_window_with_correct_aspect() {
        let window = rect(-1100., 200., 1800., 1200.);
        let screen = rect(0., 40., 1200., 600.);
        assert_eq!(
            fit(window, screen, Action::Recover),
            rect(0., 40., 900., 600.)
        );
        let tiny = rect(2300., -800., 160., 130.);
        assert_eq!(
            fit(tiny, screen, Action::Recover),
            rect(960., 40., 240., 160.)
        );
    }

    #[test]
    fn snaps_near_all_four_corners_only_on_release() {
        let screen = rect(-1200., -40., 1200., 760.);
        for (x, target_x) in [(-1198., -1184.), (-490., -496.)] {
            for (y, target_y) in [(-40., -24.), (377., 384.)] {
                let saved = rect(x, y, 480., 320.);
                let snapped = rect(target_x, target_y, 480., 320.);
                assert_eq!(fit(saved, screen, Action::Recover), saved);
                assert_eq!(fit(saved, screen, Action::DragEnded), snapped);
            }
        }
        let detached = rect(-496., -15., 480., 320.);
        assert_eq!(fit(detached, screen, Action::DragEnded), detached);
    }

    #[test]
    fn resize_settles_on_a_whole_point_frame_at_any_scale() {
        let screen = rect(0., 0., 1000., 800.);
        for width in [400., 400.5, 401.] {
            let frame = fit(rect(0., 0., width, 267.), screen, Action::Recover);
            assert_eq!(frame.size.width * 2., frame.size.height * 3.);
            assert_eq!(frame, fit(frame, screen, Action::Recover));
        }
    }

    #[test]
    fn moving_dock_or_changing_scale_keeps_window_visible_and_stable() {
        let before = rect(0., 0., 481.5, 321.);
        let dock = rect(72., 24., 1368., 880.);
        let retina = fit(before, dock, Action::Recover);
        assert_eq!(retina, rect(72., 24., 483., 322.));
        let standard = fit(retina, dock, Action::Recover);
        assert_eq!(standard, rect(72., 24., 483., 322.));
        assert_eq!(fit(standard, dock, Action::Recover), standard);
        let restored = fit(standard, rect(0., 0., 1440., 900.), Action::Recover);
        assert_eq!(restored, standard);
    }
}
