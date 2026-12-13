# 007 · Distribute a private Mac beta

Accepted on 2026-12-13 for private testing. Extends
[the local packaging decision](006-local-packaging.md).

## Problem

Testers need to try the installed app without compiling it. An app copied
from the disk image must retain its license notices. Welkin has no
Developer ID distribution process yet.

## Options considered

A source-only beta requires every tester to install build tools. A Developer
ID signature and notarization are preferable for wider distribution.
An ad hoc build lets us test the packaging now, with a risk that macOS
will block a downloaded copy.

## Decision

Use a manually published private prerelease with an unsigned disk image,
an ad hoc signed app and a SHA-256 checksum for the image. Keep the
[installation warning and source build](../../README.md#install-on-mac) visible.
Build from the approved commit. Generate notices from the installed
dependencies and Rust toolchain before signing so they travel with the app.

Keep the full beta version in the project manifests and DMG name. The
packaging script maps the numeric release and beta sequence to the Mac
short version and build number. This mapping is specific to beta builds.

## Consequences

A checksum can detect a damaged download. Testers still need to trust
the release source. Record any launch block without weakening system
security. Test the downloaded artifact separately from the local build.
Review version ordering and distribution signing before shipping a stable
release. Publication remains a manual step outside CI.
