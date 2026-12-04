# `src/world/trials`

The Trials' places as built: the Stone Chamber under the ruins (`houses/trials.ts` puts these pieces together) and
the split rock of the crack in the ruins behind the hall (`places/ruins.ts`). The rules across the game are the
[root AGENTS.md](../../../AGENTS.md); the world's are [`src/world/AGENTS.md`](../AGENTS.md).

The chamber as Kenneth asked for it in his review of #1130: "cave wayyyy too small, and it should be like an island
ish thing, around it are crevices/cliff off into some water wayyyy down, and ceiling should be a lot higher... both
with tall ceilings, not like an egg shell". Part 2's battleground keeps the same rules (an island over a deep drop,
very tall, its edge guarded but the drop plain).

- **One shape, read by all** (`shape.ts`): the island's reach round its middle (`islandReach`: lumps, chips and five
  crevices cut into its edge; at its front, where the way up comes down, it runs under the cavern's rock), the
  cavern's foot (`cavernReach`), the drop (`DROP`, 58 m to the water), the roof (`ROOF`, 46 m over the middle), and
  the guard (`guardReach`). The cavern's walls, the floor's slabs, the rim's stones, the guard band and the lab's rim
  walks all read it, so none can drift from another.
- **The guard is the wall's, not a fence** (`guardReach`, the invisible band `buildCavern` returns as `guard`,
  `wall.add(guard, true)` then `wall.seal()`): `GUARD_IN` (0.8 m) in from the rim, and over a crevice the nearest
  rim over ±0.09 rad, so a crevice is kept off whole. Kept to the rim as drawn, his legs were thrown past their
  ranges at a crevice's sharp notch and held on against it (`lab trials`' rim walks hold W till he stops,
  `walkTillStopped`). He stops 1.25 m short of the rim at the nearest; with the wall let go he walks off it 3 ways
  of 7 (the canary).
- `cavern.ts`: the cavern's rock (walls to `WALLS_TO`, then a vault to the roof, lumps, ridges and ledges, its front
  never pushed in at the floor, the way up's mouth opened in it), in 16 slices round the island, each cut away as the
  eye stands outside it, and the roof cut away from above; the island's top skin and its cliffs down past the water
  with scree; 84 stalactites (every sixth a crystal), 7 broken stacks standing out of the water (pointed spires read
  as teeth), 16 crystal clusters on the cliffs (clusters on the far walls read as floating shards and went), 7 far
  lamps as emissive boxes (no light: the pool is spent), the water a dark emissive plane with three sets of soft
  glints (soft slivers: hard points read as confetti) and two layers of haze down the drop. Colour is the vertices'
  (strata, recesses), over the `rock` map's relief alone.
- `crack.ts`: the crack's rock face, two blocks of rock split top to bottom along a zigzag, a hand's breadth at its
  head and a man's shoulders at its foot, flat-shaded, coloured by vertex (darker into the split and at its foot), in
  its own material (`faceRock` in ruins.ts: granite's relief, no colour map, which read flat and dark). At a vertex
  colour of 0.95 it was white in the sun; 0.24 now. The old crack was two boulders and a capstone over a black
  triangle (Kenneth: not a real crack). Broken columns (`brokenShaft`) frame it.
- `flags.ts`: the island's floor, broken flagstones on a jittered grid (Voronoi slabs, dark gaps, some gone, cracked
  or chipped, tilted a little), each slab's grey and tint its own; the floor read as pale tiles when the slabs were
  even and light.
- `stone.ts`: the Waking Stone floating over its broken pedestal (bobbing `BODY.bob` over `BODY.bobFor` s), jagged
  veined granite whose veins' glow and the weave over it breathe at `CHAMBER.pulse` (0.22 a second), two slow rings
  of light with a bead each, nine shards, a rune swirl on the pedestal (`runeCircle` at 512: at 1024 it was 5.3 MB
  with its levels for a ring seen at most 300 px across), and the shaft of light down onto it. The glow's lights stand
  low (by its foot and before it): over it they blew it out white.
- **Lights: 10 point lights, 2 casting** (the shaft's key from 26 m up, and one over the stone), the rest the stone's
  glow and foot, four crystal clusters and two lanterns at the back rim. The far lamps are emissive alone.
- **Costs** (`lab trials`' cost lines, the engine's frame at 1920 by 1080): through his eyes at the way in 79 draws,
  106k triangles; over his shoulder at the rim 60 draws, 221k triangles. Nothing compiles going in (0 pipelines
  made). Frames on this PC are capped by its display (16.4 ms); phones not measured.
