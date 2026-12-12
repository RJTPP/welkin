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

The renderer samples wall time rather than accumulating elapsed frames.
It stops scheduling draws when the document is hidden, and rechecks
the time on return. Ambient motion runs at up to 15 FPS or about 4 FPS
on battery. Reduce Motion freezes decorative movement and keeps live
lighting updates at minute boundaries. The default schedule and manual
overrides use local wall time. With coordinates, solar altitude remains
defined through polar seasons even when there is no sunrise or sunset.

See [the desktop and rendering decision](decisions/001-desktop-rendering.md)
and [lighting the river scene](decisions/002-scene-lighting.md) for the
trade-offs and validation needed.

## Desktop benchmark

On macOS, close other Welkin instances and run the opt-in release build.

```sh
VITE_BENCHMARK=1 pnpm tauri build --no-bundle --features benchmark
src-tauri/target/release/welkin
```

Keep the window visible. The benchmark requests nine seconds of animation
and nine of stillness, hides at 18 seconds and restores at 33 seconds.
Quit after the final report at about 42 seconds. Visibility events split
the samples. Check for unexpected occlusion and note whether Reduce Motion
was enabled. Keep the same display scale when comparing runs.

Reports count draw submissions, elapsed time, CPU submission duration and
base texture bytes. These exclude GPU execution time and framebuffer storage.
Use Activity Monitor to inspect the app and WebKit processes separately.
Rebuild without the environment flag and feature for regular use.
