# River window artwork

Two original paintings were generated with OpenAI ImageGen for Welkin.
The [sunset scene](../public/master-02.png) came from a text description.
The [daylight sky](../public/daylight.png) used that scene as its sole
visual reference. Both retain their embedded provenance data.

The [Spring](../public/spring.png), [Autumn](../public/autumn.png) and
[Winter](../public/winter.png) paintings were generated with OpenAI
ImageGen using the sunset artwork as reference. Summer uses the original
sunset painting with seasonal lighting. Choose Original for the earlier
lighting. Each additional active painting adds one 6 MiB texture.

Welkin’s [MIT license](../LICENSE) covers the project’s rights in the
paintings, app icon, scene captures and animations. Third-party materials
retain their own licenses.

The [README animation](images/river-day.avif) shows a full day in 16
seconds. The WebGL compositor drew 480 frames at the paintings’ original
1536 × 1024 resolution for playback at 30 fps. The clock advances from
sunset on June 29, 2026 to the following evening in UTC, with default
daylight hours and no coordinates. Time slows near sunrise and sunset.
The clouds complete one motion cycle.

The animation plays once. The README offers a [600 × 400 WebP](images/river-day.webp)
for browsers without AVIF support and a [still sunset](images/river-evening.png)
for reduced motion.

The four [README](../README.md) scenes are browser canvas captures at
240 × 160 points and 2× scale on June 29, 2026 in UTC. They use no
coordinates, the default daylight hours, Reduce Motion and motion phase
zero. Only the illustration is shown. The Mac frame and controls sit
outside these captures.

## Same sun height, different light

These browser captures use June 29, 2026 with the default 06:00–18:00
daylight schedule and motion paused. Look at the cup shadow and the
glint on the water. The pale disc on the left at 17:45 is the rising moon.

| 06:15 · Morning | 17:45 · Evening |
| --- | --- |
| ![Cool sky with light coming from the left](images/river-morning.png) | ![Sunset over the river with the shadow cast to the left](images/river-evening.png) |

## How to change the light

The base compositor uploads two paintings and one generated material map. All
three use 1536 × 1024 RGBA8 textures, totaling 18 MiB before framebuffers
and temporary allocations. The static fallback shows the original sunset.

The [material map](../src/scene/painting.ts) uses the top left of the
painting as its origin. Paint back to front, keeping the path holes for
the frame and cup handle. Read the channels in the [shader](../src/renderer/sky.frag)
as follows.

| Region | Map color | Lighting and motion boundary |
| --- | --- | --- |
| Sky | Red | The sun, moon and clouds move behind the room and ridge. The shader refines leaf and roof edges from the original pigments. |
| City | Black | Buildings and hills stay fixed. Warm panes light up separately from the walls. The bridge occludes reflected light. |
| River | Green | The banks contain the solar reflection. Retain fine ripples when suppressing the painted sunset streak. |
| Room and props | Blue | The frame, lamp, books and cup hold their positions. A separate light pool reaches the plant and desk. |
| Exposed desk | Cyan | The sun casts a moving cup shadow on bare wood. The green channel can be reused here because the river ends above the sill. |

Use the master for cloud brushwork near the horizon. The blue sky comes
from two samples of the daylight painting. Across the visible aperture,
the primary cloud sample has horizontal bounds 0.012–0.988 and the
secondary sample 0.154–0.986 in normalized texture coordinates. Leave the
margins intact when adjusting travel. Keep the vertical samples below 1
even at the lowest point of the skyline.

The [motion cycle](../src/scene/motion.ts) moves the cloud bank once
and the high wisps twice in ten minutes. At twilight, highlights from
the upper layer pass over the original horizon. Reflected glints and
star brightness use whole multiples of the same cycle to avoid a jump
at the seam. The plant and vine stay fixed against the frame.

The [solar curves](../src/scene/time.ts) control daylight, night, the
morning palette and artificial light independently. Sun height sets
exposure. Its horizontal projection distinguishes a pale dawn on the
left from a warm evening on the right. Light changes continuously as the
sun crosses the horizon. The reflection can disappear when the sun moves
away from the river. The phase and position of the moon are independent
of the painted disc. Each group of city windows has a fixed offset
based on its position in the painting. These lights and the patch of
lamplight on the desk follow solar elevation even with motion paused.

If the composition changes, update the masks, the original disc and cup
coordinates, the placement of the lamp and the samples in the
[lighting checks](../scripts/check-lighting.html). Inspect both dawn
and dusk, including the narrow spaces around the lamp and hanging vine.

## Icon

The [Welkin icon](../src-tauri/icons/welkin.svg) frames the setting sun
between two ridges. The Mac app uses `icon.icns`. The About panel and
README share `icon.png`.

To regenerate both files from the vector drawing, run these commands
from the repository root after installing dependencies.

```sh
out=$(mktemp -d)
pnpm tauri icon src-tauri/icons/welkin.svg --output "$out"
cp "$out/icon.icns" "$out/icon.png" src-tauri/icons/
```

## Holiday decorations

The [miniature tree, lantern and envelope](../src/renderer/decorations.ts)
are original drawings made from paths, gradients and transparent shadows.
The project’s MIT license covers them. They use the same 1536 × 1024
coordinates as the desk and vine. No external holiday images or fonts
are required.
