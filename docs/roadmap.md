# Roadmap

Welkin is a small illustrated window for Mac. The light changes with the
local day so you can tell the time of day at a glance.

## 1.0 scope

- Show an illustrated skyline with continuous changes in daylight.
- Follow local sunrise, sunset and moon phase with an offline setup option.
- Support different window sizes, clock visibility and reduced motion.
- Check resource use while visible, hidden and returning from sleep.
- Rehearse [installation and recovery](releasing.md) on Apple silicon.

## Distribution and testing

Updates are manual. The app is ad hoc signed and the DMG is unsigned.
Neither is notarized. Developer ID signing and notarization are future
distribution work.

See the [release notes](https://github.com/RJTPP/welkin/releases) for tested
systems and limitations. Priorities include the oldest target, real sleep
and wake, battery use across a workday, external displays, location
permission and login startup.

See the [vision](vision.md) and [design principles](design-principles.md)
for the reasoning behind these goals.
