# 009 · Seasonal paintings

Accepted · 13 December 2026

The room should remain recognizable as the year changes. Tinting one
image cannot add snowy rooftops or flowering trees. Crossfading complete
paintings can double fine branches and furniture.

Resolve the scene’s local date when sampling the sky. Northern seasons
start on March 1, June 1, September 1 and December 1. Rotate by six months
in the south. Use saved latitude or the explicit hemisphere override.
Use North at the equator or without latitude. No new location query is
needed. Existing profiles retain Original.

Keep the original sunset texture as the reference for warm windows.
Summer reuses its pixels. Decode only the selected alternative, discard
late results and swap at a frame boundary. Fall back to Original on
failure. This costs one extra 1536 × 1024 RGBA texture while active.
Daytime highlights and clustered warm foliage use separate shading so
seasonal colors stay distinct from lit windows.
