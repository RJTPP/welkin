# 005 · Refresh the scene on Mac lifecycle events

Accepted on 2026-12-13 for the Mac window.

## Problem

The rendering schedule can wait until the next minute while motion is
paused. A wake or clock adjustment during that wait can leave stale
light and time on screen. A change of device time zone can occur within
the same cached second. WebKit visibility and AppKit occlusion reports
can also arrive in either order.

## Options considered

Faster periodic checks would wake the process more often while the
scene is quiet. Relying solely on notifications would lose the recovery
path for missed events and work area changes.

## Decision

Keep the existing drawing timer and snapshot poll. A window-owned
observer signals the main scene on an occlusion change. The scene
requests a new snapshot and ignores superseded replies. Wake, clock
and time zone notifications also refresh the clock, invalidate the
sky sample and reset the motion time reference. The hint carries one
boolean indicating whether to resample time.

## Consequences

Hidden documents keep both timers stopped. On return the renderer uses
the current instant and retains the previous motion phase. The ordinary
visibility events, minute clock and polling continue to work if the
notification listener fails. The system can deliver more than one hint
during the same transition. Each refresh replaces pending work.
