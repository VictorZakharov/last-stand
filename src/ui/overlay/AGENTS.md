# `src/ui/overlay`

The world's overlays, drawn by the renderer over the finished frame: `layer.ts` (the labels and their one instanced draw), `atlas.ts` (the texture they're painted into), `paint.ts` (painting them with the canvas as the page's CSS drew them), `bars.ts` (the health bars and gauges' art), `outline.ts` (an outline round one foe or seat).

The rules across the game are the [root AGENTS.md](../../../AGENTS.md).

## Gotchas

- `atlasSize.ts` keeps shelf growth separate from the current display scale. A missed shelf at 2048 used to force a 4096 atlas and later double a 3072 atlas too. Grow for the missing shelf in 512 px steps, including its gutter. Capacity for moving retained labels stays temporary. See `tools/lab/test/atlasSize.test.mjs`.

- **What follows the world is drawn by the engine over its graded frame, not on the page** (`ui/overlay`; three's canvas, which drew it before, is gone with three's renderer, #973): damage numbers and floating words, the foes' bars and names, the props' gauges, the dummies' meters, the floor's item names, the partners' tags and a downed partner's marker. Each is a `Label`, painted with the canvas into one atlas when what it shows changes (`Label.show`, its art from `overlay/bars.ts` or `textArt`) and placed every frame (`anchorLabel` / `floatText` in `ui/floaters.ts`, or a module's own `onLayout` hook), and all of them are one instanced draw over the finished frame (`overFrame.labels` in `core/renderer.ts`, handed to the engine: `engine/overlay.ts`, Bulwark's `gpu/overlay.rs`). They're placed by the camera's matrices before the frame is drawn, so `updateCamera` refreshes them as it ends (only the frame's drawing did: placed with the camera's turn of the frame before, the dummies' meters were up to 1442 px off them as a view switch glided round; `lab ui --states views`). Nothing in the scene hides a label, so one that names a thing (a foe's bar, a dummy's meter: `anchorLabel`'s `hides`) hides itself when the line from the camera to it passes through a prop's column (`behindProp` in `ui/floaters.ts`, against the biome's obstacles: the props round the thing and round the camera don't count, a prop round the hero being dissolved); a partner's tag shows through, to find them by (#288: the dummies' names showed through an obelisk; `lab ui --states behindProps`). A dummy's meter also hides where a hero nearer the camera covers it on the screen (`anchorLabel`'s `underHeroes`, `behindHero`: its box against his outline, his joints' each 0.15 m round and his head's top 0.3 m over its joint, what he holds left out; from play, "dummy labels appear on top of the character, they should hide": hung down from over the dummy, it lay over the mage's hood). A column of a fixed width left his sleeve and robe out close to the camera; the corners of a box round his meshes stood higher than his hood seen from above. Not a foe's bar: a foe ahead of the hero shows over his head from the camera behind him, and a fight would lose its bars. `lab ui --states behindProps` stands the hero before each dummy, the camera behind him zoomed in at each end of mouse look's pitch (from above, or at the default pitch, a meter always stood over him), and holds the meter hidden over his outline (his vertices as drawn) and shown clear of it. Floating texts are capped at `MAX_FLOATS`, the oldest going. A label's art is in px of the UI's reference layout, drawn at the UI's scale (`Label.sizedBy`: the HUD's, or the lobby's for the floor's names), so it is the same share of any screen, and its pixels go with the square of the canvas's pixels per px of its art (the canvas's ratio times that scale), so the atlas grows with it (`SIDE_PER_RATIO` in `overlay/atlas.ts`: 2048 px square at 1, 3072 at 2, 4608 at 3), doubled once when what's shown fills it with nothing to give back (`roomier`: a guide page's words at a ratio of 1 took more than 2048 px, `lab ui --states guideHeroes`; 16 MB on the GPU become 64, and never more: at 8192 it would be 256), a slot given back is taken by the next label of its height it holds (kept for its own width alone, a fight's numbers of every width left it full of slots nothing new fitted: at 2, a heavy fight's 250 numbers left 56 with no slot, which aren't drawn), and a change of ratio empties it for every label to be painted again (`restartAtlas` in `overlay/layer.ts`); a full one with a quarter of it given back is packed again the same way (a repaint of every label shown, 20 to 80 ms at 3: it shouldn't happen). The perf report says how much of it is used. Measure with floating numbers a frame at each ratio (`--screen`): the labels with no slot, the use, the repacks. A label that finds no slot asks again each frame it's shown (`Label.paint` marks it painted only once it has one): marked painted all the same, a partner's tag that found the atlas full of a fight's numbers wasn't drawn until its art changed, its bar a step down ("name tags sometimes appear, then disappear"); `npm run lab -- labels` fills the atlas, gives a few slots back and holds the tag to being drawn in 3 frames (main: never). A label the pointer picks (`Label.pickable`, `labelAt`: the floor's names) is picked where it was last drawn, and only with the canvas itself under the pointer. As page elements moved every frame, they repainted what lay round them, and in Chrome on Windows (154 at least: ANGLE on Direct3D 11) a repaint that needs a Skia program not yet built holds up Chrome's GPU process, the game's canvas with it, for 1 to 4 s: the dummies' meters moving as the camera followed the hero froze the lobby every few seconds while the hero walked (a 20 s walk built 5 Skia programs in 4.9 s; on layers of their own, `will-change: transform`, 1 in 4 ms; in WebGL, none). Anything else on the page that must move every frame goes on a layer of its own. The perf report's `compiled after load` counts three.js's programs alone, not Chrome's for the page: measure with a Chrome trace of the walk (Skia's `driver_link_program`, inside `RasterDecoderImpl` on the GPU process's main thread), in Chrome itself (the lab's Chromium 149 never showed it): `npm run stalls` plays the game in the installed Chrome on a fresh profile and lists each stall with the programs built in it, the longest tasks through it and what the page changed just before (`--url` for production or a preview, `--headed`, `--links`). Look at the machine first: 1.4 to 1.9 s stalls in the owner's Chrome went away with a reinstall of the GPU driver, and the measures above were taken on that machine, perhaps already in that state; another agent's browser on the same GPU is in no trace of this one.
- **Digits on their line** (`paint.ts`): the body face's own digits are old-style, rising and dropping along a row of numbers, and a canvas takes no `font-variant-numeric`. The labels paint the body face in a twin with lining digits on (`FontFace.featureSettings`), named first in the stack once loaded. Read its rules from the page's shared CORS stylesheet (`scripts/AGENTS.md`). The display face's digits are lining already. `npm run lab -- ui` holds each label font's digits to a line in every state.
- **An outline round a foe or a seat** (`ui/overlay/outline.ts`, Quarry Mark's preview, white round the seat E
  would sit the hero on): what's outlined is a list of targets, each an object, one instance of an instanced mesh
  (a stone among the boulders, a drum among the drums), or a foe its kind's crowd draws, named by its id
  (`crowd`: `foeOutline` in `combat/skills/targetOutline.ts` gives a foe's, its rig's meshes where it has one). Given the same list each frame, nothing is made again. the foe's solid meshes drawn white into a mask of their own (a cut-out is drawn whole, the engine's mask having no alpha test where three's kept it, so a leaf card is outlined as a box; glows and particles hidden), and the mask's edge drawn over the finished frame within the foe's box on the screen, under the world's labels and in front of everything else. It's a render of the foe alone, never of the scene with a layer: that would see none of the scene's lights, and every lit material would look for its program again the next frame. Nothing is compiled for it at load or in play: the engine makes its pipelines as it starts, so `compileOutline` and `warmOutline` (still called from `game/warmup.ts`) are empty, and `compileOutlineAhead`, which compiled three's masks beside the frames, is gone.
- **The outline is the engine's, in four styles** (`engine/outlined.ts`, Bulwark's `outline_style`, `outline_node`,
  `outline_instances`; #1500, from the owner: "it should natively outline objects, enemies, heroes or anything, with
  configurable params like thickness, color, opacity etc"): a style is a colour, an opacity, a line's and a glow's
  width in pixels, and a thing is outlined by naming its node, its records or a crowd's instances with a style. The
  game's are the selection (a skill's targets, a ping, a seat), the shooters seen through the mist and the hidden
  partners (`STYLE` in `ui/overlay/outline.ts`), each drawn at once: one outline a frame, the shooters' warning gave
  way to a skill's aim. A foe its kind's crowd draws is outlined by its instance there, never a rig borrowed for it
  (`crowdMembers`): the kept crowd packed in Rust flags it (`SC_OUTLINE_SHIFT` in `entities/swarmCoreBridge.ts`)
  and lists its kind's outlined instances (`kind_outlined_*`), and one pushed by the page is listed as it's pushed
  (`outlineInstance` in `entities/models/swarmBank.ts`). Borrowed each frame, 30 rigs a frame drew 48 targets whole.
- **Party members hidden from the camera are outlined through what hides them** (`partyOutline.ts`, from Victor and the owner: friends "in outline... like Left 4 Dead"; the Settings' Outline hidden partners, the cookie `last-stand-party-outline`, and `partyOutline` in `data/quality.ts`): a style of the engine's own (`STYLE.party`), drawn beside a skill's targets and the shooters' warning. Each frame each remote partner's head, chest and hips are tried against the camera with the biome's props and live foes in a single pass (`sight.ts`, one foe grid query per partner); hidden at 2 of 3 points, shown again at none, held at least 0.5 s between changes and faded over 0.2 s (nothing may flash faster than 1.5 times a second), fainter past 30 m to 0.45 at 70 m. The engine's mask draws a flagged mesh whatever stands before it, so nothing is drawn twice and no pipeline is new. **Limits:** the engine has four styles a frame, so one hidden partner is outlined in his cloth's colour (lifted toward white) and several hidden at once share a pale one (their name tags, which show through, carry each colour); it is a line and a faint glow, with no fill. Only what the biome keeps among its obstacles and its live foes hides a partner: a wall or building outside them isn't found. A fill and a depth test would need Bulwark (`gpu/outline.rs`). `lab coop --scenarios outline` (`--pictures`, `--canary`) stands a partner beside, then behind a prop, then with the setting off, and reads each game's outline and what it handed the engine (`outlineSent`). `outline-battle` checks all three views with 72 attacking foes. Allow both the hold and fade after a camera cut.
- **A full atlas is packed again by moving its pixels on the GPU** (`moveLabels` in `layer.ts`, Bulwark's
  `overlay_repack`): each label painted takes a slot of the emptied packing, and the engine makes a fresh atlas and
  copies each one's pixels to its new place; only a label with none is painted again, and a new ratio still empties
  it for all to be painted. A label painted before the fonts last loaded is moved too, its old pixels drawn till it's
  painted again in its turn, as before the pack (`REPACK_STALE`): left out, it was drawn blank till then. Any face
  loaded makes every label stale, pictures that use no font too, and a guide page that loaded one and packed a full
  atlas drew 54 labels blank, its gold edge among them (`lab ui --states guideFontRepack`: 10.8% of the guide's box
  for two frames, 0.00% now; its canary moves only the fresh ones). A panel whose text moved writes its
  look again (`Label.moves`: its picture's corners in the atlas), and the panels' pass keys the atlas by its own
  number (by its side, they read the old texture after a repack at the same side). Painted again, a repack was a
  frame of 20 to 40 ms (90 texts painted, 10 to 13 ms, and sent, 17 to 22 ms); moved, the guide's worst frames are 10
  to 14 ms, none from a repack. `lab guidewalk` packs a still page again and holds its frame to the one before, 0
  pixels apart (`guideRepack.ts`; `--canary=moved` copies from 2 px beside each label, `--canary=repaint` paints them
  as before). Tried and out before it: a shelf emptied as its last label goes (the guide's long-lived words pin nearly every shelf: 9 repacks), shelves
  kept apart by the screen or scrolling page a label is in (each pool's own shelves of each height ran the rows out:
  82), and emptying only the shelves mostly given back (13, and a page's words blank once), and the painted bytes
  uploaded in place of the copy (`getImageData`, premultiplied, Bulwark's `writeTexture`: 476 ms of `sendPainted`
  over the walk against the copy's 217 to 230, `getImageData` alone 353, as it rasterizes the canvas's pending text
  and divides its alpha out).
- **A repack's atlas is sized for what's moved into it** (`clearAtlas`'s `holds`): the ratio's side, or larger where the
  labels moved would fill over `REPACK_LIVE` of it, until it's next emptied. A window taken from a phone's screen to a
  desktop's packed at the desktop's side what was still painted at the phone's: what found no room was drawn blank
  till the rest were painted again, 8 a frame (`lab decor` on its way back from a phone's screen; `lab labels`: 702 of
  1,071 labels). Sized by the finest label alone, one left at a phone's ratio would keep a phone's atlas.
- **A dev build's "the label atlas is full" ends with what holds it** (`ATLAS_HELD`: the slots by size, their share
  and one label of each, `Label.about`): read that before looking for the label refused, which is seldom the cause.
- **What no slot was placed in is the engine's to keep a still picture of shapes in** (`freeParts`, told in `sendPainted` before the
  frame's paints: the large map's tiles, `docs/agents/village-map.md`): the shelves' ends and the rows under them. It's cleared as a
  slot comes there, so nothing here asks whether it's in use.
- **Every slot has clear pixels on its four sides** (`GUTTER` in `atlas.ts`), those along the atlas's own edges too: a
  picture there was sampled past its edge with its own row again, and the guide's tabs had a top edge up to 22 levels
  lighter wherever a repack put them there (`lab guidewalk --still`).
- **Retry the world's rows once when a paint requests a repack** (`layoutWorldRows`). In co-op the 74 by 57
  Idle header could be the first paint that needed a new shelf. Waiting for the next frame left just its life bar.
  Rebuild all the rows together since packing again can move their texture coordinates.
- **A nearly full atlas is packed again before a text is refused** (`NEAR_FULL` in `atlas.ts`: under a tenth of its
  side left below the last shelf, with the repack's spare area given back). Packed again only once a slot was
  refused (`full`), the text refused was drawn blank for a frame: Create room's first text after the guide walked
  the atlas to its end. The kit's paint budget counts only a text the atlas refused as missed (`Label.refused`).
- **A pack that frees nothing grows the atlas** (`packedAsIs` in `atlas.ts`, #1257): a shelf holds one height, and a
  pack keeps every height's shelves, so a label that finds no room just after one (nothing given back since) won't
  find it after the next. Its little live area read it crowded all the same, and with the minimap's pictures shown
  (#1255) the village map's four pictures, a 1024 shelf, were packed for every frame unchanged and never drawn:
  the map opened as its names alone ("Mini Map in Village Fails to Open"). Now it's grown, as one too small is. A
  label taller than the tallest slot (`TALLEST_SLOT`, 1024) is never drawn: a tall picture is painted at most that
  tall and drawn stretched (the map's panels, `villageMapSheet.ts`: 1029 px at a phone's ratio 3, 1901 at a 4K
  screen at 100%). `lab ui --states villageMap` reads its parchment off the frame.
- **Asking for the atlas as it is changes nothing over the world** (`overlayAtlas` in `engine/overlay.ts`, asked by
  `atlasReady` before each paint, move and the minimap's arrows): it marks a change (`engine/frameChanged.ts`) and
  calls the engine only when the side or the engine changed. Marked every time, a paused frame whose label asked for
  it was drawn over the kept scene, never left as drawn: the minimap's arrows' sheet, too tall for any slot at the
  lab's phone's ratio of 9.19 (1,276 px), asked every frame, and `lab profile --device phone` caught none of its
  paused frames left as drawn ("drawn over the kept scene: the atlas made", #1229). The sheet is painted at most the
  tallest slot fine now (`ARROW_PAINT_FINEST` in `minimapGpu.ts`), drawn a little soft past it.
- **A strip of digits is a phone's long frame** (`glyphs.ts`: a number is made of its style's digits, painted once):
  laid out, painted and copied to the GPU in the frame its first number shows, it was 29 ms of the page's work with
  the CPU slowed 4 times (24 of them the copy, where the canvas's pending text is drawn). So the ones a hero shows are
  readied in the lobby (`readyDigits`, `combat/numbersAhead.ts`). A strip is told by its shadows too: by its face,
  size and colour alone, Very low's thin rim and the other levels' soft one shared whichever was painted first.
- **A large picture is painted on a canvas of its own** (`ALONE` in `atlasRows.ts`, 0.1 MP or more), let go as it's
  sent: on its shelf's row, as wide as the shelf is filled, half a megapixel of a hero's scene had 5 copied, 25 to 50 ms
  of its frame.
- **An atlas grown for a screen is given back** (`shrinkAtlas` in `atlas.ts`): the guide's is, once its pages are let go.
- **Labels painted in a frame are sent a row at a time** (`atlasRows.ts`, `sendPainted` before the engine's frame):
  each painted at its slot's place on its shelf's canvas and each run of adjacent slots sent in one copy.
  Keep ordinary rows and all WebGL2 rows CPU-backed (`willReadFrequently`). On WebGPU the minimap and compass
  use `picture`'s `'stream'` option so the browser can copy a frequently repainted row directly on the GPU.
  Flush pending spans before replacing a canvas and keep that preference when the row grows. Check turning with
  `lab perf --village --view third --spin --profile=sendPainted` and the pictures with `lab minimap --ab`.
  A label a copy, a guide page's 950 words were
  2 to 3 s of copies over a walk through its pages. A label is clipped to its slot and its gutter cleared as it's
  painted (art past its slot landed in its neighbour's, marks above the guide's headings). A run is read where it
  was painted (`overlayPaint`'s `fromX`, Bulwark ac5f7fd): copied first to a canvas's top left, each run was drawn
  twice on the CPU, 267 ms of `drawImage` in wave 36's profiled run (`lab perf voidLance --wave 36 --throttle 4
  --profile`); read in place the browser's copy took 131 ms more, `sendRow` 588 ms to 432. (Sent whole from the
  row's canvas before the engine took an origin, its copy cost as much as the copy saved.) Each word
  measured is kept by its font (`measure` in `paint.ts`, cleared as a font loads).
