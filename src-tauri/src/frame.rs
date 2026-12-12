//! Keep AppKit's resize handles, corner mask and window shadow.

use objc2_app_kit::{NSTitlebarSeparatorStyle, NSWindow, NSWindowButton};
use tauri::{Context, TitleBarStyle, WebviewWindow, Wry};

pub fn configure(mut context: Context<Wry>) -> Context<Wry> {
    if let Some(scene) = context
        .config_mut()
        .app
        .windows
        .iter_mut()
        .find(|w| w.label == "main")
    {
        scene.decorations = true;
        scene.title_bar_style = TitleBarStyle::Overlay;
        scene.hidden_title = true;
        scene.maximizable = false;
        scene.accept_first_mouse = true;
    }
    context
}

pub fn native(window: &WebviewWindow) -> tauri::Result<&NSWindow> {
    objc2_foundation::MainThreadMarker::new().ok_or(tauri::Error::InvalidWindowHandle)?;
    // SAFETY: Tauri owns this live main window. Callers use the borrowed
    // reference synchronously on the main thread.
    Ok(unsafe { &*window.ns_window()?.cast::<NSWindow>() })
}

pub fn decorate(window: &WebviewWindow) -> tauri::Result<()> {
    let native = native(window)?;
    native.setHasShadow(true);
    native.setTitlebarSeparatorStyle(NSTitlebarSeparatorStyle::None);
    for button in [
        NSWindowButton::CloseButton,
        NSWindowButton::MiniaturizeButton,
        NSWindowButton::ZoomButton,
    ] {
        if let Some(control) = native.standardWindowButton(button) {
            control.setHidden(true);
        }
    }
    Ok(())
}
