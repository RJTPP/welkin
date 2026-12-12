# Changelog

## Unreleased

- See the installed version and manual downloads in Settings → About.
  Private builds do not check for updates.

- Use ⌘1, ⌘2 and ⌘3 for window sizes, ⌘K for the clock and ⌘T for Keep on top.
  Assign optional global controls in Settings → Shortcuts.

- Add optional first-run setup, a daylight summary and live previews for
  clock, opacity, animation and size. Apply keeps Settings open.

- Separate waiting for location permission from finding a fix. Cancel the
  lookup without leaving Settings, or type coordinates to take over.

## 0.1.0-beta.1 · Private beta preview

Welkin follows the day in a small illustrated window on your Mac.
Try it offline with the default daylight hours, or set a location for
local sunrise, sunset and moonlight.

### Installation and limitations

- Apple silicon only. The deployment target is macOS 13.3. Local testing
  has covered macOS 27.2.1. Earlier versions remain unverified.
- When the prerelease is available, download `Welkin_0.1.0-beta.1_aarch64.dmg`
  and `SHA256SUMS` together. [Verify the image](docs/releasing.md#verify-a-download)
  before installing. There is no automatic updater.
- The app is ad hoc signed without Developer ID or Apple notarization.
  macOS may prevent launch. Keep security settings enabled and use the
  [source build](README.md#build-from-source) if necessary.
- Testing is still needed for downloaded installs, sleep and wake, a
  full day on battery and power, external displays, location permissions
  and launch at login. Report the macOS version and steps to reproduce
  problems. Omit coordinates, private settings and desktop captures.
- Welkin’s code and artwork use the [MIT license](LICENSE). The app
  includes [third-party credits](docs/releasing.md#credits).

### What’s included

- Added a movable macOS sky window with a river scene, daylight transitions,
  lunar phases, a menu bar icon and a configurable clock.
- Added optional one-time device location, manual coordinates, time zone
  selection and custom daylight hours.
- Added a browser preview for testing dates, times and visual transitions.
- Gave sunrise and sunset distinct light, tied the desk shadow and river
  reflection to the sun, and separated the lamp and city lights from daylight.
- Added slow cloud drift, ripples in reflected light and staggered window
  lights at twilight. Clouds, glints and stars pause with Reduce Motion or
  after five minutes of inactivity on Mac.
- Added separate controls for motion and time of day in the browser preview.
- Added rounded Mac window corners, three size presets, corner snapping
  and placement recovery when the work area changes.
- Added optional hover fading and click-through. Use **Restore interaction**
  in the menu bar to make the scene interactive again.
- Added a way to clear saved coordinates. Settings and window controls
  follow the system appearance.
- Reuse lighting values between motion frames. Refresh the scene when
  macOS reports a visibility change, wake, clock adjustment or time zone
  change, including when motion is paused.
- Added a [local Mac packaging guide](docs/releasing.md) and a script to
  build a beta app, disk image and SHA-256 checksum from a clean snapshot.
