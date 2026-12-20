# Rendering performance

## When Welkin draws

Clouds, glints and stars share a ten-minute cycle. The drawing timer
waits 67 ms between animated frames or 250 ms on battery. Reduce Motion
and idle pause this cycle and keep live lighting on minute boundaries.
A fixed preview with motion paused needs no drawing timer. A hidden
document or lost context stops drawing and polling. On return, the
renderer samples the current time and skips missed frames.

On Mac the scene requests battery, idle and full window occlusion flags
every 15 seconds while active. macOS provides an aggregate inactivity
duration. After five minutes the scene counts as idle. While idle or
fully covered, it checks for a return every three seconds. Reported
occlusion stops drawing. No input events are collected. A failed query
keeps the previous flags. Before the first successful sample the default
is active on external power. A WebKit reveal clears stale occlusion.

The Mac window also sends [lifecycle hints](decisions/005-lifecycle.md).
An occlusion change requests a fresh snapshot. Waking or adjusting the
system clock or zone also invalidates the sky and refreshes the clock.
These hints can arrive before or after the browser visibility event.
The hidden document stays suspended until WebKit reports it visible.

## Texture storage

The [compositor](../src/renderer/compositor.ts) uploads two 1536 × 1024
RGBA8 paintings at 6 MiB each. The RG8 material map adds 3 MiB. Base
storage is 15 MiB, or 21 MiB with Spring, Autumn or Winter active.
These estimates exclude decorations, staging, driver allocations,
decoded images, framebuffers and WebKit overhead. The smaller map saves
3 MiB of texture storage relative to 1.0 at the same resolution. Whole-app
memory depends on the device and must be measured separately.

## Desktop comparison

Six pairs of benchmark runs compared the 1.0 baseline with the 1.1
candidate (`2d5f1f9`) on an Apple silicon Mac running macOS 27.2.1.
Both used AC power and a 960 × 640 drawing buffer. The builds took turns
going first. One interrupted visibility sequence per build was repeated.

| Metric | 1.0 median (range) | 1.1 median (range) |
| --- | ---: | ---: |
| Animated draws per second | 14.382 (14.369–14.392) | 14.371 (14.258–14.388) |
| CPU submission per animated draw, ms | 0.320 (0.289–0.445) | 0.322 (0.281–0.528) |
| Draws while hidden for about 15 seconds | 0 (0–0) | 0 (0–0) |
| Draws per second after reveal | 14.295 (14.287–14.419) | 14.295 (14.289–14.303) |

Each run reports its mean CPU submission time. The GPU can still be
working after the CPU returns. The median change within pairs was
+0.008 ms per draw, with changes in both directions.

The combined footprint of the app and three WebKit helpers was higher
for 1.1 at six seconds (median 324.9 vs 314.8 MiB). After reveal, the
medians were 311.6 and 310.8 MiB respectively. Summing processes can
count shared pages twice. These trials do not establish whole-app
memory savings, battery life or behavior after waking from sleep.

## Desktop benchmark

On macOS, close other Welkin instances and run the opt-in release build.

```sh
VITE_BENCHMARK=1 pnpm tauri build --no-bundle --features benchmark
src-tauri/target/release/welkin
```

Keep the window visible. The benchmark ignores the idle flag and still
honors Reduce Motion, battery and occlusion. It requests nine seconds of animation
and nine of stillness, hides at 18 seconds and restores at 33 seconds.
Quit after the final report at about 42 seconds. Visibility events split
the samples. Check for unexpected occlusion and note whether Reduce Motion
was enabled. Keep the same display scale when comparing runs.

Reports count draw submissions, elapsed time, CPU submission duration and
base texture bytes. These exclude GPU execution time and framebuffer storage.
Use Activity Monitor to inspect the app and WebKit processes separately.
Rebuild without the environment flag and feature for regular use.

Compare several trials under the same conditions. Use the actual
`hidden` and `visible` events for the boundaries. The native and web
clocks start at different times, so `end-static` can fall inside the
hidden interval. Add the elapsed times and draw counts of any pieces
of that interval. Discard interrupted trials with additional visibility
changes. A still interval may include the minute update.

Save each trial's complete standard output separately. Run three or more
trials per build under the same power, display and visibility conditions.

```sh
python3 scripts/summarize_benchmark.py trial-1.log trial-2.log trial-3.log
```

The summary shows medians and ranges. It rejects incomplete visibility
sequences and flags draws reported during the hidden interval. Keep a
locked or sleeping display separate from a visible trial. A zero draw
count throughout an obscured session cannot establish the visible rate.
For a workday check use the ordinary app with the benchmark disabled.
Record host and WebKit memory separately after startup settles, after
repeatedly using Settings and after wake. Track display, idle and power
transitions with their timestamps. Compare the same scene size and motion
preference. Keep synthetic timer and visibility tests separate from device
observations.

## Fixed-scene comparison

Run `pnpm dev`, open [the scene timing page](../scripts/profile-scenes.html)
at `/scripts/profile-scenes.html` on the local server and start the trials.
Use the same browser, graphics backend, display, power and thermal conditions.
Discard interrupted runs. This page is separate from the desktop build.

Each of five trials per scene warms up for ten frames and samples 60 more
at a fixed backing size. The inputs are synthetic. They cover an original
daylight scene, winter particles with a full moon over the river,
spring particles with birds, and a quarter moon in autumn. Each uses a fixed sky and a repeatable motion
sequence. The output includes the active texture estimate and median and
95th-percentile wall time from draw submission through a blocking pixel read.

Readback forces synchronization and includes browser and transfer overhead.
Compare like runs only. These numbers cannot measure GPU execution alone,
normal presentation cadence, desktop memory or battery life.
