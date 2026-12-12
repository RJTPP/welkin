# Welkin

*A window, for a room that has none.*

Welkin is a small desktop window overlooking an illustrated city. The sky
follows the local day. As the sun drops, warm light falls across the desk,
the skyline fades into blue, and windows across the city begin to glow.

The idea is simple. Even when you're hours into a task in a room with no
view, a glance at the corner of your screen should tell you how the light
outside has changed.

| Dawn · 06:08 | Noon · 12:00 | Evening · 17:45 | Night · 23:59 |
| --- | --- | --- | --- |
| ![A pale sunrise behind the hills](docs/images/window-dawn.png) | ![Blue sky and light on the open notebook](docs/images/window-noon.png) | ![Pink sunset over the bridge](docs/images/window-evening.png) | ![Moonlight and a pool of lamplight on the desk](docs/images/window-night.png) |

These [browser captures](docs/artwork.md) show the illustration at the
smallest window size, 240 × 160 points.

**In development.** Welkin targets Apple silicon Macs running macOS 13.3
or later. Local testing has been on macOS 27.2.1. Earlier versions,
Intel Macs, Windows and Linux are unverified. There is no public download.

## Using the window

Hover over the scene or focus its controls to see the clock and Settings.
The clock can also stay visible or hidden. Closing the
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
Location Services. If you decline access, the manual controls still work.

The clock and the default 06:00–18:00 schedule follow your Mac's time
zone unless you choose a fixed one. With saved coordinates, the sun
follows that location even if the clock changes zones. To override
either schedule, set both sunrise and sunset in the clock's time zone.
Daylight can extend through midnight.
The moon phase follows the date. Without coordinates, its path is approximate.

Clouds drift slowly, sunlight shimmers on the river and groups of windows
light up as evening falls. If WebGL 2 is unavailable, the window shows a
still sunset and the clock keeps updating.

The Mac app saves your choices under
`~/Library/Application Support/app.welkin.desktop/`. The files can contain
your location. Keep them private. See the [installation guide](docs/releasing.md)
for startup, backups and removal.

## Run the prototype

The local build used Node.js 26 and pnpm 11.2.2. The desktop app also
needs Rust 1.94+ and Xcode with first-launch setup completed. The first
build downloads dependencies.

```sh
pnpm install --frozen-lockfile
pnpm tauri dev
```

For a standalone app and disk image, use the
[local packaging guide](docs/releasing.md). It requires a clean Git checkout, Python 3.11+
and an Apple silicon Mac. The package is for testing on your Mac only.

```sh
python3 scripts/package_macos.py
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

The proposed code license is MIT. Both the code license and separate
artwork terms are pending.
