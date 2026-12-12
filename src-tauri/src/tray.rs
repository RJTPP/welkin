use tauri::{App, Manager, image::Image, menu::MenuBuilder, tray::TrayIconBuilder};

pub fn install(app: &App) -> tauri::Result<()> {
    let menu = MenuBuilder::new(app)
        .text("show", "Show Welkin")
        .text("hide", "Hide Welkin")
        .separator()
        .text("settings", "Settings…")
        .separator()
        .text("quit", "Quit Welkin")
        .build()?;

    TrayIconBuilder::new()
        .icon_templated(sunrise())
        .tooltip("Welkin")
        .menu(&menu)
        .on_menu_event(|app, event| {
            let result = match event.id().as_ref() {
                "show" => crate::reveal(app),
                "hide" => app.get_webview_window("main").map_or(Ok(()), |w| w.hide()),
                "settings" => crate::show_settings(app),
                "quit" => return app.exit(0),
                _ => return,
            };
            if let Err(error) = result {
                eprintln!("Menu action failed: {error}");
            }
        })
        .build(app)?;
    Ok(())
}

// A monochrome sun with five rays above two lines of water. The system
// applies the light or dark menu bar color to this alpha mask.
fn sunrise() -> Image<'static> {
    let mut pixels = Vec::with_capacity(36 * 36 * 4);
    for y in -20i32..16 {
        for x in -18i32..18 {
            let x = x.abs();
            let sun = y < 0 && x * x + y * y <= 9 * 9;
            let rays = (x <= 1 && (-17..=-13).contains(&y))
                || ((x + y).abs() <= 2 && (18..=23).contains(&(x - y)))
                || ((13..=16).contains(&x) && (-3..=-1).contains(&y));
            let water = ((2..=4).contains(&y) && x <= 16) || ((8..=10).contains(&y) && x <= 10);
            let alpha = if sun || rays || water { 255 } else { 0 };
            pixels.extend_from_slice(&[0, 0, 0, alpha]);
        }
    }
    Image::new_owned(pixels, 36, 36)
}
