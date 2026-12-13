# Architecture

The current Tauri shell hosts a Svelte canvas. Two base paintings and a
material map feed a full-screen WebGL 2 pass. Visibility and
motion preferences control the drawing schedule. Context restoration
recreates GPU resources. The sunset painting is the fallback without WebGL.

The [Mac package](releasing.md) builds from a clean Git archive.
[Decision 006](decisions/006-local-packaging.md) covers isolation from
development builds. [Decision 007](decisions/007-private-beta.md) covers
the ad hoc beta, bundled credits and manual distribution.
[Decision 011](decisions/011-stable-mac-packages.md) covers stable builds.

## Components

- **Tauri 2 and Rust** manage the window, preferences and optional device
  location. Users can enter coordinates and a time zone offline and override
  sunrise and sunset without granting location access.
- **TypeScript and SunCalc** turn time and location into daylight and lunar
  information. The scene uses an artistic arc within the window while
  preserving real daylight timing and moon phase.
- **WebGL 2 and GLSL** combine illustrated layers, lighting masks and a
  continuous sky. The renderer accepts scene state independently of Tauri.
- **Svelte 5** provides the clock and settings. Vite and pnpm support
  frontend development and a browser preview.

The renderer samples wall time for astronomy, shadows, the lamp and
city lights. The default schedule and manual overrides use local wall
time. With coordinates, solar altitude remains defined through polar
seasons even when there is no sunrise or sunset.

Clouds, glints and stars share a ten-minute cycle. The drawing timer
waits 67 ms between animated frames or 250 ms on battery. Reduce Motion
and idle pause this cycle and keep live lighting on minute boundaries.
A fixed preview with motion paused needs no drawing timer. A hidden
document or lost context stops drawing and polling. On return, the
renderer samples the current time and skips missed frames.

Each compositor owns its WebGL state. Motion frames within a second
share a read-only sky sample. Only motion and event uniforms change on
those frames. Settings, clock changes and new instants replace the sky
sample. A new context starts with empty caches. The viewport follows
the drawing buffer size, including after a change of display scale.

On Mac the scene requests battery, idle and full window occlusion flags
every 15 seconds while active. macOS provides an aggregate inactivity
duration. After five minutes the scene counts as idle. While idle or
fully covered, it checks for a return every three seconds. Reported
occlusion stops drawing. No input events are collected. A failed query
keeps the previous flags. Before the first successful sample the default
is active on external power. A WebKit reveal clears stale occlusion.

The Mac window also sends [lifecycle hints](decisions/005-lifecycle.md).
An occlusion change requests a fresh snapshot. Waking or adjusting the
system clock or zone also invalidates the sky and refreshes the clock.
These hints can arrive before or after the browser visibility event.
The hidden document stays suspended until WebKit reports it visible.

See the decisions on [desktop rendering](decisions/001-desktop-rendering.md),
[lighting](decisions/002-scene-lighting.md) and
[ambient motion](decisions/003-ambient-motion.md).

## Seasonal paintings

[Season selection](decisions/009-seasonal-paintings.md) follows the local
calendar or a fixed override. The desktop benchmark reports base texture
storage. Add 6 MiB when a separate seasonal painting is active.

## Mac window

The [native frame](decisions/004-mac-window.md) provides the scene's
corners, shadow and resize handles. The main webview occupies the full
3:2 frame. Its minimum is 240 × 160 points. The three menu presets are
480 × 320, 336 × 224 and 240 × 160. Within 24 points of both adjacent
edges on drag release, the window settles 16 points inside the visible
work area. AppKit restores saved frames. Display and resize notifications
trigger a new fit. The existing native status check also catches changes
to available space, such as moving the Dock. When WebGL is unavailable,
the visible clock tick handles that check once a minute.

The menu manages recovery independently of the scene. Native code applies
mouse pass-through only after menu setup succeeds and keeps that choice in
a separate local store. The scene can change its own opacity. It cannot
turn on click-through. Settings reads the actual mode on open and after
menu recovery. Old preference files default to full opacity. Menu recovery
restores input before saving the change, so a write failure leaves the
scene usable for the current session. Settings flags any pending write
and retries on the next save. Focus and pointer entry refresh the mode
if the scene missed a recovery notification.

The daylight summary follows the selected calendar zone and refreshes on
wake, clock changes and minute boundaries while visible. Near polar
transitions it refines the daily high and low points so a pair of crossings
in one minute can still appear in Settings.

## Desktop benchmark

On macOS, close other Welkin instances and run the opt-in release build.

```sh
VITE_BENCHMARK=1 pnpm tauri build --no-bundle --features benchmark
src-tauri/target/release/welkin
```

Keep the window visible. The benchmark ignores the idle flag and still
honors Reduce Motion, battery and occlusion. It requests nine seconds of animation
and nine of stillness, hides at 18 seconds and restores at 33 seconds.
Quit after the final report at about 42 seconds. Visibility events split
the samples. Check for unexpected occlusion and note whether Reduce Motion
was enabled. Keep the same display scale when comparing runs.

Reports count draw submissions, elapsed time, CPU submission duration and
base texture bytes. These exclude GPU execution time and framebuffer storage.
Use Activity Monitor to inspect the app and WebKit processes separately.
Rebuild without the environment flag and feature for regular use.

Compare several trials under the same conditions. Use the actual
`hidden` and `visible` events for the boundaries. The native and web
clocks start at different times, so `end-static` can fall inside the
hidden interval. Add the elapsed times and draw counts of any pieces
of that interval. Discard interrupted trials with additional visibility
changes. A still interval may include the minute update.

Save each trial's complete standard output separately. Run three or more
trials per build under the same power, display and visibility conditions.

```sh
python3 scripts/summarize_benchmark.py trial-1.log trial-2.log trial-3.log
```

The summary shows medians and ranges. It rejects incomplete visibility
sequences and flags draws reported during the hidden interval. Keep a
locked or sleeping display separate from a visible trial. A zero draw
count throughout an obscured session cannot establish the visible rate.
For a workday check use the ordinary app with the benchmark disabled.
Record host and WebKit memory separately after startup settles, after
repeatedly using Settings and after wake. Track display, idle and power
transitions with their timestamps. Compare the same scene size and motion
preference. Keep synthetic timer and visibility tests separate from device
observations.

### Keyboard commands

The focused webview sends named commands to the same dispatcher as the
menu. Clock and Keep on Top modify an open Settings draft. The editor
sends only the clock mode and window priority to update the checkmarks.
Closing Settings restores the saved checks. With Settings closed, the
native dispatcher updates just the selected field. Size checks follow
the AppKit frame in points, including during a preview. Window events
refresh the menu without a polling timer. Quit goes
through the Settings close decision when the editor is open.

Only Rust calls the Tauri global shortcut plugin. It registers up to two
explicit Control + Command combinations for Show or hide and Restore
interaction. Both start empty. The native event handler ignores repeated
presses until release. Settings stores applied bindings in shortcuts.json.
A conflict on launch leaves the menu usable and is shown in Shortcuts.

### Version and updates

About reads the Cargo version from Tauri's runtime package information.
The packaging script separately maps the Mac plist to a numeric release
and build. The ordinary build omits the updater. A separate, local-only
[rehearsal](decisions/008-updates.md) exercises signed updates on demand.

The preferences format remains compatible with Beta 1. Readers supply
defaults for missing fields. Version or schemaVersion markers at the top
level or inside preferences indicate an unsupported format. Leave those
preferences alone, including when toggling the clock from the menu.

### Particles and passing details

[Decorative motion](decisions/010-decorative-motion.md) adds an optional
instanced particle pass. One season runs at a time, with up to 112
small quads and no extra drawing timer. Birds fly above the horizon,
lights cross the bridge at twilight and shooting stars need darkness.
Steam is possible at any hour with a higher weight in the morning.

The window supplies elapsed active seconds to an optional event scheduler.
It samples 8–20 minutes of quiet before the first event and after each
one. Quiet time survives short pauses. Interrupted events are discarded.
The ten-minute cloud phase wraps independently. With motion disabled,
the clock and astronomical lighting still update. See the
[ambient motion decision](decisions/003-ambient-motion.md).

## Holiday decorations

[Holiday dates](../src/scene/holidays.ts) follow the same local calendar
as the season. Both holidays and passing details default to enabled
when missing from a profile. Saved switches take precedence.
Christmas runs December 20–26.
Lunar New Year runs from three days before through three days after
the first day of the first lunar month. The table contains individual
dates for 2026–2036 checked against the
[Hong Kong Observatory calendars](https://www.hko.gov.hk/en/gts/time/conversion.htm)
on December 13, 2026. Other years omit this decoration. The app bundles
only the date values. Extend the table and its boundary tests together.

The compositor rasterizes [room details](artwork.md#holiday-decorations)
once when activated and draws small premultiplied textures after steam.
The tree uses 117 KiB and the lantern and envelope together use 275 KiB.
An unavailable layer is skipped. No additional timer or request is needed.
