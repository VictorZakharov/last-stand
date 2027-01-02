# `docs/agents`

## Additional topic notes

- [arena.md](arena.md) covers the village, hall and biome lifecycle and shared drawing code in `src/world/`.
- [castle-keep.md](castle-keep.md) covers building Highwarden's keep in `src/world/castle/`.
- [castle-supply.md](castle-supply.md) covers Highwarden's delivery route and stock in `src/world/castle/`.
- [core-light.md](core-light.md) covers lighting, bloom, HDR and shader compilation in `src/core/`.
- [engine-frame.md](engine-frame.md) covers frame costs, pipeline warm-up, profiling and render targets in `src/engine/`.
- [hall-heroes.md](hall-heroes.md) covers Hall of Heroes, selecting a hero and warming models, biomes and bosses in `src/game/`.
- [hero-clothing.md](hero-clothing.md) covers hero gear, dye, fists, wrists, body shape and cloth costs in `src/entities/models/`.
- [hero-strikes.md](hero-strikes.md) covers keyed attacks, Warrior weapon poses and drinking a draught in `src/entities/models/`.
- [map-walks.md](map-walks.md) covers a walk picked on the large map: the doors on its way, the levels' arrows and the view's turn, in `src/game/` and `src/ui/`.
- [ui-hud.md](ui-hud.md) covers HUD, decisions, performance panels, scoreboard and status row in `src/ui/`.
- [ui-items.md](ui-items.md) covers inventory, trade, stash, banking and tooltips in `src/ui/`.
- [ui-kit-rewrites.md](ui-kit-rewrites.md) covers a screen whose markup is written again: what is kept, and the old page held till the new one is painted, in `src/ui/kit/`.
- [ui-navigation.md](ui-navigation.md) covers cursor, pointer, village map, minimap, quests and screen modules in `src/ui/`.
- [warrior-attacks.md](warrior-attacks.md) covers Bull Rush, Twin Fangs, Steel Tempest, fists and Thunder Crescent in `src/combat/skills/`.

## Directory notes

Notes on areas too long for their directory's AGENTS.md, each read before changing what it covers; the AGENTS.md it came from says in a line when:

- `src/engine/AGENTS.md`'s: `air.md` (the light in the air: volumetric light and fog), `marks.md` (marks on the ground: decals), `tiled-gpu.md` (a phone's GPU: straight onto an HDR display's screen, the particles and the effects at a quarter of the pixels, pipelines that never cut, the depth drawn first in the scene's own pass, each look's own pipeline), `upscale.md` (a scene at a share of the screen's pixels laid onto it: the cubic, its grain), `clusters.md` (the game's own still meshes drawn as clusters: the village trees' bark).
- `src/entities/models/AGENTS.md`'s: `heads.md`, `heroes.md`, `ranger-bow.md`, `legs.md`, `hero-cost.md` (what a hero costs to draw), `folk.md` (the village's folk and the scarecrow), `foe-models.md` (the regular foes' models: how one is remade, from its picture to its PR, and the traps), `twins.md` (the Ossuary Twins' bones, faces, gear and belts).
- `src/entities/AGENTS.md`'s: `boss-reads.md` (how the Colossus and the Thornheart answer what a hero does), `pose-worker.md` (co-op partners posed in workers: their mirrors, what the worker can't see, `lab posecheck`), `versus.md` (Versus: sides, playing the foes; `src/net/AGENTS.md`'s too), `sitting.md` (a hero finding a seat, sitting, resting his weapons).
- `src/combat/skills/AGENTS.md`'s: `colossus-form.md` (the warrior's Colossus Form: its numbers, its shell, its end).
- `src/core/AGENTS.md`'s: `sight.md` (what hides the hero, what he sees, what thins), `quality.md` (the quality levels and Auto), `webgpu.md`, `audio.md` (the sounds and the music's playing), `shaders.md` (compiling programs), `views.md` (the views and the aim).
- `src/world/AGENTS.md`'s: `virtual-geometry.md` (the chair field: the engine's clustered path, its room and its tape), `arena-wall.md` (the arena rim and its collisions), `library.md` (the library's room: its tower, its gallery, what fills it), `curios.md` (Odo's curios: the pieces' models, their rooms, the register's sketches), `doors.md` (the houses' doors), `village.md`, `village-grass.md`, `village-life.md` (the animals, the props about its greens), `village-rooms.md`, `fire.md`, `place-life.md` (the village's villagers and animals, the same for the whole party; `src/net/AGENTS.md`'s too), `props.md` (the battlegrounds' props: breakable, rolled by a run, raised in a fight), `room-builders.md` (what a room's builder may load, and what runs on the page), `simple-trees.md`, `tavern.md` (the tavern's counter, bottles and keeper's work).
- `src/game/AGENTS.md`'s: `insights.md` (studying foes in the library, the Insights), `trials.md` (the Trials: their cutscenes, camera, fight and reward), `warm-up.md` (the warm-up at boot and after it, the boot's pipelines).
- `src/ui/AGENTS.md`'s: `ui-bag-open.md` (the bag's opening frame's cost), `ui-bar.md` (the bottom bar's sculpted look), `ui-coop.md`, `ui-loading.md` (the loading screen, the hero selection screen), `ui-minimap.md` (the minimap as drawn, what of it is kept), `ui-menus.md` (the pause menu, its overlays, cloud saves), `ui-resize.md` (a window resized: the scales' wait, the engine's targets), `village-map.md` (the village's map: its sheet, its fold, the hero's hold on it).
- `server/patch/AGENTS.md`'s: `patch-hosted.md` (what Patch's docs say of a private upload, and the first hosted run's steps).

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- What is learned about one of those areas goes in its note, with what it was measured against and how it went wrong before.
- An area grown too long for its directory's AGENTS.md (past 60k characters: the root's rule) moves into a note of its own here, a line in its place saying when to read it. A note's paths are its directory's, as its first lines say.
