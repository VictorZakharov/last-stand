# The castle

A walled castle of about 33,000 dressed stones, its keep's ground floor a vaulted hall the hero walks into, all
made in code from seeds as its room is first built and drawn by Bulwark's virtual geometry
(`docs/agents/clusters.md`): a demonstration that the game's own meshes can run to a billion triangles and more
without the frame paying for them. Read this before changing the castle's files or making another place like it.
Paths are from the repo root.

## Where it is

- **The room**: `src/data/houses/castle.ts` (its sizes, its seed, the way back to the village), built by
  `src/world/houses/castle.ts`, which loads `src/world/castleRoom.ts` only when the room is entered (`later`; kept
  out of the boot bundle and out of the room-builder worker's glob).
- **The way in**: `src/game/castleGo.ts`. `?go=castle`, any PR preview (`pr-N.ls.wellscoped.dev`) or a dev build
  enters it one second after the lobby is ready. Production never does. The ring by the gate leads back.
- **The stones' shapes**: `src/world/castlePieces.ts`. **Where they lie**: `src/world/castleLayout.ts`. **Made in
  workers**: `src/world/castleStones.ts` with `castleStones.worker.ts`.

## How it works

- **Twelve kinds of stone, each placed thousands of times**: six wall stones of three lengths, two tower stones, a
  merlon and three boulders. A placed stone is an instance: its kind, its place, its turn and its tint (lightness
  and warmth). Its body behind the stones is a plain core (boxes and cylinders) that no one sees.
- **A dressed stone** is a box with its arrises barely rounded. Its face is worked as a mason's are: the tool's lines
  6 mm apart, wandering, breaking off and worn away in patches; pits; spalls broken out of the arrises, each tapering
  to points. **A boulder** is a ball split along a few planes and weathered.
- **Triangles only where they're seen**:
  - A wall or tower stone (`open`) has no back. Its top, bottom and ends are fine only in the 3 cm behind its face
    that a joint shows.
  - The rows of a dressed stone are set per axis, in metres: 2 mm across the tool's lines and 6 mm along them. A
    merlon, seen from no nearer than the wall walk, has coarser rows (`rows`).
  - Each kind is then simplified to 0.1 mm (`FINEST` in the worker): what's kept is what the surface needs. About
    half the rows survive.
- **Made in workers**: 2 to 4 module workers make the kinds' meshes and their levels of clusters
  (`engine/clusterLevels.ts`, allowed in `scripts/workerImports/entries.mjs`). They hand them to the engine as made
  (`drawAsClusters(mesh, { alone: true, given })`), so the page's thread does no geometry work.
- **Drawn alone as clusters**: the stones are never drawn as records, not even for shadows. They cast the sun's by
  the engine's clusters and no lamp's.
- **Collisions**: the room's wall (`world/wall.ts`) is radial. It holds only the outer edge. The walls, towers, keep
  and boulders are `obstacles` circles.
- **Light**: its own sun from the front left, raking across the front's stones as he comes to the gate (the morning
  look's sun stood behind the castle, which left every stone's dressing flat). Ten torches, two casting, as every
  place has.

## The keep's hall

- **Its walls**: `src/world/castleKeep.ts` lays the keep, 2 m walls round a hall 16 m square: a door in its front, a
  window in each bay of each face but the door's, their reveals splayed into the hall, sills and lintels of whole
  stones through the wall. What's over the hall (`top`) is left out from above while he's in it (`cutAway`).
- **Its vault**: `src/world/castleVault.ts`: nine bays of rib vaults, crowning at 7.7 m, on four free columns and
  engaged half-columns along the walls and in the corners (plinth, torus, drums round a core, necking ring, cushion
  capital, abacus), every arch one pointed profile, its stones tilted along it; the webs a domed limewash mesh
  (`vaultAt`). New stone shapes in `castlePieces.ts`: `drum` (a box bent round an axis) and `cushion`.
- **Its light**: the room's `skylight` (`castleHall.ts`): the volume round the keep, its stones, cores and the webs'
  fill as boxes, baked once by the engine's diffuse bake (`engine/skylight.ts`, `bake_diffuse`): within it the
  bake stands for the sky's fill, so the hall is lit by its door and windows and the sunlit floor's light sent on.
  The eye opens in the dark (`set_dark_adaptation`, `EYE`). The sun comes from the front, so it reaches the
  floor through the door and the front windows: 2 m reveals stop it at a slant.
- **References**: `.tmp/castle/hallrefs.md` is the Codex brief (four views: from the door, toward it, the vault, a
  column); `lab castle` pictures the same views.

## Cost (4070 Ti, 1080p, High; `npm run lab -- castle`)

- 32,855 stones of 57 kinds, 1.34 million unique triangles, 0.33 billion at the finest of 1.04 billion placed;
  11,900 clusters.
- 75% of the placed triangles face out where they can be seen (a wall stone's face, a boulder above the ground).
  Before the waste was cut, it was 20% of 1.19 billion.
- GPU for the stones, from 0.7 ms overhead to 1.7 ms with a wall filling the screen at 1.2 m.
- Made in about 3 s of workers' time on the first entry; 0 ms on the page's thread to hand them over.

## Try it and measure it

- `npm run lab -- castle` builds the room and reports the stones, triangles, seen share and build times. It walks
  through the gate and into the wall, both of which must hold, then times six views with and without the stones.
  `--canary` hides the stones, so every view must fail.
- On a PR preview, open the address: the castle comes up by itself.

## How it went wrong

- **Pillows**: the first stones were rounded 3 cm and smooth. Real ashlar is crisp with worked faces
  (`out/refs`-style references made with Codex: wall close-up, gate, panorama, tower top, boulders).
- **Triangles for the count**: the first stones spent 80% of their triangles on faces buried in the wall (backs,
  tops and bottoms at the face's density). The owner's rule: detail must justify its triangles. Count what's seen
  (the lab does) before adding more.
- **Melted chips**: arris breaks made from smooth noise looked like dripping wax. Square-cut ones looked like
  slots. Spalls taper to points at both ends.
- **The radial wall**: a keep in the middle pulled the hero to its face from the gate. Obstacles hold the inside.
- **Lights**: a place must have ten point lights, two casting (the arena's check), or the page refuses it.
- **The cold hall**: a quarter of the hall's shade was the sky's blue, mirrored by every stone though under the
  keep's roof (Bulwark mirrored the sky's two halves everywhere; since 1a100da, within the bake's volume, the light
  baked round a surface). Its shade's red over blue went from 1.09 to 1.48 (the references: 1.55). Found by baking
  with the sun alone, the sky alone and neither, then the frame's fill and mirrors out in turn: a test that dyes the
  bake's stone red shows where its light sent on lands.
- **The weak bounce**: the bake sent on half the light a wall cell had (its first bounce averaged over the whole
  sphere, half its rays into its own wall), kept the lobe's 0.75 on rays out of the volume alone, and carried two
  bounces in all. Since Bulwark 123e7be it gathers each bounce by its cosine over the half a cell faces, treats sky
  and walls alike, and carries four (`lab skylight`'s plate over a lit floor: 50% of the sky's light before, 97%
  now). In the hall the shade with the eye held open went from 0.068 to 0.082 (by the sky alone 0.016 to 0.026),
  and the eye's shade from 0.138, 0.114, 0.093 to 0.159, 0.131, 0.105: brighter, not yet the references' mid grey.
- **The dark floor**: a surface reads the bake half a cell out from its face, between two cells' middles, and where
  its face fell on a cell's middle that cell was solid and dark: the floor took up to half its light from under it.
  Since Bulwark 372e203 the read weighs the free cells alone (`lab skylight`'s box: a ceiling read 127 or 174 by
  where it fell, now 176 or 174). The hall's shade with the eye held open went from 0.082 to 0.110, its picture's
  darkest quarter from 42 to 58 (toward the door 53 to 83; the references' 93). The stone's earth splash and damp,
  painted on everything near the ground, the hall's floor too, stay on what doesn't face up.
- **The flat white pools** (tried, reverted): the grade compresses what's bright toward its areas' targets, then
  opens the eye in the dark, so a sun pool in the dark hall is brought up as much as the shade, nearly to white.
  Opening the eye first (Bulwark a48f0f4, reverted by 4f81f9d) took the pools' clipping away, but the opened light
  passed the large area's low target almost everywhere: every view, outside too, came out 7 to 10% darker and
  flatter, and the pools greyer with less grain. Moving that target with the eye gave the old frame back. A bright
  patch in a dark room is the tone mapping's to keep.
- **The clouded floor**: it read as the bake's noise and wasn't: 512 rays a cell for 128 left the floor as it was
  (the bake 3 to 10 times slower), and the plain fill, with no bake, was as blotchy. It was the stone's own: its
  lichen, more on what faces up, laid ochre spots over the walked flags. Lichen keeps off a floor under head height
  now, and the weathering's streaks, which run down a face, keep to faces, its patches half as strong on floors.
- **The vanishing vault**: over the shoulder in the doorway, the camera outside the hall and he in it, the room cut
  away what's over the hall as from above, and its vault vanished for a moment. It's cut only from above now.

## Not done

- The hall fails its adversarial review against the references (round 9, after the dark floor's fix): clearly
  better (near-black to dim stone, toward the door close to the references), but by the door the shaded floor is
  still a mid-dark brown, the pools blow to flat white with a hard step to the floor and little warm spill, the
  floor is cloudy in patches that ignore the flags, the columns carry dark bands at mid height, the low walls and
  window reveals stay grey-blue, and each plinth has a hard black line at its foot. The floor's clouds are fixed
  since (above). Outside the shade: the sun pools' edges are stair-stepped and streaked with
  thin dark lines (one 4096 sun map over the castle, 4.5 cm a texel: a cascade near the eye is engine work), the
  windows blow to white, the ribs are square-cut without mouldings and the floor reads as tiles.

- No integrated-GPU measure yet.
- Vertex colour: stones have no mottling within themselves, only a tint per stone.
- Mortar is the cores' flat colour.
- Carved pieces (an arch, corbels, stairs) would come from sdf-harness as downloads.
