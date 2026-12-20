# 012 · Use material coverage to limit lighting work

Accepted on 2026-12-20.

## Problem

The river scene uses a full-window pass. Evaluating sky, water, skyline
and room lighting at every pixel wastes work on covered surfaces.
The diagnostic RGB map also uses a fourth byte per pixel on upload.

## Options and decision

Keep the traced paths at their authored resolution. Render a compact
RG8 map directly from the paths for the GPU and keep the color-coded
view for inspection. The sky ends above the river, so their coverage can
share one channel. Keep a second channel for the room. Reuse the river
channel for wood below the sill as before.

Use the mask to skip materials with no contribution. Evaluate both sides
of blended edges. Compute pixel height before divergent branches and
sample the single-level textures at explicit level zero inside them.
Restrict the phase-dependent scatter integral to six lunar radii. Its
remaining directional terms there contribute less than 0.07 of an 8-bit
channel step. The broader halo continues beyond that boundary.

A lower-resolution mask risks changing the skyline. Caching an extra
full-size lighting surface increases memory and needs invalidation on
resize, time, season and context changes. The chosen approach keeps one
scene pass and adds no scheduling or cache lifetime.

## Consequences

The material texture needs 3 MiB instead of 6 MiB. The lighting checks
compare both encodings at every authored pixel and require a filtering
gap around the split. If a future painting closes that gap, revise the
encoding before reusing the shader. Evaluate GPU cost on each target.
A texture byte count alone cannot establish process memory savings.
