# Welkin

*A window, for a room that has none.*

Welkin is a small desktop window overlooking an illustrated city. The sky
follows the local day. As the sun drops, warm light falls across the desk,
the skyline fades into blue, and windows across the city begin to glow.

The idea is simple. Even when you're hours into a task in a room with no
view, a glance at the corner of your screen should tell you how the light
outside has changed.

## Using the window

Welkin targets Apple Silicon Macs with macOS 13.3 or later. Hover over the
scene or focus its controls to see the clock and Settings. Closing the
scene hides it. Use the sunrise icon in the menu bar to show it again,
open Settings or quit. If the menu cannot load, click-through stays off.
Use the Dock icon to bring back the window.

Drag the scene to move it. Release near a corner to snap into place.
Drag away to detach. Resize from an edge or choose **100%**, **70%** or
**50%** from the menu bar. Welkin remembers the position and size.

Hiding or fully covering the scene pauses drawing. On battery, visible
motion runs at a lower frame rate. Reduce Motion and five minutes of
inactivity pause the animation while daylight continues to update each
minute. After sleep, the sky picks up at the current time.

The window stays on top by default. Two optional settings help when it
covers your work.

- **Fade on hover** dims the scene under the pointer. Move to a control
  or start dragging to restore full opacity.
- **Click-through** sends clicks to the app behind Welkin and pauses
  hover controls and fading. Choose **Restore interaction** in the menu
  bar to bring the scene back, even after hiding it or restarting Welkin.
  Settings stays interactive.

## Local daylight

Without setup, Welkin follows 06:00–18:00 daylight in your local time zone.
In Settings, choose **Use my location** for a one-time fix or enter coordinates
manually for local sun and moon positions. Coordinates are rounded to two
decimals and stored on this Mac when you save. Refresh them after travel. Choose
**Clear coordinates** and save to remove them.
The sky calculation works offline. The optional device fix depends on macOS
Location Services.

You can set both sunrise and sunset to override solar timing, including
daylight through midnight. The clock follows your chosen time zone.
The moon phase follows the date. Without coordinates, its path is approximate.

Clouds drift slowly, sunlight shimmers on the river and groups of windows
light up as evening falls. Turn on **Reduce Motion** in macOS to stop the
decorative movement. The clock and daylight still update each minute.

## Run the prototype

Use Node.js, pnpm 11 and, for the desktop app, Rust 1.94+ and Xcode
with first-launch setup completed. The first build downloads dependencies.

```sh
pnpm install --frozen-lockfile
pnpm tauri dev
```

For a standalone local build on macOS, run these commands. The ad hoc
signature is for local testing only. Use the bundled app for location
access and login startup. Keep the app at a stable path before enabling
login startup.

```sh
APPLE_SIGNING_IDENTITY=- pnpm tauri build --bundles app
open src-tauri/target/release/bundle/macos/Welkin.app
```

For the browser preview, run `pnpm dev` on its own and open
[localhost:1420](http://localhost:1420). Scrub the time, select a date
or choose **Use clock** to follow the computer's time. The slider uses
the device time zone. The scene and clock use the selected preferences.
Use **Motion** to set the cloud and water position independently. Choose
**Play** to animate it or **Freeze** to pause in place. Play is unavailable
with Reduce Motion enabled. Browser settings stay in the browser.
Desktop builds omit these preview controls.

## Project guide

- [Vision](docs/vision.md) and [design principles](docs/design-principles.md)
- [Architecture](docs/architecture.md) and [decision records](docs/decisions/README.md)
- [Artwork](docs/artwork.md) and [roadmap](docs/roadmap.md)
- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md) and [agent instructions](AGENTS.md)

The planned code license is MIT. Artwork licensing will be addressed
separately before public release.
