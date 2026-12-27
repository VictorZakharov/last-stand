# Building and switching places

`src/world/arena.ts` builds each place once into a separate group. `Arena.showVillage` selects the village between runs. The village and the Hall of Heroes are built at boot. The first run that needs a biome readies `buildBiome` through `game/biomeReady.ts` under the fight loading bar.

Until that build finishes, `placeOf` throws for the biome. Use `builtBiomes` when visiting the available groups. Late builds need the same light rigging and development checks as the first group, including `rigMorePointLights` on WebGPU.

The crypt and forest builds and seals took 2.6 seconds of a 4.9 second arena step in a phone boot with 4× slowdown. On a return visit with the village lobby, deferring both cut the arena step from 11.5 to 9.7 seconds and the Start bar from 5.3 to 3.5. Repeat with `npm run stalls -- --scenario boot --cpu-slowdown 4 --window 832x384 --scale 3.75 --auto verylow@4492800 --url this,ref:origin/main`.

## Where to look

- `crypt.ts` and `forest.ts` build the battlegrounds. `props.ts` shares the biome contract, boxes, instancing, gate membranes, environment map, skies, static shadow bake and grass. `fire.ts` lights the braziers and bonfires.
- `foliage.ts` makes leaf cards. `ezTrees.ts`, `ezTree.d.ts` and `ezTreeTextures.ts` supply the trees. Low and Very low use `simpleTrees.ts`.
- `heroHall.ts` builds the selection room shown by `Arena.showHall` at the terrace door. The stage matches the dais and has plinths, class banners, braziers and torches. Like a biome, it has ten point lights, two casting still shadows. It shares the crypt and forest stone recipes and programs. The plinths are relief, so `groundHeight` lifts the heroes onto them.
- `village.ts` builds the lobby from `villagePlan.ts`, with exits in `villageWays.ts`, water in `fountain.ts` and grass in `meadow.ts`. See the village section in [the world guide](../../src/world/AGENTS.md).

## Shared shadow draws

`breakableShadows.ts` combines the shadows and hides each prop’s stretch when it breaks. `culling.ts` leaves meshes whole in `cullInCells` because the engine culls individual instances.

Show shadow-only objects for the shadow draw and hide them afterwards, including any made during the draw. In the hall, rebuilding a hero’s combined shadow while showing gear once left it visible in the main frame and compiled a basic material there. Check with `lab village --only daisOpensCompileNothing`. `aroundShadows` previously handled the combined hero shadow in `castAsOne.ts`. `afterShadows` draws heroes over the lamps’ still shadows in `lampShadows.ts`.
