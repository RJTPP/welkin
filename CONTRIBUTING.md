# Contributing to Welkin

Small fixes to the app, artwork and documentation are welcome. Check the
[roadmap](docs/roadmap.md) and discuss substantial changes in an issue
before starting work.

## Report a bug or suggest a change

For a suspected vulnerability, [report it privately](SECURITY.md).

Search [existing issues](https://github.com/RJTPP/welkin/issues) first.
If you find a match, add any new steps or observations there. Otherwise,
[open an issue](https://github.com/RJTPP/welkin/issues/new/choose).

- For a bug, include the Welkin and macOS versions, steps to reproduce,
  what you expected and what happened. For scene issues, try a fixed
  date and time with a fictional location or manual daylight hours.
- For an idea, describe when you would use it and how it would fit
  [Welkin’s design principles](docs/design-principles.md).

Crop screenshots to the app and remove coordinates, account details and
local paths from logs. Keep sensitive reports out of public issues.

## Local checks

Follow the [setup instructions](README.md#build-from-source) first.
Run from the repository root with Python 3 and Git.

```sh
python3 scripts/check_docs.py
python3 -B scripts/test_package_macos.py
python3 -B scripts/test_summarize_benchmark.py
pnpm check
pnpm test
pnpm build
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets --all-features --locked -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml --locked
cargo test --manifest-path src-tauri/Cargo.toml --all-features --locked
git diff --check
git diff --cached --check
```

The documentation check covers relative inline links and trailing whitespace
in Markdown files. Use `pnpm tauri build --no-bundle` for a native release
build. For renderer changes also [profile the desktop app](docs/architecture.md#desktop-benchmark).
The packaging tests need Python 3.11+ and run offline. For packaging
changes, [test the disk image](docs/releasing.md) on a Mac as well.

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
sizes. The [desktop benchmark](docs/architecture.md#desktop-benchmark)
measures submission work and deliberately ignores inactivity. Use the
normal build to check the five-minute idle transition.

## Pull requests

Start from `dev` and target `dev` for contributions. Use focused Conventional
Commits such as `docs: clarify the offline setup`. Describe the change, how
to verify it and any limitations. Update relevant documentation.

Run checks locally before opening a PR. CI runs on PRs targeting `main`
and pushes to `main` only. It currently checks documentation.

Use synthetic locations and remove personal details from screenshots and
logs. Keep credentials and signing keys out of Git. Include the source,
redistribution terms and attribution for any third-party assets.
