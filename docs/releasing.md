# Testing a Mac package

These steps produce a local test build with an ad hoc signature. Keep the
app and disk image on the build Mac. They have no Developer ID signature
or notarization. If macOS refuses a launch, stop and check the build.
Leave system security settings in place.

## Build and verify

Use an Apple silicon Mac with Git, Python 3.11+, the
[desktop build tools](../README.md#build-from-source) and the disk image
tools included with macOS. Install locked dependencies and run the
[local checks](../CONTRIBUTING.md#local-checks) first. Use a clean checkout at
the commit you want to test.

```sh
git rev-parse HEAD
python3 scripts/package_macos.py
```

The script builds an archive of that commit in a temporary directory.
It runs `pnpm install --frozen-lockfile` and builds with Cargo's `--locked`
flag. It omits development URLs, remaps local Rust paths and checks the
frontend files, bundle contents, version, architecture and signature.
It creates a read-only compressed disk image with the app and a shortcut
to Applications. The build can download dependencies.

Open the output directory printed by the script under
`src-tauri/target/packages/`. Each directory is named for the first 12
characters of its commit. Move an earlier result aside to repeat that
commit. In the output directory run the following checks.

```sh
shasum -a 256 -c SHA256SUMS
hdiutil verify Welkin_*.dmg
codesign --verify --deep --strict Welkin.app
codesign -dv Welkin.app
lipo -archs Welkin.app/Contents/MacOS/welkin
plutil -p Welkin.app/Contents/Info.plist
```

Expect `Signature=adhoc`, `arm64`, `app.welkin.desktop`, a minimum system
version of 13.3 and both version fields matching `package.json`. Record
the full commit, tool versions, build Mac, file sizes and checksums for
each run. Disk image hashes can differ between builds. Inspect the
mounted contents, metadata and credits separately.

## Install and try the window

1. Use a separate test account. Quit any running copy of Welkin. Open the
   DMG and copy **Welkin.app** to a stable folder such as that account's
   Applications folder. Avoid replacing a development copy. Eject the DMG.
2. With the network disconnected, open the installed app. Check for one
   scene and no location prompt. Show the clock, open Settings and save a
   manual schedule. Try the three sizes in the menu bar, hide the scene,
   then choose **Show Welkin**.
3. Enable **Click-through**, hide and choose **Restore interaction**.
   Confirm the window accepts a drag. Quit from the menu bar and reopen
   to check the saved clock, placement and interaction. Try Reduce Motion
   and a real sleep and wake. See the [device checks](../CONTRIBUTING.md#check-window-behavior-on-mac).
4. Test location permission separately, only if you want to share a
   location with Welkin. Check that entering coordinates or both daylight
   times works when permission is declined.
5. To try **Open at login**, enable it in Settings and save. Sign out and
   back in to check that one copy starts. Turn it off, save and repeat the
   login check. The option requires a bundled app. Disable it before
   moving, replacing or removing that app.

## Upgrade, roll back or remove

Welkin has no automatic updater. Before an upgrade, disable **Open at
login**, quit from the menu bar and keep a copy of the previous working
app. Back up `~/Library/Application Support/app.welkin.desktop/` privately.
The `settings.json` file can contain rounded coordinates and the selected
time zone. The `interaction.json` file holds click-through. macOS manages
window placement separately.

Replace the app in the same location and check the saved preferences.
If the new copy fails, quit it, put the previous app back and restore
its matching backup while Welkin is closed. Keep the newer settings
aside. Check that the previous app opens before re-enabling startup.

To uninstall, disable startup, quit and move the app to the Trash.
To also remove saved coordinates and app preferences, move the Welkin
support folder above to the Trash after checking the path. A private
backup will still contain its own copy. Browser preview preferences are
separate and can be cleared in the browser's site data.

## Before any distribution

- Confirm the supported OS range on hardware, including the oldest
  claimed version, external displays and a full day on battery and power.
  Record failures and limitations in the [release notes](../CHANGELOG.md).
- Review the full source history, package, image metadata and captures
  for private information. Include the [MIT license](../LICENSE) for the
  code and [artwork](artwork.md). Supply applicable third-party licenses, credits and source
  information with the distribution.
- Build the approved revision again in a separate distribution process.
  Follow Apple's [Mac distribution guidance](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)
  for signing and notarization. Repeat installation, upgrade, rollback
  and removal on the final artifact on a clean Mac. Regenerate checksums
  after the last change.
