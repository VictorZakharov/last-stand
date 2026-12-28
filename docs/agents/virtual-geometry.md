# Virtual geometry: the chair field

A scene's triangles stop costing by their count (PR 1537, kept as a demonstration). Read this before changing the
chair field, its room or the engine's clustered path. Paths are from the repo root.

## What it is

- **Where**: the page's side `src/engine/chairField.ts`, `src/engine/chairFieldGlb.ts` and its look
  `src/engine/looks/chairField.ts`; its room `src/data/houses/chairs.ts` and `src/world/chairsRoom.ts`, lit by
  `src/world/villageLook.ts` (the village's light apart from the village's build, so the room's builder loads none
  of the page's modules: `npm run check:worker-imports` holds it); its way in `src/game/chairFieldGo.ts`, the chairs
  as obstacles `src/game/chairFieldChairs.ts`; Bulwark's `gpu/cut.rs`, `cut_pass.rs`, `cut_room.rs`, `cut_kept.rs`
  and `cut_sun.rs`.
- **Kept out of the main bundle**: the field, its look, its room's builder and its game are chunks of their own,
  fetched only where the address asks for the field or its room is first built. The main bundle holds its hooks
  alone: `src/engine/chairFieldGate.ts` (the address, the frame and height handed on once the field's module has
  loaded), `src/game/chairFieldStep.ts` (its game's step), `src/world/houses/chairs.ts` (a builder that fetches
  `chairsRoom.ts`), `src/world/roomLives/chairs.ts` (its game fetched as the build begins, so the chairs stand in
  his way from his first step) and the room's data. Its house is `later`, so standing by its way in on the square
  readies nothing (`roomsNear`). A build's `index` was 449 bytes smaller than main's, and the scripts loaded at boot
  149 KB fewer (Vite's shared chunks drawn otherwise); with no `?go=chairs` the page fetches none of the field.
- **How**: 10,000 chairs of 108,424 triangles each (1.08 billion) are one clustered mesh. Its 17 levels' clusters
  are handed over once (`add_pulled`, `add_pulled_tests`), the chairs' rows once (`set_pulled_rows`), then each
  frame the view alone (`cut_pulled`): the GPU plans which chairs are in view and at what level (0.4 px of error at
  most), culls their clusters by the view and the depth drawn first, and draws them in one indirect draw. The levels
  are made offline by sdf-harness's chair-field script (scripts/chair-field.mjs in that repo).
- **Its look**: the GLB's six materials and three pictures (oak, leather, bronze) in one material, each vertex's
  material carried in its uv (`uv + material * 100`) and decoded by the look's hook. Its shader has a module of its
  own: joined into the world's shared looks module the field cost the GPU 1.4 to 2.8 ms more, whether or not it
  read a picture.
- **Its shadows**: Bulwark cuts each clustered mesh again for the sun's view whenever its kept map is drawn again
  (a quarter of a texel's error) and draws it there. The room has a sun of its own whose box is the whole field:
  the place's shared sun draws 34 m round the village's middle, and the field reaches 74 m. It never moves, so the
  chairs are drawn into the map once.
- **Its fog**: the sky's colour at the horizon (`FIELD_FOG`): with the village's noon fog the floor met the sky
  17 levels less blue, a line along the horizon.
- **Cost**: 1.4 to 2.2 ms of the GPU more than the room without it, 0.5 from 188 m up in the fog (`npm run lab --
  chairfield`, a 4070 Ti at 1080p; 1.7 to 2.7 on a laptop 4080), and nothing measurable on the page's thread. A
  detail budget of 1.5 px brings it to 0.6 to 2.3 ms; the 0.4 px it uses is what review asked of the chairs near.
  Its load: 10.5 MB fetched, the GLB read in about 50 ms and handed to the engine in 100 to 200 ms on the page's
  thread.
- **Try it**: https://pr-1537.ls.wellscoped.dev/?go=chairs, or a dev build with `?go=chairs`; no other address loads
  it, and nothing of it is fetched otherwise.
- **Its way out**: a see-through police tape round the field (`src/world/chairTape.ts`). Past it a 3 s countdown,
  said at a fixed place on the screen (`src/ui/chairFieldSay.ts`: the run's banner is hidden in the village's rooms,
  and put over the hero's head a close camera took it to the screen's top), is called off by stepping back in and
  ends on the village square (`src/game/chairFieldEdge.ts`).

## Not done

- Only meshes made offline are clustered: the game's own aren't (Bulwark's pool takes clusters it's handed; the
  game has no clusterizer).
- Moiré in the far field from 30 m up, where a regular grid's chairs are 2 to 4 px across.
- From 188 m up (Skyline's free camera only) the field reads blue-violet through the fog.
- WebGPU only: WebGL2 has no compute, and the field isn't faked there with ordinary instancing.
- Tested on two GPUs at High (a desktop 4070 Ti, a laptop 4080), not on a phone or an iGPU.

## How it went wrong before

- Bulwark drew the clusters after what blends, so the chairs drew over the tape where they stood behind it (fixed
  in Bulwark 3749700; its `lab hidden` checks a see-through pane before the field).
- With the depth first in the scene's own pass, the clusters were drawn with an Equal test against a depth they
  never wrote and most chairs vanished (Bulwark b108e31).
- After the lab's stepped walk in, the field showed only once real time had passed; in Chrome at its own pace it's
  whole at once, so `lab chairfield` waits 2 s before that picture.
- The sun's map at one texel's error dotted the clusters with their own shadow (the coarser level stood out of the
  finer one the camera drew); a quarter of a texel left none (Bulwark ffe2968).
- The room's sun first stood where the noon look's position put it, 1.8 km off, past its box's depth: no shadow.
  A sun's position in a look isn't a unit direction.
- **A mesh named past the boot is drawn as it was till its clusters' pipelines have come** (`askAhead` in `engine/clustered.ts`).
  The engine asks for them only as it first draws a cut, and `ready_material_pooled` asks for another's, so the castle's rocks
  were missing for 2 s after its doors opened. A frame cuts one copy of it a hundred kilometres under the world, and its own
  rows are put back in the next: what's cut casts the sun's shadow too, so asked for where it stands it would shade the village.
