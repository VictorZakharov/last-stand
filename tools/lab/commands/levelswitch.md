# Switching quality in play

Run `npm run lab -- levelswitch --boot low --stops low,high,low,high --timed` on desktop WebGPU.
The first climb to High is the important one. A second climb can reuse pipelines made during the first.
At a pixel ratio of 1 with a fine pointer, expect zero new scene pipelines and zero missing draws.
At other pixel ratios a change in sample count can require new pipelines.

The longest frame includes the call that changes the preset. The total time includes six frames
after the switch settles. Timing skips screenshots because capturing them gives the driver extra
time to compile. Omit `--timed` to see the first and fourth frames on a standard-density display.

- Add `--canary` at 1× to force the other shaders after warm-up. The check must detect new pipeline requests.
- Use `--webgl2` to time the fallback renderer. Its programs, linked aside, are counted as pipelines are.
- For the separate dense-screen test use `--boot verylow --stops verylow,high --screen 1280x720@3 --canary`.
  It forces a switch before direct rendering is ready and must detect missing draws.
