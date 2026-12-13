<h1 align="center"><img src="src-tauri/icons/icon.png" width="64" align="absmiddle" alt=""> Welkin</h1>

<p align="center">
  <strong>A window for a room that has none.</strong><br>
  An illustrated skyline that follows your day.
</p>

<p align="center">
  <sub>macOS · Apple silicon · Works offline · <a href="LICENSE">MIT license</a></sub>
</p>

<p align="center">
  <a href="https://github.com/RJTPP/welkin/releases/download/v0.1.0-beta.2/Welkin_0.1.0-beta.2_aarch64.dmg"><strong>Download Beta 2 (.dmg)</strong></a> ·
  <a href="#mac-beta">Installation</a> ·
  <a href="#build-from-source">Build from source</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: no-preference)" type="image/avif" srcset="docs/images/river-day.avif">
    <source media="(prefers-reduced-motion: no-preference)" srcset="docs/images/river-day.webp">
    <img src="docs/images/river-evening.png" width="600" alt="A river city at sunset, seen from a desk with an open notebook.">
  </picture>
  <br>
  <sub><a href="docs/images/river-day.avif">Watch a day in 16 seconds</a> · <a href="docs/artwork.md">How it’s drawn</a></sub>
</p>

You sit down to work in the morning. Hours later, you notice a stripe of
gold across the notebook. The sun is almost behind the hills.

Welkin keeps that view in a corner of your Mac. Clouds drift over the
river, the shadow of the cup moves across the desk, and windows light up
one by one. A glance tells you how late it's getting, even with the clock
hidden.

## A day at the window

| Dawn · 06:08 | Noon · 12:00 |
| :---: | :---: |
| ![First light above the hills](docs/images/window-dawn.png) | ![Blue sky and sunlight on the notebook](docs/images/window-noon.png) |
| **Evening · 17:45** | **Night · 23:59** |
| ![Pink clouds over the bridge](docs/images/window-evening.png) | ![Moonlight above the city and lamplight on the desk](docs/images/window-night.png) |

These [browser captures](docs/artwork.md) show the smallest window size,
240 × 160 points. In the app, the scene changes in real time.

**Start anywhere.** Without setup, the sun rises at 06:00 and sets at
18:00. The moon's phase follows the date. Its path is approximate until
you add coordinates.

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

## Settings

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
browser on request. Private builds make no automatic update checks.

### Seasons and small details in the Beta 3 source build

The download below is still Beta 2. In the Beta 3 build, open
**Settings → Appearance** to choose a season or keep **Original**.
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

## Privacy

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
private. The [installation guide](docs/releasing.md) covers backups,
login startup and removal.

## Mac beta

Welkin targets Apple silicon Macs running macOS 13.3 or later. Local
testing has covered macOS 27.2.1. Earlier versions remain unverified.

[Welkin v0.1.0-beta.2](https://github.com/RJTPP/welkin/releases/tag/v0.1.0-beta.2)
is available for private testing. Sign in to GitHub with an account that
has access to this repository.

Download the [Mac disk image (9.5 MiB)](https://github.com/RJTPP/welkin/releases/download/v0.1.0-beta.2/Welkin_0.1.0-beta.2_aarch64.dmg)
and [SHA256SUMS](https://github.com/RJTPP/welkin/releases/download/v0.1.0-beta.2/SHA256SUMS)
into the same folder. [Verify the download](docs/releasing.md#verify-a-download)
before opening the disk image. Stop if either check fails.

### Open Welkin for the first time

Open the disk image, drag **Welkin.app** to **Applications**, then eject
the disk image. Open Welkin from Applications.

> [!IMPORTANT]
> Welkin is ad hoc signed. It lacks a Developer ID signature and Apple notarization.
> macOS may say it can’t check Welkin for malicious software. If macOS
> says the app is damaged or will harm your Mac, **stop**.

If macOS can’t verify Welkin, dismiss the alert. Choose **Done** if shown.
Only make an exception if you trust the source and verified the download.

1. Open **System Settings → Privacy & Security** and scroll to **Security**.
2. Find Welkin and click **Open Anyway**. On some versions, click **Open**
   first, then **Open Anyway**.
3. Follow the prompts to confirm **Open** or enter your Mac password.

The option appears for about an hour after you try to open the app.
The exception applies only to Welkin. You can also
[build from source](#build-from-source).

See Apple’s [guide to Mac security alerts](https://support.apple.com/en-us/102445)
and [app exceptions](https://support.apple.com/guide/mac-help/mh40617/mac).

## Build from source

Use Node.js 26, pnpm 11.2.2, Rust 1.94+ and Xcode with first-launch
setup complete. From the repository root, run the following commands.
The first build downloads dependencies.

```sh
pnpm install --frozen-lockfile
pnpm tauri dev
```

For a standalone app and disk image, follow the
[Mac packaging guide](docs/releasing.md#build-and-verify). The packaging
script needs Python 3.11+, the Rust documentation component and a clean
Git checkout.

<details>
<summary>Try the scene in a browser</summary>

With Node.js and pnpm installed, run `pnpm install --frozen-lockfile`
and `pnpm dev`, then open [localhost:1420](http://localhost:1420).
Run the browser preview and `pnpm tauri dev` separately.

Choose a date and drag **Local time** or select **Use clock**. The
slider uses the device time zone. The scene and clock use the selected
preferences. Drag **Motion** to position the clouds and reflections
independently. **Play** animates the scene and **Freeze** holds it in
place. Reduce Motion disables playback.

Preview settings stay in the browser. The desktop app omits these controls.

</details>

## Project guide

- [Vision](docs/vision.md) · [Design principles](docs/design-principles.md) · [Roadmap](docs/roadmap.md)
- [Architecture](docs/architecture.md) · [Decision records](docs/decisions/README.md) · [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md) · [Agent instructions](AGENTS.md)

## License and artwork

Welkin’s code and artwork share the [MIT license](LICENSE). The
paintings were generated with OpenAI ImageGen. See [Artwork](docs/artwork.md)
for their origins and how the renderer lights the scene.

The beta app includes [third-party notices](docs/releasing.md#credits)
inside its bundle. Dependencies retain their own licenses.
