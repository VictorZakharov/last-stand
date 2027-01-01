// The castle's materials: the village's own stones, slates and woods in the castle's colours (each a recipe the game's
// load already makes, `PRELOAD` in core/pbr.ts, so none is made as he walks in). What a body may walk behind thins as
// the village's does (core/seeThrough.ts): what stands free as a prop.
import { seeThrough } from '../../core/seeThrough';
import {
  bannerCloth, bark, boards, burlap, carving, castleStone, cloth, cobblestone, floorboards, fur, granite, hammered, leather, limestone, limewash,
  mail, pbrMaterialMaps, slate, soil, steel, turnery, wood, wool,
} from '../../core/textures';
import { STALLS } from '../../data/castle';
import { leadedGlass } from './glass';
import { herGlass } from './herGlass';
import { paintSigns } from './signs';
import { Color, DoubleSide, LitMaterial, UnlitMaterial, type Material } from '../../engine/api/index.ts';
import { highland, tarnWater } from './pass/highland';
import { treeSheet } from './pass/treePictures';
import { quietBoards, quietEarth, quietLime, stoneShading } from './mapsRedrawn';
import { marbleMap } from './marble';
import { PAPER_SHEET } from './papers';
import { RUG_SHEET } from './rugPainting';
import { sheetTexture, type Sheet } from './sheet';
import { surface } from './surfaceMaps';
import type { Surface } from './surfaces';
import { WOOLLEN_SHEET } from './woollens';
import { HANGING_SHEET } from './worked';
import { STAG_SHEET } from './workedStag';

import { DYES, LIVERY } from './livery';
export { LIVERY } from './livery';

/** each recipe's own mean colour (linear, `mapMeanLinear` in core/textures.ts): the stones and the earth were painted for
 *  the crypt and the woods by night, a fiftieth of the light, and in their own colours the castle stood black by day */
const MEAN = {
  limestone: [0.468, 0.445, 0.382],
  slate: [0.025, 0.027, 0.034], cobbles: [0.012, 0.013, 0.015], soil: [0.014, 0.009, 0.005],
  granite: [0.08, 0.076, 0.078], turnery: [0.63, 0.59, 0.538], boards: [0.08, 0.044, 0.019],
  burlap: [0.289, 0.179, 0.071], floorboards: [0.115, 0.067, 0.03], limewash: [0.572, 0.554, 0.516],
} as const;
/** The colour that brings a map of mean `of` to `wanted` on average. */
function toned(of: keyof typeof MEAN, wanted: number): Color {
  const colour = new Color(wanted);
  const [r, g, b] = MEAN[of];
  return colour.setRGB(colour.r / r, colour.g / g, colour.b / b);
}

/** a prop's material: thinned where it hides him */
const free = (material: LitMaterial): LitMaterial => seeThrough(material, 'prop');

/** The painted surfaces both places share (surfaces.ts), each painted as the first thing that shows it is built. */
const faced = new Map<Surface, LitMaterial>();
function surfaceMat(kind: Surface, side?: typeof DoubleSide): LitMaterial {
  let made = faced.get(kind);
  if (!made) faced.set(kind, made = free(new LitMaterial({ map: surface(kind), roughness: 0.95, side })));
  return made;
}

/** The keep's painted sheets, each painted once, as the first thing that shows it is built (the ward shows none). */
const painted = new Map<Sheet, LitMaterial>();
function sheetMat(sheet: Sheet, look: { rough: number; back?: boolean }): LitMaterial {
  let made = painted.get(sheet);
  if (!made) painted.set(sheet, made = free(new LitMaterial({ map: sheetTexture(sheet), roughness: look.rough, side: look.back ? DoubleSide : undefined })));
  return made;
}

/** the dressed stone's map is twice as wide as it's high, and its faces are laid two metres to a repeat (wallwork.ts) */
const HALF_WIDE = [0.5, 1] as const;
const courses = (relief: number) => pbrMaterialMaps(castleStone('courses'), HALF_WIDE, relief);

const cabinetWood = () => ({ ...pbrMaterialMaps(turnery(), [2, 0.8], 0.8), roughness: 0.95, userData: { grained: true } });
const cartWood = () => ({ ...pbrMaterialMaps(wood(), 1, 0.35), userData: { grained: true } });

/** The cart can be ready before the castle. In the village use the local oak map so
 *  loading a sword order never paints the ward's surfaces or builds its other materials. */
export function freightMats(inside = false,
  cabinet = cabinetWood(),
  oak = cartWood()) {
  return {
    timber: free(new LitMaterial(inside ? { ...cabinet, color: toned('turnery', 0x68452c) } : { ...oak, color: 0x725540 })),
    planks: free(new LitMaterial(inside ? { ...cabinet, color: toned('turnery', 0x92693f) } : { ...oak, color: 0xa58767 })),
    straw: new LitMaterial({ ...pbrMaterialMaps(burlap(), 1, 1.6), color: toned('burlap', inside ? 0xa98a52 : 0xc2a058) }),
    sack: free(new LitMaterial({ ...pbrMaterialMaps(burlap(), 2, 1), color: toned('burlap', 0x9a835f) })),
    iron: free(new LitMaterial({ ...pbrMaterialMaps(hammered(), 1, 1), color: 0x5b5d63, metalness: 0.75, roughness: 0.55 })),
    steel: free(new LitMaterial({ ...pbrMaterialMaps(steel(), 1, 0.5), color: 0xc6ccd4, metalness: inside ? 0.55 : 0.85, roughness: inside ? 0.42 : 0.35 })),
    leather: free(new LitMaterial({ ...pbrMaterialMaps(leather(), 1, 0.7), color: 0x7a4f30 })),
    madder: free(new LitMaterial({ ...pbrMaterialMaps(wool(), 2, 0.8), color: 0xa2402f })),
    blue: free(new LitMaterial({ ...pbrMaterialMaps(cloth(), 2, 0.8), color: LIVERY, side: DoubleSide })),
    beams: free(new LitMaterial({ ...cabinet, roughnessMap: null, roughness: 1, color: toned('turnery', 0x5d3e28) })),
    darkWood: free(new LitMaterial({ ...cabinet, color: toned('turnery', 0x4b3222) })),
    withy: free(new LitMaterial({ ...pbrMaterialMaps(burlap(), 1, 1.6), color: toned('burlap', 0x8d6d43) })),
    gold: free(new LitMaterial({ color: 0xc79a3e, metalness: 0.8, roughness: 0.38 })),
    page: free(new LitMaterial({ color: 0xd8ccac, roughness: 0.9 })),
    lime: free(new LitMaterial({ color: 0x9c8762, roughness: 0.9 })),
    glazed: free(new LitMaterial({ color: 0x8fa3a0, roughness: 0.32 })),
    copper: free(new LitMaterial({ color: 0xb5663c, metalness: 0.8, roughness: 0.36 })),
    clay: free(new LitMaterial({ ...pbrMaterialMaps(limestone(11), 1, 1), color: toned('limestone', 0x9a5534), roughness: 0.84 })),
    red: free(new LitMaterial({ color: 0xb3341f, roughness: 0.6 })),
    dark: new LitMaterial({ color: 0x0d0b0a, roughness: 1 }),
  };
}

export type FreightMats = ReturnType<typeof freightMats>;

/** The castle's materials: the ward's, or the keep's within (`inside`), whose dressed stone is smooth: out in the weather
 *  it's pitted, and by a fire's light a column of it looked holed. */
export function castleMats(inside = false) {
  let windows: LitMaterial | undefined;
  let farwoods: LitMaterial | undefined;
  let weathered: LitMaterial | undefined;
  let mirror: LitMaterial | undefined;
  let hungOut: LitMaterial | undefined;
  let stallSigns: LitMaterial | undefined;
  // (close-grained cabinet wood: in the wood map's hard latewood lines every board was striped like corduroy)
  const cabinet = cabinetWood();
  // (matt: a lamp in the room behind a shelf glinted off the boxes on it)
  const paint = { ...cabinet, roughnessMap: null, roughness: 1 };
  const oak = { ...cartWood(), map: surface('oak') };
  const cargo = freightMats(inside, cabinet, oak);
  const carved = pbrMaterialMaps(carving(), 1, 1);
  const lime = pbrMaterialMaps(limewash(), 1, 0.7);
  const trodden = pbrMaterialMaps(soil(), 1, 0.9);
  let velvet: LitMaterial | undefined, crimson: LitMaterial | undefined, pile: LitMaterial | undefined;
  let roofFlags: LitMaterial | undefined;
  const dyed = (color: number) => free(new LitMaterial({ map: surface('velvet'), color, roughness: 0.9 }));
  const planked = pbrMaterialMaps(floorboards(), 0.36, 0.38);
  return {
    /** the rugs, the tapestries, and what's painted small: shields' faces, books' pages, letters, a globe */
    get leaded() { return windows ??= leadedGlass(); },
    get stallSigns() { return stallSigns ??= paintSigns(STALLS.map(({ name }) => name)); },
    get rug() { return sheetMat(RUG_SHEET, { rough: 1 }); },
    get hanging() { return sheetMat(HANGING_SHEET, { rough: 0.95, back: true }); },
    get painted() { return sheetMat(PAPER_SHEET, { rough: 0.75 }); },
    /** the beds' blankets and the linen (`woollens.ts`) */
    get woollen() { return sheetMat(WOOLLEN_SHEET, { rough: 1, back: true }); },
    /** the same sheet's linen hung out, its folds' shade in its vertices */
    get hungLinen() { return hungOut ??= free(new LitMaterial({ map: sheetTexture(WOOLLEN_SHEET), roughness: 1, side: DoubleSide, vertexColors: true })); },
    /** two woven landscapes, a written page, two charts and two carpets */
    get pass() { return surfaceMat('pass'); },
    /** the Marshal's stag (`workedStag.ts`) */
    get stag() { return sheetMat(STAG_SHEET, { rough: 1 }); },
    get valley() { return surfaceMat('valley'); },
    get chart() { return surfaceMat('chart'); },
    get carpet() { return surfaceMat('rug'); },
    get wine() { return surfaceMat('wine'); },
    wall: new LitMaterial({ ...courses(1), color: 0xb0aa9e, userData: { bulk: true } }),
    keep: new LitMaterial({ ...courses(1.1), color: 0xc6bba7, userData: { bulk: true } }),
    trim: new LitMaterial({ ...pbrMaterialMaps(limestone(11), 1, inside ? 0.6 : 1), color: toned('limestone', inside ? 0xb3a78f : 0xaaa08c) }),
    /** the trim's stone darkening as it's cut in, by its vertices */
    recess: new LitMaterial({ ...pbrMaterialMaps(limestone(11), 1, 1), color: toned('limestone', 0xaaa08c), vertexColors: true }),
    /** the great stair's stone and the balustrades', dressed smooth */
    marble: new LitMaterial({ map: marbleMap(), color: 0xd4c6ac, roughness: 0.5 }),
    /** the same for a fluted shaft, its hollows darker in its vertices */
    fluted: new LitMaterial({ map: marbleMap(), color: 0xd4c6ac, roughness: 0.5, vertexColors: true }),
    /** blue marble, set in a floor of the pale */
    bluestone: new LitMaterial({ map: marbleMap(), color: 0x2c4877, roughness: 0.55 }),
    slate: new LitMaterial({ ...pbrMaterialMaps(slate(33, 2, 2), 1, 1.3), color: toned('slate', 0x474e5b), userData: { bulk: true } }),
    cobbles: new LitMaterial({ ...pbrMaterialMaps(cobblestone(), 1, 2), color: toned('cobbles', 0x857d72), vertexColors: true }),
    earth: new LitMaterial({ ...trodden, map: quietEarth(trodden.map), color: toned('soil', 0x7f6a4c) }),
    /** the ward's own earth, tinted by what happens on it, and what's dropped on it (`earthworks.ts`); standing water */
    ground: new LitMaterial({ ...trodden, map: quietEarth(trodden.map), color: toned('soil', 0x9a7f5a), vertexColors: true }),
    litter: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95 }),
    puddle: new LitMaterial({ vertexColors: true, roughness: 0.3 }),
    /** the earth where it's wet */
    damp: new LitMaterial({ ...trodden, color: toned('soil', 0x67543a), roughness: 0.7 }),
    sand: new LitMaterial({ ...pbrMaterialMaps(soil(), 1, 0.35), map: surface('sand'), color: 0xd8c8a6, vertexColors: true }),
    /** the pass's ground, painted by its look from what each corner tells it (`pass/sheet.ts`) */
    get highland() { return highland(); },
    /** the Marshal's long glass, her wardrobe seen in it */
    get herGlass() { return mirror ??= herGlass(); },
    get tarn() { return tarnWater(); },
    /** oak that has stood out in the weather, silvered (its picture is red, so its colour isn't) */
    get weathered() { return weathered ??= free(new LitMaterial({ ...oak, color: 0x727470 })); },
    /** the woods up its mountains, a picture a tree (`pass/farWoods.ts`) */
    get farwoods() { return farwoods ??= new LitMaterial({ map: treeSheet(), alphaTest: 0.4, vertexColors: true, roughness: 1 }); },
    lawn: new LitMaterial({ ...pbrMaterialMaps(soil(), 1, 0.7), color: toned('soil', 0x4f7030) }),
    gravel: new LitMaterial({ ...pbrMaterialMaps(soil(), 1, 0.5), map: surface('gravel'), color: 0xd6c9ac, vertexColors: true }),
    /** great slabs: the towers' tops and the keep's floors, with boards in the rooms off its hall */
    flags: new LitMaterial({ ...pbrMaterialMaps(castleStone('slabs'), HALF_WIDE, 0.8), color: 0x8e8375 }),
    /** the same laid on the keep's roof, the weather in its vertices (`roofFlags.ts`) */
    get roofFlags() { return roofFlags ??= new LitMaterial({ ...pbrMaterialMaps(castleStone('slabs'), HALF_WIDE, 0.8), color: 0x8e8375, vertexColors: true }); },
    floor: new LitMaterial({ ...planked, map: quietBoards(planked.map), color: toned('floorboards', 0x6b4a2e) }),
    /** the keep's inner walls, dressed stone, and the rooms' over their panelling, limewashed */
    plaster: new LitMaterial({ ...courses(0.7), color: 0xddd1b7 }),
    limewash: new LitMaterial({ ...lime, map: quietLime(lime.map), color: toned('limewash', 0xcdb992) }),
    /** the garden's rocks, the Thornwood's own, and the slide's, freshly split: no moss on them yet */
    rubble: new LitMaterial({ ...pbrMaterialMaps(limestone(11), 0.7, 1.5), color: toned('limestone', 0x7b7468) }),
    stone: free(new LitMaterial({ ...pbrMaterialMaps(granite(7), 1, 1), color: toned('granite', 0x8c8780) })),
    timber: cargo.timber,
    planks: cargo.planks,
    /** walnut carved and gilt (core/carving.ts), and the same carvings cut in stone */
    carved: free(new LitMaterial({ ...carved })),
    carvedStone: free(new LitMaterial({ map: stoneShading(carved.map), normalMap: carved.normalMap, normalScale: carved.normalScale, color: 0xe6d9bf,
      roughness: 0.85 })),
    /** damask in the Marshal's blue and in red */
    get velvet() { return velvet ??= dyed(DYES.velvet); },
    get crimson() { return crimson ??= dyed(DYES.crimson); },
    /** velvet and plain cloth hung in folds, their dye and the shade between the folds in the vertices (`DYES`) */
    get velvetFolds() { return pile ??= free(new LitMaterial({ map: surface('velvet'), color: 0xffffff, roughness: 0.9, vertexColors: true })); },
    folds: free(new LitMaterial({ ...pbrMaterialMaps(cloth(), 2, 0.8), color: 0xffffff, vertexColors: true })),
    /** a looking glass: its own pale depth, a sheen across it, in its vertices (`comforts.ts` `mirror`) */
    glass: free(new LitMaterial({ color: 0xffffff, roughness: 0.4, vertexColors: true })),
    /** what slates are nailed to; no ghost of a roof shows it (cutaway.ts) */
    boards: free(new LitMaterial({ ...pbrMaterialMaps(boards(), 1, 0.8), color: toned('boards', 0x7d6040), userData: { under: true } })),
    /** a ceiling's boards, as the floors' are: in the plank map's broad grain they read as corrugated iron */
    ceiling: new LitMaterial({ ...planked, map: quietBoards(planked.map), color: toned('floorboards', 0x6f5136), roughness: 1 }),
    bark: free(new LitMaterial({ ...pbrMaterialMaps(bark(), [1, 1], 1), color: new Color(1.9, 1.75, 1.6), roughness: 1 })),
    /** a cherry's bark, paler and redder: a tree in flower's boughs in the dark one read as holes through its petals */
    cherry: free(new LitMaterial({ ...pbrMaterialMaps(bark(), [1, 1], 0.8), color: new Color(3.9, 2.9, 2.5), roughness: 1 })),
    /** straw combed one way: a roof's, weathered, and what the horses eat and lie on */
    thatch: free(new LitMaterial({ map: surface('straw'), color: 0xffffff, vertexColors: true, roughness: 1, side: DoubleSide })),
    get hay() { return surfaceMat('straw'); },
    straw: cargo.straw,
    sack: cargo.sack,
    /** plaited rushes, their seams darker in the vertices */
    rushes: free(new LitMaterial({ ...pbrMaterialMaps(burlap(), 1, 1.6), color: toned('burlap', 0xb0935f), vertexColors: true })),
    iron: cargo.iron,
    /** cast iron black from the fire */
    cast: free(new LitMaterial({ ...pbrMaterialMaps(granite(7), 2, 0.6), color: 0x3a3734, metalness: 0.15, roughness: 0.8 })),
    // (duller indoors: nearly all mirror, with only the dark of a room to show, a suit by the stair was a black shape)
    steel: cargo.steel,
    /** riveted mail, and a winter cloak's fur */
    mail: free(new LitMaterial({ ...pbrMaterialMaps(mail(), 3, 1), color: 0xb4bac2, metalness: 0.3, roughness: 0.8, side: DoubleSide })),
    fur: free(new LitMaterial({ ...pbrMaterialMaps(fur(), 2, 1), color: 0xd8ccb4, roughness: 0.95 })),
    /** a blade's flat from the forge, too broad to be polished: it would throw a lamp back whole */
    forged: free(new LitMaterial({ ...pbrMaterialMaps(steel(), 1, 0.5), color: 0x868c96, metalness: 0.5, roughness: 0.62 })),
    leather: cargo.leather,
    /** a bed's blankets, and pewter */
    blanket: free(new LitMaterial({ ...pbrMaterialMaps(wool(), 2, 0.8), color: 0x3f5c86 })),
    madder: cargo.madder,
    /** a roof's lead, dull from the weather */
    lead: free(new LitMaterial({ color: 0x7c8186, metalness: 0.2, roughness: 0.75 })),
    pewter: free(new LitMaterial({ color: 0x918e86, metalness: 0.68, roughness: 0.5 })),
    canvas: free(new LitMaterial({ ...pbrMaterialMaps(cloth(), 2, 0.8), color: 0xd9cba8, side: DoubleSide })),
    blue: cargo.blue,
    /** the garrison's cloth in pleats, darker between them in its vertices */
    pleated: free(new LitMaterial({ ...pbrMaterialMaps(cloth(), 2, 0.8), color: 0x3f5f8f, vertexColors: true, side: DoubleSide })),
    /** painted wood, as old as the castle */
    paintBlue: free(new LitMaterial({ ...paint, color: toned('turnery', 0x34506f) })),
    /** the joists' oak, dull with smoke: a shine along one read as varnish */
    beams: cargo.beams,
    /** bog oak, for an inlay's ground */
    darkWood: cargo.darkWood,
    /** peeled withies */
    withy: cargo.withy,
    /** wool dyed with weld */
    ochre: free(new LitMaterial({ ...pbrMaterialMaps(cloth(), 2, 0.8), color: 0xa9792f })),
    paintRed: free(new LitMaterial({ ...paint, color: toned('turnery', 0x6d2c22) })),
    paintGreen: free(new LitMaterial({ ...paint, color: toned('turnery', 0x3d5539) })),
    banner: free(new LitMaterial({
      map: bannerCloth(256, 512, [36, 58, 92]), alphaTest: 0.5, roughness: 0.9, side: DoubleSide,
    })),
    gold: cargo.gold,
    /** gilt handled for years, for what stands close under a lamp: bright, it was one white streak */
    wornGold: free(new LitMaterial({ color: 0xa67f36, metalness: 0.7, roughness: 0.62 })),
    page: cargo.page,
    /** a carved model's wood, pale but no page: it stands near a lamp */
    lime: cargo.lime,
    bread: free(new LitMaterial({ ...pbrMaterialMaps(burlap(), 1, 0.5), color: toned('burlap', 0xa8682c) })),
    /** a loaf's inside, a cheese's rind and copper pans */
    /** a loaf's crust: baked dark on top, pale in its cuts, in its vertices */
    crust: free(new LitMaterial({ ...pbrMaterialMaps(burlap(), 1, 0.3), map: null, color: 0xffffff, vertexColors: true, roughness: 0.8 })),
    /** grain in a bin */
    get grain() { return free(new LitMaterial({ ...pbrMaterialMaps(soil(), 2, 0.5), color: toned('soil', 0xc19a58) })); },
    get barley() { return free(new LitMaterial({ ...pbrMaterialMaps(soil(), 2, 0.5), color: toned('soil', 0xa87a40) })); },
    crumb: free(new LitMaterial({ color: 0xd9bd86, roughness: 0.95 })),
    cheese: free(new LitMaterial({ color: 0xc08a35, roughness: 0.7 })),
    glazed: cargo.glazed,
    copper: cargo.copper,
    /** a ham's skin, its fat and its flesh are its vertices' (food.ts) */
    ham: free(new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.78 })),
    turnip: free(new LitMaterial({ color: 0x7d4668, roughness: 0.6 })),
    clay: cargo.clay,
    /** the oven's daub, smoked where its corners say */
    daub: free(new LitMaterial({ ...lime, color: toned('limewash', 0xb08a62), vertexColors: true, roughness: 0.95 })),
    firebrick: new UnlitMaterial({ map: surface('firebrick') }),
    wax: new LitMaterial({ color: 0xe8dcb8, roughness: 0.6, emissive: new Color(0x5a3a12), emissiveIntensity: 0.6 }),
    flame: new UnlitMaterial({ color: new Color(0xffc060).multiplyScalar(2.6) }),
    get cabbage() { return surfaceMat('cabbage', DoubleSide); },
    leaf: free(new LitMaterial({ color: 0x4d7a35, roughness: 0.85, side: DoubleSide })),
    red: cargo.red,
    water: new LitMaterial({ color: 0x26383c, roughness: 0.08, metalness: 0.2 }),
    // One optical surface. Drawing the far wall too made the jets nearly opaque.
    fallingWater: new LitMaterial({ color: 0x8badbc, roughness: 0.08, metalness: 0.33,
      vertexColors: true, transparent: true, opacity: 0.36, depthWrite: false }),
    waterGlints: new LitMaterial({ color: 0xe5f8ff, roughness: 0.07, transparent: true, opacity: 0.77, depthWrite: false }),
    /** water standing in something round or square, looked down on: its whole picture to a face */
    pool: new LitMaterial({ map: surface('pool'), roughness: 0.34, metalness: 0.05 }),
    dark: cargo.dark,
    /** the council's model: its stone, its hill and its road, painted plaster */
    modelStone: free(new LitMaterial({ color: 0x776a54, roughness: 0.95 })),
    modelTurf: free(new LitMaterial({ color: 0x434d29, roughness: 1 })),
    modelEarth: free(new LitMaterial({ color: 0x7a5f3a, roughness: 1 })),
    /** what's burning on a bed of coals, and what has burnt */
    ember: new UnlitMaterial({ color: new Color(0xe8420c).multiplyScalar(1.15) }),
    char: new LitMaterial({ color: 0x191413, roughness: 1 }),
    ash: free(new LitMaterial({ color: 0x4d463f, roughness: 1 })),
    /** a feather's vanes, seen from either side */
    plume: new LitMaterial({ color: 0xb9b2a2, roughness: 0.9, side: DoubleSide }),
    /** pale stone in its own shade: what's cut deep in it */
    stoneShade: new LitMaterial({ color: 0x5b5040, roughness: 1 }),
    /** a lit window's glow, and a lantern's */
    window: new LitMaterial({ color: 0x20150a, emissive: new Color(0xffb860), emissiveIntensity: 0.9, roughness: 0.4 }),
    /** iron at a forging heat */
    glowing: new UnlitMaterial({ color: new Color(0xff7420).multiplyScalar(1.25) }),
    hot: new UnlitMaterial({ color: new Color(0xff7a28).multiplyScalar(2.4) }),
  };
}

export type CastleMats = ReturnType<typeof castleMats>;
export type { Material };
