# Install and update Welkin on Mac

Welkin targets Apple silicon Macs running macOS 13.3 or later. The app carries an ad hoc signature
without an Apple Developer ID.
The disk image is unsigned. Neither has Apple notarization. macOS may
block a downloaded copy. See the [first-launch instructions](../README.md#open-welkin-for-the-first-time)
or [build from source](../README.md#build-from-source).

## Verify a download

Download [Welkin 1.0.0](https://github.com/RJTPP/welkin/releases/download/v1.0.0/Welkin_1.0.0_aarch64.dmg)
and its [SHA256SUMS](https://github.com/RJTPP/welkin/releases/download/v1.0.0/SHA256SUMS).
For [other releases](https://github.com/RJTPP/welkin/releases), use both files
from the same release and substitute the exact DMG filename below.

Open Terminal in the folder containing both files and run both checks.

```sh
shasum -a 256 -c SHA256SUMS
hdiutil verify Welkin_1.0.0_aarch64.dmg
```

**Stop if either check fails.** For 1.0.0, the disk image is 17,728,115 bytes
and the checksum file contains this line.

```text
1f03b55885255b3383c4a9cde40e5a372cbaa90bb12e34819d66834b722cee70  Welkin_1.0.0_aarch64.dmg
```

A matching checksum detects a changed
download. It cannot establish the publisher’s identity. If both checks
succeed, continue below.

## Install the app

If you already use Welkin, [back up your settings](#upgrade-roll-back-or-remove)
before replacing it. Open the verified disk image, drag Welkin.app into
Applications and eject the image. Open Welkin from Applications.

If macOS can’t verify the app, use **Open Anyway** only for a copy you trust.
Stop if macOS reports damage or malware. See [Apple’s guidance](https://support.apple.com/en-us/102445).

## Upgrade, roll back or remove

In About, open Releases to check for a new version. Download and
[verify both files](#verify-a-download). Welkin has no automatic updater.

Before an upgrade, disable **Open at
login**, quit from the menu bar and keep a copy of the previous working
app. Back up `~/Library/Application Support/app.welkin.desktop/` privately.
The `settings.json` file can contain rounded coordinates and the selected
time zone. The `interaction.json` file holds click-through. The optional
`shortcuts.json` file stores global key assignments. macOS manages
window placement separately.

Replace the app in the same location and check the saved preferences.
When upgrading from Beta 2, check that **Original** is selected. Verify
the clock and daylight schedule before changing the season. Beta 2 may
discard newer appearance choices when it saves preferences.

If the new copy fails, quit it, put the previous app back and restore
its matching backup while Welkin is closed. Keep the newer settings
aside. Check that the previous app opens before re-enabling startup.

To uninstall, disable startup, quit and move the app to the Trash.
To also remove saved coordinates and app preferences, move the Welkin
support folder above to the Trash after checking the path. A private
backup will still contain its own copy. Browser preview preferences are
separate and can be cleared in the browser's site data.
