# 008 · Rehearse signed updates locally

Accepted 2026-12-13 for private testing.

## Problem

A private repository cannot serve anonymous downloads. Adding a GitHub
token to an app would disclose it. Manual upgrades alone leave version
ordering, interrupted downloads and restart behavior untested.

## Decision

Keep the ordinary build manual, with a fixed releases link opened in the
default browser on request. Compile the Tauri updater only with the
`update-rehearsal` feature. Only a disposable install with a separate
identifier and test key can check a fixed loopback feed. The Rust client
disables proxies and redirects. Each download must match a signed version. Verify the staged app signature,
bundle identity, version, executable and Apple silicon architecture before replacement.
The test configuration alone permits loopback HTTP. Keep the existing
webview capabilities and content policy.

Use full Cargo SemVer for About and update comparison. Keep the numeric
Mac version and build in the bundle metadata. Offer only newer versions.
Stable builds exclude prereleases. Require confirmation before replacing
the app. Defer discarding edits until replacement succeeds.

## Consequences

Beta 1 and ordinary private builds require a manual upgrade. A test
signature verifies the archive and advertised version. It does not
provide Apple distribution signing or notarization.

Before public delivery, decide signing key custody, backup, rotation and
recovery. Review the HTTPS endpoint and allowed download hosts, remove
test transport settings, verify the platform and version of each archive,
and test rollback from a backup. Publish verified assets before any feed
pointing to them. Rehearse the upgrade from each supported release and
get a separate distribution decision.
