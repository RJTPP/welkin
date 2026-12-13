# 010 · Decorative motion in the scene clock

Accepted · 13 December 2026

Passing events can wait longer than one cloud cycle. Giving each effect a
timer would make pause and recovery harder to reason about. Instead one
visible clock supplies elapsed seconds for the optional scheduler and
seasonal particles. The clock skips suspended intervals. The sky still
follows wall time.

Keep outdoor passing details in the scene shader. Draw steam over the
mug and outdoor particles in a small foreground quad. Use a second instanced draw
for the current season’s particles on the same context. This avoids
uploading a transparent full-window image every frame. Particle paths
come from the instance ID and elapsed time. Use the same room masks as
the scene. Future changes to the vine or plant silhouette need checking
in both passes.

Original has no particles. Fireflies fade with the lamps and skip the
draw entirely in daylight. Motion off, idle and Reduce Motion suppress
both types of movement without changing the saved toggles.
