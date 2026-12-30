<p align="center">
  <img src="docs/images/readme-icon.svg" width="88" align="absmiddle" alt="">&nbsp;&nbsp;<picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/title-dark.svg">
    <img src="docs/images/title-light.svg" width="106" align="absmiddle" alt="Welkin">
  </picture>
</p>

<p align="center">
  <strong>A window for a room that has none.</strong><br>
  An illustrated window for Mac that follows the daylight, moon and seasons.
</p>

<div align="center"><img src="docs/images/divider.svg" width="90%" height="1" align="top" alt=""></div>

<p align="center">
  <sub>Apple silicon · macOS 13.3+ · Works offline · <a href="LICENSE">MIT license</a></sub>
</p>

<p align="center">
  <a href="https://github.com/RJTPP/welkin/releases/download/v1.1.0/Welkin_1.1.0_aarch64.dmg"><strong>Download for Mac</strong></a> ·
  <a href="#install-on-mac">Installation</a> ·
  <a href="docs/using-welkin.md">User guide</a>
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

Clouds drift over the river. By evening, a stripe of gold crosses the
notebook and windows light up across the city. At night, moonlight
shimmers on the water.

## Install on Mac

Welkin targets Apple silicon Macs running macOS 13.3 or later. See the
[1.1.0 release notes](https://github.com/RJTPP/welkin/releases/tag/v1.1.0) for tested versions.

1. Download [Welkin 1.1.0 (DMG, 17.7 MB)](https://github.com/RJTPP/welkin/releases/download/v1.1.0/Welkin_1.1.0_aarch64.dmg)
   and [SHA256SUMS](https://github.com/RJTPP/welkin/releases/download/v1.1.0/SHA256SUMS).
   [Verify the download](docs/installation.md#verify-a-download). Stop if either check fails.
2. If you’re upgrading, turn off **Open at login** if enabled, quit Welkin
   and [back up the app and its settings](docs/installation.md#upgrade-roll-back-or-remove).
3. Open the disk image, drag **Welkin.app** to **Applications** and eject the image.

### Open Welkin for the first time

Open Welkin from Applications. The app is ad hoc signed and hasn’t been
notarized by Apple, so macOS may ask you to allow it.

> [!IMPORTANT]
> If macOS says Welkin is damaged or will harm your Mac, **stop**.
> See [Apple’s guide to Mac security alerts](https://support.apple.com/en-us/102445).

If macOS can’t verify Welkin, dismiss the alert. If you trust the source
and both checks passed, go to **System Settings → Privacy & Security**,
find Welkin, click **Open Anyway** and confirm.

Prefer to skip the exception? [Build Welkin from source](#build-from-source).

## Make it yours

- **Daylight** follows a 06:00–18:00 schedule until you set your own hours
  or add a location. The moon’s phase follows the date.
- **Seasons** can change automatically or stay on a favorite painting.
  In Settings → Appearance, choose whether petals, passing birds or holiday
  decorations appear.
- **Window controls** live in the sunrise menu. Drag the window to a corner
  to snap it into place. If you turn on click-through, choose **Restore
  Interaction** to move it again.

See the [illustrated guide](docs/using-welkin.md) for shortcuts, clock modes,
Reduce Motion and [seasonal details](docs/using-welkin.md#seasons-and-small-details).

## How it works

The sunset painting already contains a sun, a river reflection and a cup
shadow. Welkin uses WebGL 2 to redraw all three as the day passes.
[See how the renderer lights the scene](docs/rendering.md), from the
first material map to the last glint on the water.

## Privacy

Welkin works offline. Only **Use approximate location** asks macOS for a
one-time lookup. Coordinates stay on your Mac. You can
[clear them at any time](docs/using-welkin.md#location-and-privacy).
Welkin makes no automatic update checks.

## Build from source

Use Node.js 26, pnpm 11.2.2, Rust 1.94+ and Xcode with first-launch
setup complete. From the repository root, run the following commands.
The first build downloads dependencies.

```sh
pnpm install --frozen-lockfile
pnpm tauri dev
```

For a standalone app, run `pnpm tauri build --bundles app` instead of
`pnpm tauri dev`. Find Welkin.app in `src-tauri/target/release/bundle/macos/`.

For a disk image with bundled credits, follow the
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

[Documentation index](docs/README.md) · [Architecture](docs/architecture.md) ·
[Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)

## License and artwork

Welkin’s code and artwork share the [MIT license](LICENSE). The
paintings were generated with OpenAI ImageGen. See [Artwork](docs/artwork.md)
for their origins and capture details.

The packaged app includes [third-party notices](docs/releasing.md#credits)
inside its bundle. Dependencies retain their own licenses.
