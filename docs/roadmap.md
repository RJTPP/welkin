# Roadmap

## Welkin 1.1

The 1.1 update adds a textured moon, a glow that follows the lunar phase
and [moonlight on the river](rendering.md#moonlight-on-the-river).
The renderer uses [3 MiB less texture storage](performance.md) at the
same artwork resolution. See the [changelog](../CHANGELOG.md) for
release status.

## Welkin 1.0

[Welkin 1.0.0](https://github.com/RJTPP/welkin/releases/tag/v1.0.0) shipped
for Apple silicon Macs. It includes offline daylight and moon phases,
seasonal paintings, optional motion and decorations, and a resizable
desktop window. See [Using Welkin](using-welkin.md) for controls.

## Distribution and testing

Updates are manual. The app is ad hoc signed and the DMG is unsigned.
Neither is notarized. Developer ID signing and notarization are future
distribution work.

See the [release notes](https://github.com/RJTPP/welkin/releases) for tested
systems and limitations. Priorities include the oldest target, real sleep
and wake, battery use across a workday, external displays, location
permission and login startup.

See the [vision](vision.md) and [design principles](vision.md#design-principles)
for the reasoning behind these goals.
