# 004 · A native frame and a way back to the window

Accepted on 2026-12-13 for macOS.

## Problem

An undecorated window has a rectangular outer surface on Mac. Rounding
the canvas in CSS leaves opaque corners outside the artwork. The scene
also needs to remain movable and resizable, and users must be able to
recover it after choosing to pass clicks through it.

## Decision

Use a titled AppKit window with Tauri's full-size overlay style for the
main scene. Hide its title, separator and three standard buttons before
showing it. Let the system shape the outside edge, cast the shadow and
handle resizing. Use the same surface for WebGL and the fallback painting.
Leave Settings in its own standard window.

Use AppKit points for placement. Work inside the screen's visible frame.
Let a live resize finish before fitting the window to whole multiples of
3 × 2 points. The native frame can round a fractional dimension even on
a Retina display. A release near two adjoining edges snaps to a corner.

Install the recovery menu before applying click-through. Only the main
window can ignore mouse events. Store this choice separately from the
Settings draft so menu recovery can work without the scene's webview.
Restore interaction also reveals a hidden scene. If menu creation fails,
keep a normal foreground app and leave the scene interactive.

## Alternatives and consequences

A custom transparent window would need its own clipping, shadow and
resize behavior. A global shortcut would need a key assignment and
conflict handling. The native approach uses the existing Mac APIs and
menu bar. The corner radius follows the OS version. There is no new
permission prompt. Check placement and interaction again when changing
the window style, display configuration or native window library.
