# Contributing to Welkin

Welkin is in development. See the [roadmap](docs/roadmap.md) for the current
direction. Discuss substantial feature or architecture changes before
implementing them.

## Local checks

Follow the [setup instructions](README.md#run-the-prototype) first.
Run from the repository root with Python 3 and Git.

```sh
python3 scripts/check_docs.py
pnpm check
pnpm test
pnpm build
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets --all-features -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
git diff --check
git diff --cached --check
```

The documentation check covers relative inline links and trailing whitespace
in Markdown files. Use `pnpm tauri build --no-bundle` for a native release
build. For renderer changes also [profile the desktop app](docs/architecture.md#desktop-benchmark).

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

## Pull requests

Start from `dev` and target `dev` for contributions. Use focused Conventional
Commits such as `docs: clarify the offline setup`. Describe the change, how
to verify it and any limitations. Update relevant documentation.

Run checks locally before opening a PR. CI runs on PRs targeting `main`
and pushes to `main` only.

Use synthetic locations and remove personal details from screenshots and
logs. Keep credentials and signing keys out of Git. Include the source,
redistribution terms and attribution for any third-party assets.
