# 006 · Package a clean snapshot for local Mac testing

Accepted on 2026-12-13 for local installation checks.

## Problem

Local builds can inherit benchmark flags, pick up untracked frontend
assets or record absolute Rust source paths in the executable. A disk
image also needs a clear link to its source revision.

## Options considered

Copying the last app from the build directory is fast but leaves the
inputs uncertain. A separate distribution pipeline would introduce
signing and publication decisions beyond a local install check.

## Decision

Build a Git archive with locked dependencies and a small set of
environment variables. Remap Rust source paths, request an ad hoc
signature and inspect the frontend before compression and the finished
app before packaging. Use the Mac disk image tools to place just the
app and an Applications shortcut on the volume.

## Consequences

Each run recompiles the app. Changes to the files that ship require a
review of the expected contents. Keep the [checksums](../releasing.md)
with that particular build. Inspect metadata and run the installed copy
separately. Distribution credentials and publication are outside this
script.
