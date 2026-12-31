// Odo commissions one of each design per Homestead. The price is paid in carried gear like a curio.
import { HOME_LOFT, TABLE_SPOTS, CURIO_WORTH, type DecorId } from '../../data/decor.ts';
import { PICTURES, type Frame } from './gallery.ts';

export const CURIO_DELIVERY_MS = 2 * 60 * 1000;
export const DELIVERY_MS = 5 * 60 * 1000;
export const TABLETOPS = ['Bare', 'Field notes', 'Wildflowers', 'Star dial'] as const;
export const FINISHES = {
  tableArt: PICTURES,
  deskArt: PICTURES,
  loftArt: PICTURES,
  floor: ['Honey oak', 'Walnut', 'White oak', 'Flagstone', 'Parquet', 'Check stone', 'Smoked oak', 'Birch', 'Rosewood', 'Dark parquet', 'Blue slate', 'Jade tile'],
  walls: ['Limewash', 'Sage', 'Terracotta', 'Slate blue', 'Stone', 'Timber', 'Ivory', 'Sand', 'Greige', 'Ash grey', 'Charcoal', 'Olive', 'Dusty rose', 'Indigo', 'River stone'],
  stairs: ['Oak', 'Turned wood', 'Ironwork', 'Brass rings', 'Twin spindles'],
  light: ['Firelight', 'Sunrise', 'Moonlight', 'Candlelight', 'Daylight', 'Dusk'],
  colour: ['Claret', 'Peacock', 'Fir green', 'Saffron', 'Sapphire', 'Plum', 'Ivory', 'Rose', 'Graphite', 'Mint'],
};
export type Finish = keyof typeof FINISHES;
// Keep saved preset indices stable. Custom colours occupy a separate 24-bit range.
export const CUSTOM = 0x1000000;
export const swatches: Record<Exclude<Finish, Frame>, number[]> = {
  floor: [0x9c8067, 0x734334, 0xf7e2be, 0xc0bdb5, 0xd1a77e, 0xdedbd1, 0x554942, 0xffedcf, 0xad6155, 0x725348, 0x718599, 0x82b8a5],
  walls: [0xc3b9ad, 0x87af98, 0xc17e60, 0x728eb7, 0xe6dbca, 0xab805e, 0xfff8e9, 0xd1b797, 0xb5a99c, 0x929799, 0x545459, 0x969d64, 0xd39791, 0x58618d, 0x8ba2ab],
  stairs: [0x976038, 0xcc9358, 0x494348, 0xd79f4e, 0x795034],
  light: [0xffbf75, 0xffe6c5, 0x9fbfff, 0xffa453, 0xfff9ef, 0xe4b2ee],
  colour: [0x9d213b, 0x15798c, 0x38704c, 0xd29126, 0x31559b, 0x73336d, 0xfff1cf, 0xcc637f, 0x383338, 0x89d6b3],
};
export const finishRGB = (key: Exclude<Finish, Frame>, value: number) =>
  value >= CUSTOM ? value - CUSTOM : swatches[key][value];
export type Palette = Partial<Record<Finish, number>>;

function piece(name: string, line: string, w: number, d: number, count: number, rarity: 'magic' | 'rare' | 'epic', top = 0, rug = false) {
  return { name, line, w, d, cost: [count, rarity] as const, price: count * CURIO_WORTH[rarity], top, rug, interaction: '',
    x: 0, z: 0, store: true, ordered: true };
}

function interactive(interaction: string, name: string, line: string, w: number, d: number,
  count: number, rarity: 'magic' | 'rare' | 'epic') {
  return { ...piece(name, line, w, d, count + 1, rarity), interaction };
}

export const birds = ['aviary', 'macaw', 'blueTit', 'barnOwl'] as const;
export type Pavilion = typeof birds[number];

// The existing commissions keep their prices. The same verb appears on the card and at home.
export const mechanisms = {
  apothecary: { verb: 'Brew spring', tall: 1.39 },
  beacon: { verb: 'Kindle starlight', tall: 1.63 },
  clock: { verb: 'Strike twelve', tall: 2.36 },
  harp: { verb: 'Sweep the strings', tall: 1.74 },
  music: { verb: 'Free the songbird', tall: 1.46 },
  orrery: { verb: 'Wind the planets', tall: 1.65 },
  telescope: { verb: 'Find the sky whale', tall: 1.76 },
  tideGlobe: { verb: 'Chart a course', tall: 1.31 },
  voyager: { verb: 'Set sail', tall: 1.64 },
  wheel: { verb: 'Spin sun silk', tall: 1.31 },
};
export type Mechanism = keyof typeof mechanisms;
export const mechanismIds = Object.keys(mechanisms) as Mechanism[];

const bed = HOME_LOFT.bed;
const bedW = bed.x1 - bed.x0, bedD = bed.z1 - bed.z0;

export const CATALOGUE = {
  trestle: piece(TABLE_SPOTS['top-trestle'].name, 'Rustic · Pegged oak trestles, breadboard ends and a woven runner.', 1.68, .86, 3, 'magic', TABLE_SPOTS['top-trestle'].at[1]),
  wing: interactive('Sit down', 'Regent’s chair', 'Noble · Buttoned velvet, brass nails and turned walnut feet.', .86, .84, 3, 'rare'),
  atlas: piece('Atlas cabinet', 'Scholar · Bound volumes, map drawers and a brass orrery.', 1.32, .54, 4, 'rare'),
  lodge: piece('Wayfarer’s trunk', 'Hunter · A rolled plaid, saddle leather and brass buckles.', 1.14, .64, 2, 'rare'),
  beacon: piece('Vesper lamp', 'Arcane · A faceted crystal held in a cage of gilded rings.', .6, .6, 2, 'epic'),
  marble: piece(TABLE_SPOTS['top-marble'].name, 'Royal · A pale stone slab above a gilded sunburst.', 1.42, .6, 3, 'epic', TABLE_SPOTS['top-marble'].at[1]),
  sofa: interactive('Sit down', 'Garnet sofa', 'Regal · A scalloped crest, deep buttoned velvet and two piped cushions.', 1.92, .85, 4, 'epic'),
  footstool: interactive('Sit down', 'Rose ottoman', 'Regal · Fluted velvet, a braided border and tasseled corners.', .88, .64, 2, 'magic'),
  bench: interactive('Sit down', 'Cypress settle', 'Garden · A spindle bench with scrolled ends and embroidered bolsters.', 1.62, .68, 3, 'rare'),
  clock: piece('Equinox clock', 'Scholar · A painted sun dial and a pendulum behind brass tracery.', .68, .5, 4, 'epic'),
  apothecary: piece('Herbalist’s chest', 'Workshop · Labelled drawers, stopper jars and a mortar of green stone.', 1.25, .6, 3, 'rare'),
  bureau: piece('Poet’s bureau', 'Scholar · Pigeonholes, sealed letters and an open writing slope.', 1.38, .81, 4, 'rare'),
  tideGlobe: piece('Tide globe', 'Mariner · Charted coasts on a tilted sphere in a graduated ring.', .94, .94, 3, 'epic'),
  telescope: piece('Star finder', 'Mariner · A telescoping brass tube with a leather cradle and tripod.', 1.35, 1.14, 4, 'rare'),
  harp: piece('Lark harp', 'Music · A swept neck and gilded soundbox with copper strings.', 1.02, .54, 3, 'epic'),
  citrus: piece('Sun orchard', 'Garden · A fruiting orange tree in a painted terracotta planter.', .71, .71, 3, 'rare'),
  fern: piece('Fern pedestal', 'Garden · Arching fern fronds spilling over a fluted jade urn.', .52, .52, 3, 'magic'),
  aviary: interactive('Call the bird to your shoulder', 'Dove pavilion', 'Garden · A white dove rests on a swing between wing stretches.', .76, .76, 3, 'rare'),
  macaw: interactive('Call the bird to your shoulder', 'Scarlet macaw', 'Garden · A long-tailed parrot whistles from a copper palm house.', .84, .84, 4, 'epic'),
  blueTit: interactive('Call the bird to your shoulder', 'Blue tit', 'Garden · A tiny songbird hops along the bough of a flowering cage.', .66, .66, 3, 'rare'),
  barnOwl: interactive('Call the bird to your shoulder', 'Barn owl', 'Garden · A heart-faced owl watches from under a canopy of stars.', .81, .81, 3, 'epic'),
  screen: piece('Heron screen', 'Dressing room · A three-panel landscape of reeds and flying herons.', 1.68, .52, 4, 'rare'),
  mirror: piece('Moonglass', 'Dressing room · An oval of silvered glass in a freestanding frame.', .94, .61, 2, 'rare'),
  vanity: piece('Pearl vanity', 'Dressing room · A triptych of mirrors, scent bottles and a jewel box.', 1.36, .64, 4, 'epic'),
  cart: piece('Tea trolley', 'Hearth · Porcelain service on a two-tier cart with spoked wheels.', 1.23, .64, 3, 'rare'),
  cellar: piece('Cellar rack', 'Hearth · Cross-braced oak cradles bottles under an iron-bound cask.', 1.23, .72, 4, 'rare'),
  hutch: piece('Willow dresser', 'Hearth · Blue-rimmed plates, cups and glazed pitchers above paneled doors.', 1.42, .58, 4, 'rare'),
  fountain: piece('Lily fountain', 'Court · Water spills between two stone bowls of floating lilies.', 1.18, 1.18, 4, 'epic'),
  music: piece('Songbird box', 'Music · A pinned cylinder and a little gold bird on a marquetry stand.', .9, .58, 3, 'epic'),
  mosaic: piece(TABLE_SPOTS['top-mosaic'].name, 'Mariner · A compass rose inlaid in a round table on a carved pedestal.', 1.1, 1.1, 3, 'rare', TABLE_SPOTS['top-mosaic'].at[1]),
  rack: piece('Weapons rack', 'Hall · One equipped weapon for each hero in this save.', 1.43, 0.54, 3, 'rare'),
  weaponCase: piece('Weapon display case', 'Hall · Your equipped weapon, fitted under glass.', 1.57, 0.63, 4, 'epic'),
  armour: piece('Armour stand', 'Hall · Your worn headgear, chest armour and gloves.', 0.94, 0.63, 4, 'epic'),
  spinet: interactive('Play the piano', 'Rosewood spinet', 'Music · Sit at the keys and play Für Elise.', 1.68, 0.79, 4, 'epic'),
  loom: piece('Tapestry loom', 'Workshop · A stag in moonlit woods and spools of dyed yarn.', 1.37, 0.69, 3, 'rare'),
  wheel: piece('Spinning wheel', 'Workshop · A double-rimmed wheel, flax, treadle and bobbin.', 1.25, 0.64, 3, 'magic'),
  voyager: piece('Voyager model', 'Mariner · A three-masted ship with billowing sails on a carved cradle.', 1.69, 0.66, 4, 'epic'),
  chart: piece('Navigator’s board', 'Mariner · A framed sea chart, brass dividers and rolled maps.', 1.35, 0.73, 3, 'rare'),
  orrery: piece('Celestial engine', 'Scholar · A brass solar system of tilted orbits, moons and planets.', 1.38, 1.38, 4, 'epic'),
  kettle: interactive('Pour and drink a cup', 'Copper still', 'Workshop · A hammered copper vessel, coiled pipe and catching jug.', 1.24, 0.65, 3, 'rare'),
  oven: piece('Baker’s counter', 'Hearth · Crusted loaves, braided bread, flour and a rolling pin.', 1.57, 0.79, 3, 'magic'),
  pantry: piece('Hanging herb shelf', 'Hearth · Lavender, garlic, preserves and five spice drawers.', 1.3, 0.59, 3, 'rare'),
  rose: piece('Rose trellis', 'Garden · Crimson climbing roses on an arched lattice in a stone trough.', 1.32, 0.56, 3, 'rare'),
  lantern: interactive('Release the fireflies', 'Firefly lantern', 'Garden · A little constellation of lights in a pierced copper pagoda.', 0.83, 0.83, 3, 'epic'),
  chaise: interactive('Sit down', 'Peacock chaise', 'Salon · Teal upholstery with a silk cushion and a fringed throw.', 1.87, 0.78, 4, 'rare'),
  garnetWeave: piece('Garnet carpet', 'A knotted ruby field with ivory vines, gilt rosettes and a central star.', 2.8, 1.86, 3, 'rare', 0, true),
  reedWeave: piece('Reed runner', 'Three lozenges in a trail of willow leaves. Narrow enough for the loft.', 1.7, .6, 2, 'magic', 0, true),
  nightWeave: piece('Midnight carpet', 'An indigo garden of gilded stars, pale petals and woven borders.', 2.16, 1.44, 3, 'epic', 0, true),
  briarBed: interactive('Lie down and sleep', 'Briar bed', 'Tufted wine velvet, a walnut crest and a quilt of garnet stars.', bedW, bedD, 4, 'epic'),
  willowBed: interactive('Lie down and sleep', 'Willow bed', 'Honey oak spindles, leaf-green linen and a handwoven coverlet.', bedW, bedD, 3, 'rare'),
  moonBed: interactive('Lie down and sleep', 'Moonrise bed', 'An arched iron headboard, brass moons and a blue silk quilt.', bedW, bedD, 3, 'epic'),
  posyTable: piece(TABLE_SPOTS['top-posyTable'].name, 'An embroidered round top and a turned oak stem for a narrow corner.', .51, .51, 2, 'magic', TABLE_SPOTS['top-posyTable'].at[1]),
  pearlTable: piece(TABLE_SPOTS['top-pearlTable'].name, 'A small marble top, a deep drawer and a brass drop pull.', .56, .44, 2, 'rare', TABLE_SPOTS['top-pearlTable'].at[1]),
  starTable: piece(TABLE_SPOTS['top-starTable'].name, 'An octagonal tray with a compass rose and an openwork brass base.', .52, .52, 2, 'epic', TABLE_SPOTS['top-starTable'].at[1]),
  lancet: interactive('Sit down', 'Clover chair', 'A pointed oak back, pierced quatrefoils and wedged rails.', 0.8, 0.76, 3, 'rare'),
  hart: interactive('Sit down', 'White Hart seat', 'A branching stag carved in relief above a knotted oak apron.', 0.85, 0.75, 4, 'rare'),
  thorn: interactive('Sit down', 'Briar throne', 'A high emerald seat framed in polished antlers and young leaves.', 1, 0.88, 4, 'epic'),
  coral: interactive('Sit down', 'Coral settee', 'Silk rolls, tasseled pillows and ivory columns on caster feet.', 2.02, 0.8, 3, 'epic'),
  vesperBed: interactive('Lie down and sleep', 'Nightfall bed', 'Twisted black posts, a pointed arcade and a claret coverlet.', bedW, bedD, 4, 'epic'),
  feast: piece(TABLE_SPOTS['top-feast'].name, 'Iron-bound oak boards on two pierced trestles.', 2.12, 0.96, 4, 'rare', TABLE_SPOTS['top-feast'].at[1]),
  octagon: piece(TABLE_SPOTS['top-octagon'].name, 'An eight-sided top of bookmatched walnut on a fluted column.', 1.18, 1.18, 3, 'rare', TABLE_SPOTS['top-octagon'].at[1]),
  braid: piece(TABLE_SPOTS['top-braid'].name, 'A low oak table with a braided rail and pegged feet.', 1.24, 0.72, 3, 'magic', TABLE_SPOTS['top-braid'].at[1]),
  fold: piece(TABLE_SPOTS['top-fold'].name, 'A compact leather writing surface with crossed legs and brass pins.', 0.62, 0.52, 2, 'magic', TABLE_SPOTS['top-fold'].at[1]),
  lily: piece(TABLE_SPOTS['top-lily'].name, 'A jade top cradled by bronze leaves and curled lily stems.', 0.56, 0.56, 2, 'epic', TABLE_SPOTS['top-lily'].at[1]),
  wardens: piece('Wardens’ cupboard', 'Two carved sentinels guard a pair of painted shields.', 1.18, 0.59, 4, 'epic'),
  coffer: piece('Pilgrim’s coffer', 'A barrel lid, iron straps and a great chased lock.', 1.15, 0.62, 3, 'rare'),
  roseLight: piece('Rose window', 'Freestanding tracery filled with ruby and sapphire glass.', 1.23, 0.49, 4, 'epic'),
  vigil: piece('Vigil lamp', 'Seven warm lights on scrolling arms of blackened brass.', 0.92, 0.57, 3, 'rare'),
  bower: piece('Wisteria arch', 'Hanging sprays of lilac over a lattice planted in two urns.', 1.63, 0.77, 4, 'epic'),
} satisfies Record<string, ReturnType<typeof piece>> & Partial<Record<DecorId, never>>;
for (const id of mechanismIds) CATALOGUE[id].interaction = mechanisms[id].verb;
export type Design = keyof typeof CATALOGUE;
export const designs = Object.keys(CATALOGUE) as Design[];
export const isDesign = (id: string): id is Design => Object.hasOwn(CATALOGUE, id);
/** Delivery due at this epoch millisecond, zero once collected. Absent means never ordered. */
export type Orders = Partial<Record<Design, number>>;
