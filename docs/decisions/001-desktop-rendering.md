# 001 · Desktop and rendering stack

Accepted on 2026-12-12. The Mac app and desktop benchmark are implemented.
Energy use and GPU execution time still need device measurements.

Welkin needs a lightweight desktop window that can blend illustrated
layers throughout the day. The scene should also be easy to inspect at
specific times without changing the system clock.

Use Tauri 2 with Svelte and TypeScript. Keep a small WebGL 2 renderer
independent of the desktop shell so the same scene can run in a browser.
Start on macOS and keep platform integration in Rust.

CSS compositing would simplify the first layers. WebGL gives us direct
control over how sunlight and lamp masks interact. Native Rust with wgpu
would give us more control over GPU resources but require additional
work on desktop integration and visual preview tooling.

This choice adds a second toolchain and depends on the system WebView.
Measure the complete desktop app with representative textures, including
visible and hidden states, before producing the full set of assets.
