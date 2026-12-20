# Using Welkin

[Install on Mac](installation.md) · [Window controls](#on-your-desktop) ·
[Shortcuts](#settings-and-shortcuts) · [Seasons](#seasons-and-small-details) ·
[Location](#location-and-privacy)

## A day at the window

| Dawn · 06:08 | Noon · 12:00 |
| :---: | :---: |
| ![First light above the hills](images/window-dawn.png) | ![Blue sky and sunlight on the notebook](images/window-noon.png) |
| **Evening · 17:45** | **Night · 23:59** |
| ![Pink clouds over the bridge](images/window-evening.png) | ![Moonlight above the city and lamplight on the desk](images/window-night.png) |

These [browser captures](artwork.md) show the smallest window size,
240 × 160 points. In the app, the scene changes in real time.

**Start anywhere.** Without setup, the sun rises at 06:00 and sets at
18:00. The moon's phase follows the date. Its path is approximate until
you add coordinates.

**Look for the moon.** It can rise during the day or spend part of the
night below the horizon. Around a new moon, there’s little or no light
to see. On a crescent night, look for a soft glow along the bright edge.
When the moon passes over the river, its reflection follows it across
the water.

**Follow your local sky.** In Settings, enter coordinates or choose
**Use approximate location** once. The sun and moon follow that place until you
update it, even if you travel. The clock follows your Mac unless you
choose a fixed time zone.

**Set your own hours.** Enter both sunrise and sunset to override the
solar schedule. These times and the default hours use the clock's time
zone. Daylight can extend through midnight.

## On your desktop

- **Make it fit.** Drag the scene near a corner to snap it into place.
  Drag away to detach. Resize from an edge or pick **100%**, **70%** or
  **50%** from the menu bar. Welkin remembers the size and position.
- **Check the time.** Hover or focus the controls to see the clock and
  Settings. The clock can also stay visible or hidden.
- **Work through the window.** Welkin stays on top by default. **Fade on
  hover** dims the view under the pointer. **Click-through** sends clicks
  to the app behind it and pauses fading and hover controls.
- **Bring it back.** Closing the window hides it. Use the sunrise icon in
  the menu bar to show it, open Settings or quit. Choose **Restore
  Interaction** to turn off click-through, even after a restart.
  If the menu fails to load, click-through stays off and the Dock icon
  brings the window back.

Welkin stops drawing when hidden or fully covered and slows down on
battery. With **Reduce Motion** or after five idle minutes, decorative
motion pauses while the sky and clock still update each minute. After
sleep, the scene catches up to the current time. Without WebGL 2, the
clock continues over a still sunset.

## Settings and shortcuts

Keep the default hours, enter a location manually or choose a one-time
lookup at first launch. **General** shows the daylight schedule for your
clock zone. In **Appearance** and **Window**, preview the clock, opacity,
motion and window size. **Apply** (⌘S) keeps Settings open. **Save & Close**
also closes the window. **Cancel** discards only changes since the last
successful save. Reduce Motion always takes priority.

Open the sunrise menu to show or hide Welkin. **Window Size** checks the
matching preset and leaves all three unchecked for a custom size. Pick
**Show on Hover**, **Always Visible** or **Hidden** under **Clock**.
A checkmark beside **Keep on Top** means it’s on. With Settings open,
clock and priority changes edit the draft until you apply or cancel.

Open Settings with **⌘,** while Welkin has focus. Use **⌘1**, **⌘2** or
**⌘3** for the three window sizes, **⌘K** to cycle the clock and **⌘T**
to toggle Keep on Top. **Shortcuts** offers two optional global commands
for showing or hiding the scene and restoring interaction. Both start
unassigned.

**About** shows the installed version and opens the releases page in your
browser on request. Welkin makes no automatic update checks.

## Seasons and small details

Open **Settings → Appearance** to choose a season or keep **Original**.
Existing Beta 2 profiles start on Original. A new installation starts on
**Automatic**. The season changes on March 1, June 1, September 1 and
December 1 in the sky’s time zone. Automatic uses the Northern Hemisphere
unless your saved latitude is south of the equator. You can choose either
hemisphere without sharing a location.

**Seasonal particles** add spring petals, summer fireflies after daylight
fades, autumn leaves or winter snow. **Passing details** occasionally bring birds,
steam, bridge lights or a shooting star into view.
Allow 8–20 minutes of visible, active animation between appearances.
Pausing animation or using Reduce Motion keeps the sky on time.

**Christmas** adds a miniature tree from December 20 through 26.
**Lunar New Year** adds a lantern and a red envelope for the three days
before and after the holiday and the day itself (2026–2036). Both work
with Original and follow the sky’s local date offline.

Passing details and both holidays start enabled on new installations
and Beta 2 upgrades. Turn off any of them separately in **Appearance**.
Welkin keeps your saved choices and respects Reduce Motion.

## Location and privacy

The sky works offline. Only the location button asks macOS Location
Services for a one-time fix. You can decline and still use all the manual
controls. Choose **Cancel request** to stop waiting
without losing other edits. Entering coordinates also stops a pending
lookup. If a request times out after 30 seconds, check Location Services
in System Settings or enter the daylight hours manually.

Welkin requests reduced accuracy and rounds each new lookup
to one decimal place before it reaches Settings. Manual entries and
previously saved coordinates keep up to two decimal places. To replace
an older fix, run another lookup and choose **Apply**. Coordinates stay
on your Mac. Choose **Clear coordinates** and **Apply** to remove
them. Keep the files in `~/Library/Application Support/app.welkin.desktop/`
private. The [installation guide](installation.md) covers backups,
updates and removal.
