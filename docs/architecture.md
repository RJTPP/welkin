# Architecture

Welkin is in planning. No runtime, framework or build system is installed
by this repository.

## Planned components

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

Keep time controllable for tests so a full day can be inspected in minutes.
Plan for the window to resume at the correct local time after sleep.
Measure resource use while visible and hidden on the target device.

See [the desktop and rendering decision](decisions/001-desktop-rendering.md)
for the trade-offs and validation needed.
