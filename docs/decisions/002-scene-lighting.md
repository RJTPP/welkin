# 002 · Lighting the river scene

Accepted on 2026-12-13 for the river scene.

## Problem

A sunset painting records the sun twice, in the sky and on the water.
Its windows, lamp and shadows also imply a particular hour. A single
color adjustment can leave an evening reflection under a morning sky.
Separate illustrations of the entire room risk shifting familiar objects
when they blend.

## Decision

Keep the illustrated room anchored to one reference. Use the existing
material texture to distinguish sky, city, river, room and exposed desk.
Lift fixed highlights and shadows in the affected regions and light them
again from the current solar position. Evaluate the four lighting curves
with the astronomy data and share them across the single WebGL pass.

## Consequences

The artwork files, texture count and static fallback stay the same.
More work happens per fragment. Measure the desktop renderer when
changing the shader. The coordinates and pigment tests belong to this
painting. Changing its geometry requires [registration and lighting
checks](../artwork.md). Future motion can move cloud samples and water
highlights while keeping the skyline and foreground fixed.
