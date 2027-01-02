# `src/world/castle/pass`

The land round Highwarden: its crag, the ditch, the valley with its stream and tarn, the mountains, two roads, the
woods and what people have built there (from the owner: "needs to have roads, real trees from village etc, make it look
triple A"). The castle's own rules are [`../AGENTS.md`](../AGENTS.md)'s.

**The lore it draws:** the Marshal rode out by the north road, round the garden and over the stream, and the merchant's cart
comes in by it. This spring a slide took the pass road, which goes on straight from the gate and down the slope. Keep both
roads, and that one of them is shut, in sight from the walls.

## How it's made

- **He never walks on it.** He comes no nearer than the garden's balustrade (1 to 2 m), the gate's bridge while
  the bars are up, and the walls and towers over it. So nothing here stops a body, and a thing across the valley is its shape and its big stones.
- **One height, asked by all**: `landHigh` (`lie.ts`). The ground's sheet, the trees, the walls, the bridge and the
  grass stand on it. A number typed for a height goes stale with the first change of the land's shape.
- **Plain numbers and plain geometry**: `noise`, `lines`, `lie`, `cover`, `sheet`, `planted`, `farWoods`, `rocks`, `water` and
  `wayside` run in the scenery's workers (`../scenery.worker.ts`), so they import no look, no `mats.ts` and nothing that
  reaches the page. `npm run check:worker-imports` holds it. A look a worker's piece wears is a getter on `mats`.
- **What grows is asked of `cover.ts`** (`onLand`, `woodsAt`, `meadowAt`, `scrubAt`), and all of it keeps off the garden and the
  ward by `GARDEN_LINE`, the garden's whole edge. By its balustrade alone (`RAIL_LINE`), half the garden counted as
  outside, and the meadow's grass stood on its gravel walks. `tools/castle/test/pass.test.ts` holds it.
- **It fades with distance by the ward's own fog** (`CLEAR_TO`, `../room.ts`), and trees are made smaller the farther off,
  so the mountains are taken for miles away. The land ends at `EDGE`, inside the camera's 300 m.
- **Its cost is its pixels, not its triangles.** The ground is one sheet with one look over half of a view from the
  walls: read `lab scenecost` before adding a picture read to `engine/looks/highland.ts`.
- **The studio builds it all on the page and draws it by WebGL2, the game by workers and WebGPU.** So a studio picture
  shows no clusters and proves nothing of what the workers made: the garden's pavilion and statues hung in the air in the
  game alone. `lab castlestands` holds whatever stops a body to its floor as the workers built it, `lab castlegarden` the
  garden as he first walks out to it, and `lab rust --village --room castle` pictures and times a stand.
- **He never waits for the planting.** Only what the gate shows from the yard is sown under the opening's bar
  (`sowing.ts`), and the rest in play, before he can be up on a wall.

## Notes by module

- `cover.ts`: the woods are drifts of noise that thicken up the slopes, and the valley's floor is meadow. The ground
  before the walls is bare, as a castle's was kept.
- `crags.ts`, `nearWoods.ts`: drawn as the engine's clusters where it can (`drawAsClusters`). A rock's own mesh is the
  coarse one, for WebGL2 and the shadows, and the fine one is handed over beside it.
- `diggings.ts`: the camp of those who dig the slide out. The slide is over the brow from the walls' walk, and a shut road
  looked open. So its bar and its camp stand straight on from the gate (`DIGGERS`, `lie.ts`): east of that the ridge hides them.
- `farWoods.ts`, `treePictures.ts`: some thousands of cards painted from the grown trees leaf by leaf, each facing the
  castle, which is all he sees them from. A card's normals bend as a crown's do, or a wood was lit as one flat wall.
- `firs.ts`: boughs in tiers of cards. Tiers at even heights read as rings on a pole: each bough has a height of its own.
- `grasses.ts`: the look asks the ground's own sum for each blade's colour. In a green of its own, the edge of the grass
  was a line across the slope.
- `highland.ts`, `../../../engine/looks/highland.ts`: a steep bank takes its pictures from the side (`bank`):
  laid down from above they hung in threads. What the ground is comes from the sheet's vertex colours (road,
  woods, water, sky) and the slope. A painted map of the land at a road's sharpness would be 60 MB. `landLooks` lists every look
  the land wears: `../room.ts` asks for their shaders as the ward is begun, or they compile as he looks. The rocks' clusters
  ask for their own (`askAhead`, `engine/clustered.ts`).
- `lie.ts`: the mountains are ridged noise of slopes hashed at the lattice (`noise.ts`). Value noise runs along its
  lattice, and mountains of it stood in rows. The roads and the stream each leave by a way through the mountains (`PASSES`): by
  its 7 m banks alone the stream's was a slot 100 m deep (`pass.test.ts` reads the sides of every cut). The cart's points are
  `../wayIn.ts`'s, read by its route and by the road under it, which is level as far as it goes (`underCart`). It's put there and
  taken away at the far end of them, behind the ridge before the gate (`knollAt`): `pass.test.ts` holds that nobody on the walls,
  the towers, the keep's roof or the bridge sees that, so move the ridge and the route together.
- `lines.ts`: a road or the stream is a `Course` with heights of its own, evened out so it never climbs more than a cart
  can. It's asked about some 100,000 times a visit, so its pieces are kept by the ground they lie on.
- `../pastWalls.ts`: what the walls hide from an eye inside them is left out (the engine culls by the view alone, and the yard
  paid for the meadow behind its wall): the grass and the scrub a patch of the ring at a time (`pastWalls(mesh)`), the rocks and
  the trees when every clump of theirs is hidden or out of the view (`strewnPastWalls(meshes)`). From below the walls' tops what's
  hidden climbs with how far off it is.
  Only for what casts nothing. `npm run castle -- culls` stands on every stretch of the walk; `beyondRing.test.ts` holds the sum.
- `roadJoin.ts` cuts the pass to the forest floor's five edges while the road stands beside the castle. At the
  bridge match every vertex and chord in `wagonRelief.ts`'s first row. Sampling noise along the bank independently
  opens gaps between coarse vertices. Keep the old land and its plants for the view from the walls. Only
  `roadPart` booleans travel from the worker. Bind the switch in `room.ts`, registering late planting as it comes
  in. `tools/castle/test/bridgeJoin.test.ts` checks the transferred triangles with and without the adjoining road.
- `rocks.ts`: build both resolutions and the placements with the woods worker. Keep the shape order
  and seeds shared with the studio. `crags.ts` binds the material and registers the clusters on the page.
- `scrub.ts`: a bush is a lumped dome with sprays standing out of it. Of cards alone it was a heap of big leaves, and the
  ground showed through it. Its cards are laid from both sides: with `DoubleSide` every other one was black.
  Test the view through the gate once per patch. Keep the same seeded draws for every candidate in both passes.
- `sheet.ts`: as many squares round at the walls as at the edge, so each covers about as much of the picture.
- `sowing.ts`: a planting is sown in pieces round the ring, and `gateShows` says which the yard can see.
- `water.ts`: the sheet is a little wider than its bed and the banks come up through it, so no edge of it shows.
- `wayside.ts`: the bridge, the dry-stone walls, the fingerpost, the farm and the old watchtower.
