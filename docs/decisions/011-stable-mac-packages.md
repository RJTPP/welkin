# Stable Mac packages

Accepted 13 December 2026 for 1.0.0. Supersedes the beta version and
distribution choices in [007](007-private-beta.md) for stable releases.

## Context

Beta builds derived a numeric Mac build from the prerelease suffix.
A stable version has no suffix. Reusing a constant would make successive
packages hard to distinguish in About and support reports.

## Decision

Track the numeric build in Tauri’s macOS `bundleVersion`, starting at 4
after Beta 3. Increment it for each new stable release. Keep the marketing
version equal to the three-part release version. Check both fields in the
finished app and keep the existing bundle identifier and preferences.
Historical beta builds still derive their number from the beta suffix.

Distribute an ad hoc signed app in an unsigned disk image. Neither is
notarized. Keep manual downloads and the source build available. The
[local updater rehearsal](008-updates.md) stays separate.

## Consequences

macOS may block the first launch. Explain the app-specific exception and
its limits before installation. Checksums detect changed bytes but do
not establish publisher identity. Developer ID signing and notarization
remain future distribution work.
