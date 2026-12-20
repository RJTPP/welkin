# Changelog

## 1.1.0 · Unreleased

- A cool, textured moon changes shape with the lunar phase. Its glow
  follows the bright side, and soft reflections move across the river
  when the moon is over the water.
- The renderer skips lighting hidden surfaces and uses 3 MiB less
  texture storage at the same artwork resolution.
- Settings and manual updates work as before. The moon can be below
  the horizon at night.

## 1.0.0

- The first stable version brings together offline daylight and moon phases,
  seasonal scenes, optional holiday decorations and desktop controls for Mac.
- About shows the installed version and build. Updates remain manual.
  See [installation](README.md#install-on-mac) and
  [upgrade and rollback](docs/releasing.md#upgrade-roll-back-or-remove).
- Welkin’s new icon shows the setting sun between two ridges above a lake.

## 0.1.0-beta.3 · Private beta preview

- Choose a fixed season, Automatic or Original in Appearance. New profiles
  follow the local calendar. Beta 2 profiles retain the original view.
- Seasonal particles follow the active painting. Passing details
  add birds, cup steam, bridge lights and shooting stars after 8–20
  minutes of quiet. Reduce Motion suppresses both effects.
- Passing details, Christmas and Lunar New Year start enabled on new
  installations and Beta 2 upgrades. Each can be turned off in Appearance.

## 0.1.0-beta.2 · Private beta preview

### Daylight and Settings

- Skip setup, enter your daylight hours or choose **Use approximate location**.
  Welkin asks for location only when you request it. Cancel a pending
  lookup or enter coordinates manually. A stalled lookup times out after
  30 seconds. The signed app now includes the Location entitlement
  required by Hardened Runtime. New lookups request reduced accuracy and
  round coordinates to one decimal place before displaying or saving them.
- See sunrise, sunset and the active time zone in General. Preview the
  clock, opacity, motion and size directly on the scene.
- **Apply** or **⌘S** keeps Settings open. **Save & Close** also closes the
  window. Cancel discards edits since the last successful Apply.

### Window controls and upgrades

- Show or hide Welkin with one menu command. Choose a size or clock mode
  from a checked submenu. **Restore Interaction** is available in the
  menu while click-through is on.
- Use **⌘1**, **⌘2** and **⌘3** for window sizes, **⌘K** for the clock
  and **⌘T** for Keep on top. Optionally assign global shortcuts for
  Show or hide and Restore interaction. Both start off.
- Find the installed version and manual releases in About. Private
  packages have no in-app delivery. Keep the previous app and a private
  settings backup before [replacing it manually](docs/releasing.md#upgrade-roll-back-or-remove).
- Existing Beta 1 preferences remain compatible. Settings files with
  unrecognized version markers are left untouched.

### Testing limits

Apple silicon only, targeting macOS 13.3. The app has an ad hoc signature
and the disk image is unsigned. Neither is notarized. macOS may block a
downloaded copy. See [first-launch instructions](README.md#open-welkin-for-the-first-time)
for the app-specific exception and warnings that mean you should stop.

Before wider distribution, verify the oldest supported system, real
location consent, login startup, global keys across apps, sleep and wake,
external displays and a workday on battery and power.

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
