# How Welkin turns a sunset into a full day

Look at the cup. In the morning its shadow falls to the right. By evening
it points left. The cup itself stays exactly where it appears in the painting.

| 06:15 · Morning | 17:45 · Evening |
| --- | --- |
| ![Cool sky and a shadow to the right of the cup](images/river-morning.png) | ![Warm reflection on the river and a shadow to the left](images/river-evening.png) |

The sun is already in the [source painting](../public/master-02.png).
So are its reflection and the cup shadow. Moving a bright disc across a
tinted copy would give the room two light sources. Welkin first softens
those clues to the original hour, then lights the scene again in WebGL 2.
All the paintings ship with the app. The app needs no AI model at runtime.

## One frame, three inputs

1. [Scene time](../src/scene/time.ts) turns the date, local hours and optional
   coordinates into positions and lighting strengths.
2. The [painting loader](../src/scene/painting.ts) supplies the active
   illustration, a daylight sky and a map of surfaces.
3. [Motion](../src/scene/motion.ts) supplies a separate elapsed time.
   Freeze it and the sun can still set.

The [compositor](../src/renderer/compositor.ts) sends the numbers to the
graphics processor as *uniforms*, values shared across a draw. It draws
two triangles covering the window. For each point, the [fragment shader](../src/renderer/sky.frag)
samples the paintings and decides how to light that surface. Optional
particles and room decorations can add further draws.

## Where does the sky end?

| Sunset painting | Generated material map |
| --- | --- |
| ![Lamp, vines, skyline and desk framing the river](images/rendering/source.webp) | ![Surface boundaries tracing the skyline, bridge, lamp and cup](images/rendering/regions.png) |

A second canvas traces silhouettes from back to front using paths in the
painting’s 1536 × 1024 coordinate system. Look for the narrow black line
through the green river. It keeps the bridge in front of the reflection.

| Region | Map color | Lighting and motion boundary |
| --- | --- | --- |
| Sky | Red | The sun, moon and clouds move behind the room and ridge. The shader refines leaf and roof edges from the original pigments. |
| City | Black | Buildings and hills stay fixed. Warm panes light up separately from the walls. The bridge occludes reflected light. |
| River | Green | The banks contain the solar reflection. Retain fine ripples when suppressing the painted sunset streak. |
| Room and props | Blue | The frame, lamp, books and cup hold their positions. A separate light pool reaches the plant and desk. |
| Exposed desk | Cyan | The sun casts a moving cup shadow on bare wood. The green channel can be reused here because the river ends above the sill. |

In this diagnostic view, cyan carries both green and blue. Below the sill, the shader routes
green to bare wood instead of water. The blue channel still puts that
wood in the room. Fine stems would be painful to trace individually, so
the shader also checks the paint color near the two plants.

For the GPU, the same paths are painted into two channels. Red stores
sky above the ridge and river or wood below it. A gap between the ridge
and river leaves space to filter the edges without mixing the two. Green
stores the room independently. The lighting check compares every pixel
against the diagnostic map and checks the gap when paths change.

## Erase the old light, keep the texture

Follow three functions in [sky.frag](../src/renderer/sky.frag).

- **Sky.** `cleanSky` borrows a nearby patch of cloud to cover the painted
  sun. The replacement fades out at the rim so there is no hard cut.
- **River.** `river` compresses the orange highlights while keeping small
  variations in the ripples. At dusk it samples the painted streak relative
  to the new sun position. When the sun moves beyond the banks, the water
  mask cuts off the reflection.
- **Desk.** `interior` borrows grain from a lit strip of wood to cover the
  painted shadow. `cupShadow` draws a new soft shadow from the cup’s foot.
  Its horizontal direction depends on which side of the window the sun is on.

These are small repairs tailored to one viewpoint. They let the room
stay still while the light changes.

## From local time to a point on the glass

With coordinates and no manual sunrise override, SunCalc supplies solar
altitude and azimuth. Without coordinates the default sunrise and sunset
are 06:00 and 18:00. Manual hours also work with a saved location.

The view compresses the sun’s path to fit the window. In normalized
coordinates, the left edge is 0 and the right edge is 1. In the
[projection](../src/scene/time.ts), `sunX = 0.5 + 0.165 × eastWest`.
That keeps the sun near the center even as it crosses from east to west.
The window is an artistic view, so it need not face a particular compass direction.

Daylight, morning color, darkness and artificial lights have separate
curves. That’s why the two pictures at the top have similar sun heights
but different colors. The moon phase follows the date. Coordinates give
the moon its own position. Otherwise it follows an illustrative arc
shifted by its phase. See [four times of day](using-welkin.md#a-day-at-the-window).

## Moonlight on the river

The moon is a shaded sphere drawn in the sky pass. A fixed pattern of
lunar seas and crater rims stays in place as the lit edge crosses the disk.
Fine marks fade at small sizes. A little blue earthshine keeps the dark
side readable. The light stays silver near the horizon.

For a partial phase, the shader samples the illuminated part of the disk
to shape the glow. A thin crescent casts more light on its bright side.
Only a full moon has a symmetric halo. A new moon or a moon below the
horizon adds no light.

The same phase and height drive soft highlights on the roofs and sill.
A broken reflection follows the moon horizontally wherever the river
crosses its path. The water mask keeps moving light off the bridge.
The glints share the existing motion clock, so they pause with the scene.

## Why a leaf can look like a window

| Spring pixels with Original lighting | Same pixels with Spring lighting |
| --- | --- |
| ![Pale, nearly white leaves against blue sky](images/rendering/control.webp) | ![Green leaves with visible veins at the same time of day](images/rendering/vine.webp) |

Both crops use the same noon sky and Spring painting. The left is a
diagnostic combination available in the capture tool. Applying the
room’s normal correction to bright leaves washes them out. Seasonal
lighting treats green pigment on the vine separately.

Farther away, warm autumn leaves can resemble lit windows. The shader
samples a three-by-three neighborhood to find clusters of warm pigment
and checks the original sunset painting to protect bright panes. It can
then soften bright trees at night without dimming the whole city.

## Four paintings, one viewpoint

| Spring | Summer |
| --- | --- |
| ![Pink blossom along the river](images/rendering/spring.webp) | ![Green summer canopy over the rooftops](images/rendering/summer.webp) |
| **Autumn** | **Winter** |
| ![Copper foliage beside the river](images/rendering/autumn.webp) | ![Snow on the roofs and riverbanks](images/rendering/winter.webp) |

Here the clock stays at noon. Only the season changes. Summer shares the
original sunset pixels and uses seasonal shading. For the other seasons,
Welkin loads the selected variant and retains the original as a reference.
The [season change](decisions/009-seasonal-paintings.md) swaps paintings
at a frame boundary. A long crossfade would briefly show duplicate branches.

## Two clocks at noon

| Motion at 0 seconds | Motion at 150 seconds |
| --- | --- |
| ![Clouds at the start of the loop](images/rendering/clouds-0.webp) | ![Cloud edges shifted with the sun in the same position](images/rendering/clouds-150.webp) |

The sky combines two moving samples of the [daylight painting](../public/daylight.png).
The cloud bank completes one cycle in ten minutes and the high wisps
complete two. Glints and stars use whole multiples of the same cycle
so the loop can restart without a jump.

[Passing details](../src/scene/passing.ts) have a different rhythm.
After 8–20 minutes of active quiet time a bird flight, bridge traffic,
steam or a meteor can appear according to the light. Seasonal particles
use small repeated shapes. [Holiday decorations](artwork.md#holiday-decorations)
sit inside the room. Reduce Motion pauses decorative animation while
the lighting still follows the day.

## Try it yourself

After [setting up the project](../README.md#build-from-source), run
`pnpm dev` and open [the gallery](http://localhost:1420/scripts/rendering-gallery.html)
in Chrome with WebGL 2. Click a figure to save it. The [gallery source](../scripts/rendering-gallery.html)
uses June 29, 2026 UTC with no location, default daylight hours and a
fixed motion phase except in the cloud comparison. It exports a PNG
map and WebP illustrations. GPU and browser differences can affect pixels.

To try another scene, reuse the time model and motion scheduler. Start
with a fixed viewpoint, redraw the material paths and register the new
skyline, light sources and shadow anchors. Revisit the pigment tests,
especially where plants cross the sky. Update the [lighting checks](../scripts/check-lighting.html)
with sample points from the new image before comparing dawn, noon and dusk.
