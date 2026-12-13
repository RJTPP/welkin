<h1 align="center"><img src="src-tauri/icons/icon.png" width="64" align="absmiddle" alt=""> Welkin</h1>

<p align="center">
  <strong>A window for a room that has none.</strong><br>
  An illustrated window for Mac that follows the daylight, moon and seasons.
</p>

<p align="center">
  <sub>Apple silicon · macOS 13.3+ · Works offline · <a href="LICENSE">MIT license</a></sub>
</p>

<p align="center">
  <a href="https://github.com/RJTPP/welkin/releases/download/v0.1.0-beta.3/Welkin_0.1.0-beta.3_aarch64.dmg"><strong>Download Beta 3 (.dmg)</strong></a> ·
  <a href="#mac-beta">Installation</a> ·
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
notebook and windows light up across the city. Keep Welkin in a corner
of your desktop and glance over to see how late it’s getting.

## Mac beta

[Beta 3](https://github.com/RJTPP/welkin/releases/tag/v0.1.0-beta.3) targets
Apple silicon Macs running macOS 13.3 or later. Tested on macOS 27.2.1 only.
While the beta is private, sign in to GitHub with an account that has access.

Download the [Mac disk image (16.9 MiB)](https://github.com/RJTPP/welkin/releases/download/v0.1.0-beta.3/Welkin_0.1.0-beta.3_aarch64.dmg)
and [SHA256SUMS](https://github.com/RJTPP/welkin/releases/download/v0.1.0-beta.3/SHA256SUMS)
into the same folder. [Verify the download](docs/releasing.md#verify-a-download)
before opening the disk image. Stop if either check fails.

### Open Welkin for the first time

Open the disk image, drag **Welkin.app** to **Applications**, then eject
the disk image. Open Welkin from Applications.

> [!IMPORTANT]
> Welkin is ad hoc signed. It lacks a Developer ID signature and Apple notarization.
> macOS may say it can’t check Welkin for malicious software. If macOS
> says the app is damaged or will harm your Mac, **stop**.

<details>
<summary>What if macOS can’t verify Welkin?</summary>

Dismiss the alert. Choose **Done** if shown.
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

</details>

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
