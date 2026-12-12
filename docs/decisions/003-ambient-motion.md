# 003 · Separate the sky clock from ambient motion

Accepted on 2026-12-13 for the river scene.

## Problem

The sky must catch up after sleep, but a cloud jumping across the window
on wake is distracting. Reduce Motion should still let users see the sun
set. Comparing two lighting changes also requires a repeatable cloud pose.

## Options considered

Driving every effect directly from wall time is simple but makes pauses
and comparisons difficult. Accumulating frame counts slows the scene on
battery and loses the time of day during sleep. Independent timers per
effect make it harder to stop work when the window is hidden.

## Decision

Sample the current instant for the sky and all light sources. Use a
separate ten-minute cycle for the two cloud groups, the river glints and
the stars. Advance it by the monotonic time between ordinary draws and
skip gaps of a second or more. Keep one drawing timer in the renderer.
Use slow, separate native queries for power, inactivity and occlusion.
Only the three flags cross into the scene.

## Consequences

On return, lighting can change immediately while the decoration resumes
in place. At reduced cadence the clouds still travel at the same speed.
The cycle repeats by design. New decorative effects must join smoothly
at both ends. Polling can delay power and visibility changes between
samples. Check the [desktop benchmark](../architecture.md#desktop-benchmark)
and test long idle periods on hardware when changing those intervals.
