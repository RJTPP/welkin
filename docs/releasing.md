# Welkin for Mac · Private beta

The beta targets Apple silicon. The app carries an ad hoc signature.
The disk image is unsigned. Neither has Apple notarization. macOS may
block a downloaded copy. See the [first-launch instructions](../README.md#open-welkin-for-the-first-time)
or [build from source](../README.md#build-from-source).

## Verify a download

Download the DMG and `SHA256SUMS` from the same trusted prerelease.
In the folder containing the two files, run these commands for Beta 3.

```sh
shasum -a 256 -c SHA256SUMS
hdiutil verify Welkin_0.1.0-beta.3_aarch64.dmg
```

Stop if either check fails. A matching checksum detects a changed
download. It cannot establish the publisher’s identity. Continue with
[installation](#install-and-try-the-window) if both checks succeed.

## Build and verify

Use an Apple silicon Mac with Git, Python 3.11+, the
[desktop build tools](../README.md#build-from-source) and the disk image
tools included with macOS. The Rust standard library credits require
the `rust-docs` component. Install it with `rustup component add rust-docs`
if missing. Install locked dependencies and run the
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
codesign -d --xml --entitlements - Welkin.app | plutil -p -
lipo -archs Welkin.app/Contents/MacOS/welkin
plutil -p Welkin.app/Contents/Info.plist
```

Expect `Signature=adhoc`, `arm64`, `app.welkin.desktop`, a minimum system
version of 13.3 and numeric Mac versions. For `0.1.0-beta.3`, Finder
shows version `0.1.0` and build `3`. Check the full version in About. The DMG name retains the full beta
version. Record the full commit, tool versions, build Mac, file sizes
and checksums for each run. Disk image hashes can differ between builds. Inspect the
mounted contents, metadata and credits separately.

Check that the signed app has
`com.apple.security.personal-information.location` set to true.
Hardened Runtime requires this entitlement in addition to the location
usage descriptions in Info.plist. Test the actual macOS prompt separately
on a fresh account by choosing **Use approximate location**. Confirm that
`NSLocationDefaultAccuracyReduced` is true in the bundled Info.plist.
Check that a new lookup shows at most one decimal place per coordinate
and that it persists after applying and reopening Settings. An existing
permission decision may let the lookup finish without another prompt.

## Credits

In Finder, choose **Show Package Contents** on Welkin.app and open
`Contents/Resources/credits`. The packaged app carries Welkin’s MIT
license, dependency notices in `ThirdParty.txt` and Rust standard library
credits in `Rust-library.html`. The [collector](../scripts/notices.py)
uses the locked Mac Cargo graph and installed production pnpm tree.
It includes build dependencies and groups identical license texts.
Review these files when dependencies change, especially packages whose
published archives omit a license. Verify the source links for MPL code.

## Install and try the window

1. Use a separate test account. Quit any running copy of Welkin. Open the
   DMG and copy **Welkin.app** to a stable folder such as that account's
   Applications folder. Avoid replacing a development copy. Eject the DMG.
2. With the network disconnected, open the installed app. Check for one
   scene and no location prompt. Show the clock, open Settings and save a
   manual schedule. Try the three sizes in the menu bar, hide the scene,
   then choose **Show Welkin**.
3. Enable **Click-through**, hide and choose **Restore Interaction**.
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

## Prepare a private prerelease

1. Review the source history, captures, image metadata and package for
   private data. Review bundled notices and [release notes](../CHANGELOG.md).
2. After the approved merge to `main`, wait for CI and rerun the full
   local checks. Build from that exact clean commit. Verify the DMG,
   inspect the mounted app and test installation on a separate account.
3. Create a draft GitHub prerelease for `v0.1.0-beta.3` at that commit.
   Attach only the matching DMG and `SHA256SUMS`. Include the ad hoc
   signature warning, hardware limits and outstanding tests in the notes.
   Link to the tagged README’s first-launch instructions using the full
   GitHub URL so the link works from the release page.
4. Check repository visibility and tester access before publication.
   Test the downloaded files on a separate Mac. Record any launch block
   and keep the source build available.
5. After publication, verify the tag, checksum and downloaded bytes.
   Only then update the README download, file size, release and checksum
   links together. Update the download verification example above.

## Before wider distribution

Test the oldest claimed system, external displays, real sleep and wake,
location permissions, login startup and a full day on battery and power.
Record limitations. Follow Apple’s [Mac distribution guidance](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)
for Developer ID signing and notarization in a separate distribution
build. Repeat installation, upgrade, rollback and removal on a clean Mac.
Regenerate checksums after the last change.

## Local update rehearsal

Use an isolated Mac profile and a disposable build directory. Keep the
ordinary package command and every real install outside the experiment.

1. Prepare two clean source copies with synthetic versions such as
   `0.9.0-beta.2` and `0.9.0-beta.10`. Align manifest and lock versions.
   Generate a temporary key pair with `pnpm tauri signer generate` outside
   the source tree. Use only its public key in the test build.
2. Build each with `pnpm tauri build --features update-rehearsal --bundles app`.
   Set the compile-time variable `WELKIN_REHEARSAL_DIR` to the same fresh
   absolute directory under `/private/tmp`. Supply a temporary Tauri config
   with `--config`. Use a unique identifier starting with
   `app.welkin.rehearsal.`, numeric version and Mac build as in the packaging
   script. Set `plugins.updater.pubkey`, `requireSignedVersion` and
   `dangerousInsecureTransportProtocol` under the updater configuration.
   Both booleans must be true for this loopback exercise.
3. Copy the older Welkin.app into the test directory. Archive the newer
   Welkin.app as the single top-level entry of Welkin.app.tar.gz. Sign
   the archive with the disposable key and the full version using
   `pnpm tauri signer sign --app-version 0.9.0-beta.10`.
4. Serve only latest.json and Welkin.app.tar.gz at
   `http://127.0.0.1:17432/`. Use Tauri static metadata with version,
   notes and a darwin-aarch64 entry under platforms containing the exact
   archive URL and signature. Start the older copy and check Settings →
   About. Expect no requests until Check for Updates.
5. Test older and equal versions, missing targets, redirects, interrupted
   downloads, a signed incomplete bundle, a wrong signature, changed archive and mismatched signed
   version. Check the executable digest after every rejected update.
   Repeat with a valid feed. Check progress and cancellation, dirty
   drafts and write failures. Confirm installation, verify the signature
   and preferences after restart, then check again for the current result.
   Shut down the feed and dispose of the test keys.

See the [update decision](decisions/008-updates.md) before planning public delivery.
