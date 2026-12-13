# Testing Welkin

Run the [local checks](../CONTRIBUTING.md#local-checks) first.
Use synthetic dates and locations. For release builds, also run the
[installed app checks](releasing.md#install-and-try-the-window).

## Check the river lighting

Run `pnpm dev` and open the [lighting checks](http://localhost:1420/scripts/check-lighting.html)
in a WebGL 2 browser. This development page renders six fixed UTC times with
the same cloud phase. It checks geometry, the noon river, window lights
and exposure. It also checks that motion stays inside the intended regions,
repeats at 600 seconds and leaves the city lights on their own schedule.
Compare the light on the cup and the water at 06:15 and
17:45. The shadow should fall away from the sun in each view. Inspect
the smallest size and test Reduce Motion in the app as well.

In the browser preview, set the date to June 29, 2026 and try noon and
17:45. Move **Motion** between 0 and 105 seconds. Clouds and reflected
light should move while the room, bridge and rooftops hold still. Choose
**Play**, scrub the local time through twilight, then **Freeze**. Check
that the same time and motion position reproduce the same scene.

## Check window behavior on Mac

Test the three menu sizes, a free resize, snap and detach, then relaunch.
Inspect all four corners over light and dark backgrounds. Check keyboard
focus and all three clock modes. Enable hover fading and move from the
artwork to Settings. With click-through enabled, check the window behind
the scene receives clicks. Hide Welkin and choose **Restore Interaction**
from its menu bar. Confirm the scene reappears and can be dragged again.

Check the Show/Hide label after closing the scene and using a global
shortcut. Verify that a custom size clears all preset checks. Re-select
the active clock mode, cycle with ⌘K and toggle Keep on Top with ⌘T.
Repeat with Settings open and check that Cancel restores the saved
checkmarks while Apply keeps the edits. Restore Interaction should be
disabled in the menu once the window accepts clicks.

Use a separate test profile for location and launch-at-login checks.
Keep real coordinates, account details and desktop contents out of captures.

## Check pauses and recovery

In a normal Mac build, cover part of the scene and then all of it. Check
that a partially visible scene keeps moving and a fully covered one
stops drawing. Reveal it and compare the time with the selected zone.
Repeat with Reduce Motion and after sleep, including a minute boundary.
Test repeated hiding, resizing and showing at the smallest and default
sizes. The [desktop benchmark](performance.md#desktop-benchmark)
measures submission work and deliberately ignores inactivity. Use the
normal build to check the five-minute idle transition.
