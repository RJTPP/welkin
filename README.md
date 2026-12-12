# Welkin

*A window, for a room that has none.*

Welkin is a small desktop window overlooking an illustrated city. The sky
follows the local day. As the sun drops, warm light falls across the desk,
the skyline fades into blue, and windows across the city begin to glow.

The idea is simple. Even when you're hours into a task in a room with no
view, a glance at the corner of your screen should tell you how the light
outside has changed.

## First release

- Follow the sun and moon, including local sunrise, sunset, and lunar phase.
- Let the light change continuously throughout the day.
- Show the time on hover by default, with options to keep it visible or hidden.
- Work offline with manual setup and optional location access.
- Keep the window light enough to leave open throughout the day.

Welkin will start on macOS. Weather effects are outside the first release.

## Project status

The current prototype runs a synthetic skyline in a macOS window or
browser. It exercises lighting, motion and resource use. The illustrated
scene, real solar timing and location settings are still in development.

## Run the prototype

Use Node.js, pnpm 11 and, for the desktop app, Rust 1.94+ and Xcode
with first-launch setup completed. The first build downloads dependencies.

```sh
pnpm install --frozen-lockfile
pnpm tauri dev
```

For the browser preview, run `pnpm dev` on its own and open
[localhost:1420](http://localhost:1420). Scrub the time, select a date
or choose **Use clock** to follow the computer's time. The preview uses
a simulated seasonal cycle. Its controls are excluded from release builds.

## Project guide

- [Vision](docs/vision.md) and [design principles](docs/design-principles.md)
- [Architecture](docs/architecture.md) and [decision records](docs/decisions/README.md)
- [Roadmap](docs/roadmap.md) and [changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md) and [agent instructions](AGENTS.md)

The planned code license is MIT. Artwork licensing will be addressed
separately before public release.
