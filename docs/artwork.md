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

The animation plays once. The README offers a
[600 × 400 WebP at 10 fps](images/river-day.webp)
for browsers without AVIF support and a [still sunset](images/river-evening.png)
for reduced motion.

The four [user guide](using-welkin.md#a-day-at-the-window) scenes are browser canvas captures at
240 × 160 points and 2× scale on June 29, 2026 in UTC. They use no
coordinates, the default daylight hours, Reduce Motion and motion phase
zero. Only the illustration is shown. The Mac frame and controls sit
outside these captures.

## Same sun height, different light

Compare the [morning and evening captures](rendering.md) from June 29,
2026 UTC. Both use the default daylight schedule and paused motion.
The pale disc on the left at 17:45 is the rising moon.

## How to change the light

Start with [the material map](rendering.md#where-does-the-sky-end) and
the [lighting decision](decisions/002-scene-lighting.md). The map uses
the top left of the image as its origin. Preserve the holes in the
frame and cup handle when editing paths.

Use the master for cloud brushwork near the horizon. The blue sky comes
from two samples of the daylight painting. Across the visible aperture,
the primary cloud sample has horizontal bounds 0.012–0.988 and the
secondary sample 0.154–0.986 in normalized texture coordinates. Leave the
margins intact when adjusting travel. Keep the vertical samples below 1
even at the lowest point of the skyline.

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
