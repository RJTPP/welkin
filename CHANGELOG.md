# Changelog

## Unreleased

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
  build a test app, disk image and SHA-256 checksums from a clean snapshot.
