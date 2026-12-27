# Ranger leather at Very Low

Run `npm run lab -- bracercost --screen 1920x1080@1` and repeat with `--view third` and `--view top`.
The default view looks through the ranger’s eyes. Compare repeated runs on the same device at the same resolution.

The ranger's bracers share leather with other accessories. The reduced version keeps the geometry and base colour
and removes the colour, normal and roughness maps of that hide for the measurement only. This tests the whole
material family. A saving cannot be attributed to just the wrists.

The game clock stays still. Before timing, the changed pixels must exceed twice the drift between the two
full-detail frames. With `--canary` both sides use the same maps and the check must catch that.
Each round alternates the order of the two versions. The unchanged control estimates noise. The reported FPS
is reciprocal median GPU time or fenced render throughput where timestamps are unavailable. It excludes game
simulation and the display cap. Check actual play and visual quality before reducing detail for players.
