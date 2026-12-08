# `tools/icons`

The skill icons' tool (`README.md`): `sheet` shows every class's icons at a slot's size, `check` measures each one's fit in the round touch buttons, and `add` makes an original into an icon. `keys` draws each class's default keys for the README from the class's data (run it again when a class's keys, skills or icons change). What a new icon must match is the Skill icons gotcha in `src/ui/skillArt/AGENTS.md`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- Judge a candidate in its place before adding it: `sheet --try <impl>=<picture>`.
- **An original may be transparent, though it looks white**: Kenneth's Hollow Star (`.tmp/icon-art/hollowStar-original.webp`, kept: it can't be made again) was taken for a picture on white, as every viewer showed it, and is 95% see-through. With its alpha dropped as Pillow drops it, its hidden colours came through (black, and specks of pure blue between its wisps), so `readRgb` lays a picture over black first: read its alpha before treating a ground as white. Every committed icon is opaque and reads as before.
- `add` pads a picture exactly on a black background; an original with anything round its subject needs painting again, not cropping.
- **Node since #975** (it was Python with Pillow and numpy), ported line by line. Pillow's LANCZOS is `resample.mjs`,
  its C ported (22-bit fixed-point weights, rows then columns, a byte after each pass): the key diagrams' icons, shrunk
  from the WebPs, come out equal in every byte to the ones Pillow drew in `docs/screenshots` (2026-11-29). `fit.mjs`
  sums light in 32-bit floats as numpy did, and `check`'s numbers read as before (Twin Fangs 10.3%, Raise Shield 10%
  cut). The WebP is coded by libwebp at Pillow's `method=6` (`tools/webp.mjs`): an icon made again from its original
  (`add --out`, from `.tmp/icon-art`) is the committed file byte for byte (blink, piercingShot, nockShot, arrowRain,
  fanShot). Coded by Skia's (`@napi-rs/canvas`, a quality alone) it was 3 to 6% larger. What still differs: the
  diagrams' and the sheet's text is Arial, where Pillow's default font was Aileron (a little narrower: a note can wrap
  a word sooner), its shapes smoothed where Pillow's weren't.
