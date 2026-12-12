# River window artwork

Two original paintings were generated with OpenAI ImageGen for Welkin.
The [sunset scene](../public/master-02.png) was generated from a text
description. The [daylight sky](../public/daylight.png) was generated
using that painting as the sole visual reference. Both files retain
their embedded provenance data. Artwork licensing is pending and
separate from the planned code license.

The compositor samples both paintings without overwriting the sources.
Coordinates for the opening, river and lamp pool use the sunset
painting's 1536 × 1024 space. A shader separates the warm window lights,
adds moving celestial bodies and stars, and mixes sky colors using solar
elevation. If the base composition changes, update these regions and
inspect the horizon, sun, plant and lamp edges at noon and midnight.

The application icon is an original vector drawing. Generate the macOS
and PNG variants from `src-tauri/icons/window.svg` with `pnpm tauri icon`
in a temporary output directory and copy the two icon files back.
