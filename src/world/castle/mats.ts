// The castle's materials: the village's own stones, slates and woods in the castle's colours (each a recipe the game's
// load already makes, `PRELOAD` in core/pbr.ts, so none is made as he walks in). What a body may walk behind thins as
// the village's does (core/seeThrough.ts): what stands free as a prop.
import { Color, DoubleSide, LitMaterial, UnlitMaterial, type Material } from '../../engine/api/index.ts';
import { seeThrough } from '../../core/seeThrough';
import {
  bannerCloth, boards, burlap, cloth, cobblestone, granite, hammered, leather, limestone, pbrMaterialMaps, slate,
  soil, steel, wood,
} from '../../core/textures';

import { masonry } from './masonry';
import { surface } from './surfaces';
import { marbleMap } from './marble';

/** the Marshal's blue: the castle's banners and its guards' tabards */
export const LIVERY = 0x2a3f5e;

/** each recipe's own mean colour (linear, `mapMeanLinear` in core/textures.ts): the stones and the earth were painted for
 *  the crypt and the woods by night, a fiftieth of the light, and in their own colours the castle stood black by day */
const MEAN = {
  limestone: [0.468, 0.445, 0.382],
  slate: [0.025, 0.027, 0.034], cobbles: [0.012, 0.013, 0.015], soil: [0.014, 0.009, 0.005],
  granite: [0.08, 0.076, 0.078], wood: [0.076, 0.041, 0.018], boards: [0.08, 0.044, 0.019],
  burlap: [0.289, 0.179, 0.071],
} as const;
/** The colour that brings a map of mean `of` to `wanted` on average. */
function toned(of: keyof typeof MEAN, wanted: number): Color {
  const colour = new Color(wanted);
  const [r, g, b] = MEAN[of];
  return colour.setRGB(colour.r / r, colour.g / g, colour.b / b);
}

/** a prop's material: thinned where it hides him */
const free = (material: LitMaterial): LitMaterial => seeThrough(material, 'prop');

export function castleMats() {
  const oak = { ...pbrMaterialMaps(wood(), 1, 0.35), map: surface('oak'), userData: { grained: true } };
  return {
    wall: new LitMaterial({ ...masonry(false, 1), color: 0xb0aa9e }),
    keep: new LitMaterial({ ...masonry(false, 1.25), color: 0xc6bba7 }),
    trim: new LitMaterial({ ...pbrMaterialMaps(limestone(11), 1, 1), color: toned('limestone', 0xaaa08c) }),
    /** the great stair's stone and the balustrades', dressed smooth */
    marble: new LitMaterial({ map: marbleMap(), color: 0xc9c4ba, roughness: 0.42 }),
    slate: new LitMaterial({ ...pbrMaterialMaps(slate(33, 2, 2), 1, 1.3), color: toned('slate', 0x47536a) }),
    cobbles: new LitMaterial({ ...pbrMaterialMaps(cobblestone(), 1, 1.3), color: toned('cobbles', 0x857d72) }),
    earth: new LitMaterial({ ...pbrMaterialMaps(soil(), 1, 0.9), color: toned('soil', 0x7f6a4c) }),
    sand: new LitMaterial({ ...pbrMaterialMaps(soil(), 1, 0.35), color: toned('soil', 0xb99c6c) }),
    grass: new LitMaterial({ ...pbrMaterialMaps(soil(), 60, 0.8), color: toned('soil', 0x5c7a3c) }),
    lawn: new LitMaterial({ ...pbrMaterialMaps(soil(), 1, 0.7), color: toned('soil', 0x6b9140) }),
    gravel: new LitMaterial({ ...pbrMaterialMaps(soil(), 1, 0.5), color: toned('soil', 0xcdbb95) }),
    /** the keep's floors: great slabs, and boards in the rooms off its hall */
    flags: new LitMaterial({ ...masonry(true, 0.66), color: 0x8e8375 }),
    floor: new LitMaterial({ ...pbrMaterialMaps(boards(), 1, 0.8), color: toned('boards', 0x6b4a2e) }),
    /** the keep's inner walls, limewashed over the stone */
    plaster: new LitMaterial({ ...masonry(false, 0.42), color: 0xddd1b7 }),
    stone: free(new LitMaterial({ ...pbrMaterialMaps(granite(7), 1, 1), color: toned('granite', 0x8c8780) })),
    timber: free(new LitMaterial({ ...oak, color: 0x725540 })),
    planks: free(new LitMaterial({ ...oak, color: 0xa58767 })),
    boards: free(new LitMaterial({ ...pbrMaterialMaps(boards(), 1, 0.8), color: toned('boards', 0x7d6040) })),
    thatch: free(new LitMaterial({ ...pbrMaterialMaps(burlap(), 1, 1.4), color: toned('burlap', 0x9c8250), side: DoubleSide })),
    straw: new LitMaterial({ ...pbrMaterialMaps(burlap(), 1, 1.6), color: toned('burlap', 0xc2a058) }),
    sack: free(new LitMaterial({ ...pbrMaterialMaps(burlap(), 2, 1), color: toned('burlap', 0x9a835f) })),
    iron: free(new LitMaterial({ ...pbrMaterialMaps(hammered(), 1, 1), color: 0x5b5d63, metalness: 0.75, roughness: 0.55 })),
    steel: free(new LitMaterial({ ...pbrMaterialMaps(steel(), 1, 0.5), color: 0xc6ccd4, metalness: 0.85, roughness: 0.35 })),
    leather: free(new LitMaterial({ ...pbrMaterialMaps(leather(), 1, 0.7), color: 0x7a4f30 })),
    canvas: free(new LitMaterial({ ...pbrMaterialMaps(cloth(), 2, 0.8), color: 0xd9cba8, side: DoubleSide })),
    blue: free(new LitMaterial({ ...pbrMaterialMaps(cloth(), 2, 0.8), color: LIVERY, side: DoubleSide })),
    banner: free(new LitMaterial({
      map: bannerCloth(256, 512, [36, 58, 92]), alphaTest: 0.5, roughness: 0.9, side: DoubleSide,
    })),
    gold: free(new LitMaterial({ color: 0xc79a3e, metalness: 0.8, roughness: 0.38 })),
    pass: free(new LitMaterial({ map: surface('pass'), roughness: 0.96 })),
    valley: free(new LitMaterial({ map: surface('valley'), roughness: 0.96 })),
    ledger: free(new LitMaterial({ map: surface('page'), roughness: 0.94 })),
    chart: free(new LitMaterial({ map: surface('chart'), roughness: 0.94 })),
    stars: free(new LitMaterial({ map: surface('stars'), roughness: 0.92 })),
    carpet: free(new LitMaterial({ map: surface('rug'), roughness: 0.97 })),
    wine: free(new LitMaterial({ map: surface('wine'), roughness: 0.97 })),
    page: free(new LitMaterial({ color: 0xd8ccac, roughness: 0.9 })),
    /** a carved model's wood, pale but no page: it stands near a lamp */
    lime: free(new LitMaterial({ color: 0x9c8762, roughness: 0.9 })),
    bread: free(new LitMaterial({ ...pbrMaterialMaps(burlap(), 1, 0.5), color: toned('burlap', 0xa8682c) })),
    ham: free(new LitMaterial({ color: 0x8a3f2c, roughness: 0.6 })),
    clay: free(new LitMaterial({ ...pbrMaterialMaps(limestone(11), 1, 1), color: toned('limestone', 0x9a5534), roughness: 0.84 })),
    firebrick: new UnlitMaterial({ map: surface('firebrick') }),
    wax: new LitMaterial({ color: 0xe8dcb8, roughness: 0.6, emissive: new Color(0x5a3a12), emissiveIntensity: 0.6 }),
    flame: new UnlitMaterial({ color: new Color(0xffc060).multiplyScalar(2.6) }),
    leaf: free(new LitMaterial({ color: 0x4d7a35, roughness: 0.85, side: DoubleSide })),
    red: free(new LitMaterial({ color: 0xb3341f, roughness: 0.6 })),
    water: new LitMaterial({ color: 0x1e3c4a, roughness: 0.08, metalness: 0.2 }),
    dark: new LitMaterial({ color: 0x0d0b0a, roughness: 1 }),
    /** a lit window's glow, and a lantern's */
    window: new LitMaterial({ color: 0x20150a, emissive: new Color(0xffb860), emissiveIntensity: 0.9, roughness: 0.4 }),
    hot: new UnlitMaterial({ color: new Color(0xff7a28).multiplyScalar(2.4) }),
  };
}

export type CastleMats = ReturnType<typeof castleMats>;
export type { Material };
