# Architecture

The current Tauri shell hosts a Svelte canvas. Two bundled paintings and a
material map feed a single full-screen WebGL 2 pass. Visibility and
motion preferences control the drawing schedule. Context restoration
recreates GPU resources. The sunset painting is the fallback without WebGL.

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

On Mac the scene requests battery, idle and full window occlusion flags
every 15 seconds while active. macOS provides an aggregate inactivity
duration. After five minutes the scene counts as idle. While idle or
fully covered, it checks for a return every three seconds. Reported
occlusion stops drawing. No input events are collected. A failed query
defaults to active on external power until the next sample.

See the decisions on [desktop rendering](decisions/001-desktop-rendering.md),
[lighting](decisions/002-scene-lighting.md) and
[ambient motion](decisions/003-ambient-motion.md).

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
