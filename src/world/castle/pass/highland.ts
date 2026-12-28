// The pass's ground as a material: the soil's picture and the rock's, painted by its look (engine/looks/highland.ts).
import { mapMeanLinear, pbrMaterialMaps, rock, soil } from '../../../core/textures';
import { DoubleSide, LitMaterial } from '../../../engine/api/index.ts';
import { rustLook } from '../../../engine/custom';
import { cragLook, highlandLook, meadowGrassLook } from '../../../engine/looks/highland';
import { tarnLook } from '../../../engine/looks/tarn';

/** what the soil's and the rock's pictures are on the whole, till they've come (linear, their green) */
const MEANS = { soil: 0.009, rock: 0.02 };

let made: { ground: LitMaterial; crag: LitMaterial } | null = null;
let still: LitMaterial | null = null;
let blades: LitMaterial | null = null;

/** The land's material and its rocks'. */
function painted(): { ground: LitMaterial; crag: LitMaterial } {
  if (made) return made;
  const [earth, stone] = [pbrMaterialMaps(soil(), 1), pbrMaterialMaps(rock(17), 1)];
  const means = [1 / (mapMeanLinear(earth.map)?.[1] ?? MEANS.soil), 1 / (mapMeanLinear(stone.map)?.[1] ?? MEANS.rock)] as const;
  const ground = new LitMaterial({ map: earth.map, normalMap: stone.normalMap, color: 0xffffff, vertexColors: true, roughness: 0.95 });
  const crag = new LitMaterial({ map: earth.map, normalMap: stone.normalMap, color: 0xffffff, roughness: 0.9 });
  return made = { ground: rustLook(ground, highlandLook(stone.map, means)), crag: rustLook(crag, cragLook(stone.map, means)) };
}

/** The one material all of the land wears. */
export const highland = (): LitMaterial => painted().ground;
/** The pass's rocks'. */
export const cragStone = (): LitMaterial => painted().crag;
/** Its tarn's and its stream's. */
export const tarnWater = (): LitMaterial => still ??= rustLook(new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.2 }), tarnLook());
/** Its meadow's blades'. */
export const meadowGrass = (): LitMaterial => blades ??= rustLook(new LitMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide }), meadowGrassLook());

/** All of them, each a shader of its own and 2 s to compile on a first visit: for asking the engine for them as the ward is begun. */
export const landLooks = (): (() => LitMaterial)[] => [highland, cragStone, tarnWater, meadowGrass];
