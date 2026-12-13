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
build. For renderer changes also [profile the desktop app](docs/performance.md#desktop-benchmark).
The packaging tests need Python 3.11+ and run offline. For packaging
changes, [test the disk image](docs/releasing.md) on a Mac as well.

## Check the river lighting

Use the [lighting and motion checks](docs/testing.md#check-the-river-lighting)
for changes to the illustrated scene.

## Check window behavior on Mac

Follow the [Mac test steps](docs/testing.md#check-window-behavior-on-mac)
for menu, shortcut and interaction changes.

## Check pauses and recovery

Exercise [visibility, idle and wake](docs/testing.md#check-pauses-and-recovery)
when changing timers or lifecycle handling.

## Pull requests

For app changes, branch from `dev` and target `dev`. For documentation,
README or branding changes that leave the app unchanged, branch from
`main` and target `main`. Keep runtime fixes separate. Use focused Conventional
Commits such as `docs: clarify the offline setup`. Describe the change, how
to verify it and any limitations. Update relevant documentation.

Run checks locally before opening a PR. CI runs on PRs targeting `main`
and pushes to `main` only. It currently checks documentation.

Use synthetic locations and remove personal details from screenshots and
logs. Keep credentials and signing keys out of Git. Include the source,
redistribution terms and attribution for any third-party assets.
