// Odo's curios (from play, Kenneth's: "in Odo's shop you can buy jewellery, gems and some other display pieces... each
// one bought is placed somewhere in the house of records, purely as decor"): what each piece is, what he asks for it,
// where it stands in his shop for sale (world/shopDecor.ts, game/decorShop.ts), and the house of records' display spots
// on its own furniture that a piece bought may stand on, so many at once (world/recordsDecor.ts; arranged by the
// player, ui/screens/curios). Paid for in gear, as his trade is (loot/decor.ts): no coin. Decor only: a piece gives no
// stat, no power, nothing a run reads. Each model is world/decor/<id>.ts.
import type { VillageObject } from './village';

declare module './village' {
  interface VillageUses { curios: true; decor: true }
}

/** The pieces, each a model of its own (world/decor/<id>.ts). */
export const DECOR_IDS = [
  'armillary', 'bell', 'brooch', 'candlesticks', 'chessSet', 'compass', 'crown', 'crystals', 'dagger', 'gemDish',
  'goblet', 'handMirror', 'hourglass', 'inkwellSet', 'musicBox', 'owl', 'pearls', 'pocketWatch', 'ring',
  'sapphireRing', 'ship', 'signetRing', 'snuffBox', 'spyglass',
] as const;
export type DecorId = (typeof DECOR_IDS)[number];

/**
 * A piece: its name, a line on it (the buy card's), what Odo asks for it (worth in the cheapest common's, as his trade's
 * prices are: `worth` in loot/merchant.ts), and the display spot it takes as it's bought, while that's free.
 */
export interface DecorDef { name: string; line: string; price: number; spot: SpotId }

/**
 * Every piece. Priced low, a few commons or a magic or two (a common of level 1 is worth 1, a magic 2): it's decor, not
 * power, and gear is what a hero comes to Odo for.
 */
export const DECOR: Record<DecorId, DecorDef> = {
  armillary: { name: 'Brass Armillary', line: 'A little armillary sphere of brass rings turning on its stand.', price: 5,
    spot: 'mantel-5' },
  bell: { name: 'Brass Hand Bell', line: 'A hand bell of polished brass with a turned wooden handle, on its block.', price: 3,
    spot: 'bookcase-door-2' },
  brooch: { name: 'Moonstone Brooch', line: 'A silver brooch round a pale moonstone, on a velvet pad.', price: 2,
    spot: 'desk' },
  candlesticks: { name: 'Brass Candlesticks', line: 'A pair of turned brass candlesticks, their tapers new.', price: 2,
    spot: 'mantel-1' },
  chessSet: { name: 'Carved Chess Set', line: 'A little board of dark and pale squares, the pieces carved in ivory and ebony.', price: 6,
    spot: 'bookcase-trophies-1' },
  compass: { name: 'Brass Compass', line: 'A mariner\'s compass in its open brass case, its needle quivering.', price: 4,
    spot: 'bookcase-door-3' },
  crown: { name: 'Gem-set Crown', line: 'A small gold crown set with rubies and sapphires, on its velvet cushion.', price: 6,
    spot: 'bookcase-trophies-2' },
  crystals: { name: 'Amethyst Cluster', line: 'A cluster of amethyst crystals grown from a stone base.', price: 4,
    spot: 'mantel-6' },
  dagger: { name: 'Ornate Dagger', line: 'A gilt-hilted dagger with a garnet pommel, cradled on its stand.', price: 4,
    spot: 'bookcase-trophies-3' },
  gemDish: { name: 'Dish of Loose Gems', line: 'A pewter dish of cut stones, waiting for their settings.', price: 4,
    spot: 'mantel-3' },
  goblet: { name: 'Jewelled Goblet', line: 'A gold goblet set round its bowl with rubies and sapphires.', price: 5,
    spot: 'bookcase-door-4' },
  handMirror: { name: 'Silver Hand Mirror', line: 'A silver hand mirror, its glass bright, propped on a little easel.', price: 4,
    spot: 'bookcase-door-1' },
  hourglass: { name: 'Brass Hourglass', line: 'An hourglass in a brass frame, its sand run through.', price: 3,
    spot: 'mantel-4' },
  inkwellSet: { name: 'Inkwell Set', line: 'A pewter inkwell with a quill and a sand pot on a little tray.', price: 3,
    spot: 'bookcase-trophies-3' },
  musicBox: { name: 'Music Box', line: 'A walnut box, open on its brass comb and pinned drum.', price: 6,
    spot: 'bookcase-door-2' },
  owl: { name: 'Bronze Owl', line: 'A little bronze owl with amber eyes, on a stone plinth.', price: 4,
    spot: 'mantel-2' },
  pearls: { name: 'Pearl Necklace', line: 'A strand of pearls with a sapphire drop, on its velvet bust.', price: 5,
    spot: 'bookcase-door-1' },
  pocketWatch: { name: 'Gold Pocket Watch', line: 'A gold pocket watch with its chain, open on a little stand.', price: 5,
    spot: 'mantel-3' },
  ring: { name: 'Garnet Ring', line: 'A gold ring set with a garnet, in its open case.', price: 3,
    spot: 'mantel-5' },
  sapphireRing: { name: 'Sapphire Ring', line: 'A silver ring set with a sapphire, on its velvet cushion.', price: 3,
    spot: 'mantel-4' },
  ship: { name: 'Miniature Ship', line: 'A little ship under full sail, carved of boxwood, in its cradle.', price: 6,
    spot: 'mantel-2' },
  signetRing: { name: 'Signet Ring', line: 'A heavy gold signet ring, its seal cut flat, on a brass ring stand.', price: 2,
    spot: 'mantel-1' },
  snuffBox: { name: 'Silver Snuff Box', line: 'A round silver snuff box, its lid ajar on the hinge.', price: 3,
    spot: 'desk' },
  spyglass: { name: 'Brass Spyglass', line: 'A brass spyglass with a leather grip, lying in its two forked rests.', price: 4,
    spot: 'mantel-6' },
};

/** How many times his price what's given must be worth for the card to say it's a poor deal: he gives no change, and
 *  a curio may be paid with anything, a legendary too (from play, Kenneth's: "a legendary can pay for a curio... just
 *  a poor deal, with no change given back"). */
export const FAR_OVER = 2;

/** the most a piece takes of a spot (m): across, deep and tall, its holder (a case, a stand, a bust) its own */
export const PIECE_ROOM = { across: 0.3, deep: 0.24, tall: 0.34 };

/** A piece of furniture in a room's frame: where its middle stands (x, z) and how it's turned (rad about y: 0 faces the
 *  door, +z). */
export interface Placed { x: number; z: number; turn: number }

/** Odo's two display stands, either side of the way from his door to his counter, each turned a little to the door's
 *  middle; each stand's top (m: its width, depth and height, the velvet cloth's thickness over it) and how far either
 *  side of its middle its pieces stand: three a stand. */
export const SHOP_STANDS: readonly Placed[] = [{ x: -2.35, z: -0.75, turn: 0.35 }, { x: 2.35, z: -0.75, turn: -0.35 }];
export const SHOP_STAND = { w: 1.0, d: 0.42, top: 0.92, cloth: 0.006, apart: 0.3 };

/** The shop's own furniture a spot is on: his two stands, the hearth's mantel, the strongbox's lid, a crate's top. */
export type ShopOn = 'stand' | 'mantel' | 'strongbox' | 'crate';

/**
 * A spot of Odo's shop (the shop's frame): the furniture it's on, its middle on that top (x, the top's height, z), the
 * way a piece there faces (rad about y: 0 faces the door, +z), how much of the top is its own (m: along it and deep),
 * and where the hero stands to buy (x, z), clear of the furniture and Odo's way along his counter.
 */
export interface ShopSpotDef {
  on: ShopOn; at: readonly [number, number, number]; turn: number; room: readonly [number, number];
  stand: readonly [number, number];
}

/** how far before a spot on a stand the hero stands to buy (m: clear of his stand's circle and his own) */
const BUY_BEFORE = 0.95;
/** the hearth's mantel in the shop: its middle's z (the hearth stands at z 1.1 on the east wall, as the house of records'
 *  at 0.25), its top's height, and how far apart its three spots are */
const SHOP_MANTEL = { x: 3.79, z: 1.1, top: 1.45, pitch: 0.38, before: 1.04 };
/** the strongbox by the door: where its middle stands, how it's turned, the height of its iron lid, how far apart its two
 *  spots are on it and how far before them the hero stands */
const SHOP_STRONGBOX = { x: 1.7, z: 2.0, turn: -0.2, lid: 0.51, apart: 0.21, before: 0.95 };
/** the crate by the door that's second in the stack along the west wall: its middle, its height, where the hero stands */
const SHOP_CRATE = { x: -4.1, z: 2.55, top: 0.5, stand: [-3.3, 2.2] as const };

/** The middle of a stand's spot k (-1, 0, 1) on its cloth. */
function standSpotAt(stand: Placed, k: number): [number, number, number] {
  const [x, z] = inRoom(stand, k * SHOP_STAND.apart, 0);
  return [x, SHOP_STAND.top + SHOP_STAND.cloth, z];
}

/** Every spot of the shop, in the order they're numbered (`shopDecor0`...): three on each stand, three on the mantel,
 *  two on the strongbox, one on the crate. */
export const SHOP_SPOT_DEFS: readonly ShopSpotDef[] = [
  ...SHOP_STANDS.flatMap((stand): ShopSpotDef[] => [-1, 0, 1].map((k) => ({
    on: 'stand', at: standSpotAt(stand, k),
    turn: stand.turn, room: [SHOP_STAND.apart, 0.3] as const, stand: inRoom(stand, k * SHOP_STAND.apart, BUY_BEFORE),
  }))),
  ...[-1, 0, 1].map((k): ShopSpotDef => ({
    on: 'mantel', at: [SHOP_MANTEL.x, SHOP_MANTEL.top, SHOP_MANTEL.z + k * SHOP_MANTEL.pitch], turn: -Math.PI / 2,
    room: [SHOP_MANTEL.pitch, 0.3], stand: [SHOP_MANTEL.x - SHOP_MANTEL.before, SHOP_MANTEL.z + k * SHOP_MANTEL.pitch],
  })),
  ...[-1, 1].map((k): ShopSpotDef => {
    const box: Placed = { x: SHOP_STRONGBOX.x, z: SHOP_STRONGBOX.z, turn: SHOP_STRONGBOX.turn };
    const [x, z] = inRoom(box, k * SHOP_STRONGBOX.apart, 0);
    return {
      on: 'strongbox', at: [x, SHOP_STRONGBOX.lid, z], turn: box.turn, room: [0.4, 0.36],
      stand: inRoom(box, k * SHOP_STRONGBOX.apart, SHOP_STRONGBOX.before),
    };
  }),
  { on: 'crate', at: [SHOP_CRATE.x, SHOP_CRATE.top, SHOP_CRATE.z], turn: Math.PI / 2, room: [0.4, 0.4],
    stand: SHOP_CRATE.stand },
];
/** how many pieces his shop shows at once */
export const SHOP_SPOTS = SHOP_SPOT_DEFS.length;

/** The height a piece's foot stands at on shop spot `i` (m) */
export const shopSpotTop = (i: number): number => SHOP_SPOT_DEFS[i].at[1];

/** How long after the hero leaves the shop (game seconds, `G.time`) a sold spot is stocked again: picked for each sale
 *  between the two. A spot sold is left bare while he's in. */
export const RESTOCK_AFTER = { least: 120, most: 180 };
/** How long the hero must have been out of the shop (game seconds) for Odo to restock every spot, not only those sold:
 *  the stock turns over between visits (from play, Kenneth's: "more of other ones in rotation"). */
export const ROTATE_AFTER = 600;

/** The furniture of the house of records a spot is on: the hearth's mantel, a bookcase's top (each against the west
 *  wall, so shown and hidden with it), the reading desk. */
export type SpotOn = 'mantel' | 'bookcase' | 'desk';

/**
 * A display spot: its name in the placement menu, the furniture it's on, its middle on that top in the room's frame
 * (x, the top's height, z), the way a piece there faces (rad about y: 0 faces the door, +z; each faces into the room),
 * and how much of the top is its own (m: along it and deep), which a piece must stand within, clear of its neighbours'.
 */
export interface DisplaySpot {
  name: string; on: SpotOn; at: readonly [number, number, number]; turn: number; room: readonly [number, number];
}

/**
 * The house of records' display spots, on the room's own furniture (from play, Kenneth's: "no new tables", the pieces
 * on its tables, shelves, cabinets, desk and mantel), clear of what already stands on each and of the trophies' places
 * and plates (the back wall's shields, the east wall's cabinet). The room (world/houses/records.ts): half 4.6 by 3.6.
 * - The hearth's mantel on the east wall (its middle at z 0.25, turned to face west): its shelf's top 1.45 m up, 0.32
 *   deep from 0.65 to 0.97 out of the wall, 2.3 long; six spots along it, left to right facing it. Lit by the fire
 *   under it.
 * - The two bookcases' tops on the west wall, 2.6 m up and 0.38 deep (`bookcase` in world/rooms.ts): the one by the
 *   door 1.5 wide at z 1.9, four spots on it; the one by the trophies 1.2 wide at z -1.7, three; each left to right
 *   facing it. Lit by the west wall's lantern between them.
 * - The reading desk by the door on the east wall: its top 0.76 up, 0.7 deep by 1.1 along, at z 2.2; one spot at its
 *   end by the hearth, its ledger, ink, seal, scrolls and candle beside it (world/recordsDesk.ts).
 * (A window's sill is 0.18 deep, less than a piece's own room, and the cabinet's cornice a crest: neither holds one.)
 */
export const DISPLAY_SPOTS = {
  'bookcase-door-1': {
    name: 'Bookcase by the door, 1st', on: 'bookcase', at: [-4.41, 2.6, 2.44], turn: Math.PI / 2, room: [0.36, 0.36],
  },
  'bookcase-door-2': {
    name: 'Bookcase by the door, 2nd', on: 'bookcase', at: [-4.41, 2.6, 2.08], turn: Math.PI / 2, room: [0.36, 0.36],
  },
  'bookcase-door-3': {
    name: 'Bookcase by the door, 3rd', on: 'bookcase', at: [-4.41, 2.6, 1.72], turn: Math.PI / 2, room: [0.36, 0.36],
  },
  'bookcase-door-4': {
    name: 'Bookcase by the door, 4th', on: 'bookcase', at: [-4.41, 2.6, 1.36], turn: Math.PI / 2, room: [0.36, 0.36],
  },
  'bookcase-trophies-1': {
    name: 'Bookcase by the trophies, 1st', on: 'bookcase', at: [-4.41, 2.6, -1.3], turn: Math.PI / 2,
    room: [0.4, 0.36],
  },
  'bookcase-trophies-2': {
    name: 'Bookcase by the trophies, 2nd', on: 'bookcase', at: [-4.41, 2.6, -1.7], turn: Math.PI / 2,
    room: [0.4, 0.36],
  },
  'bookcase-trophies-3': {
    name: 'Bookcase by the trophies, 3rd', on: 'bookcase', at: [-4.41, 2.6, -2.1], turn: Math.PI / 2,
    room: [0.4, 0.36],
  },
  desk: { name: 'Reading desk', on: 'desk', at: [3.92, 0.76, 1.83], turn: -Math.PI / 2, room: [0.34, 0.3] },
  'mantel-1': { name: 'Mantel, far left', on: 'mantel', at: [3.79, 1.45, -0.7], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'mantel-2': { name: 'Mantel, left', on: 'mantel', at: [3.79, 1.45, -0.32], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'mantel-3': { name: 'Mantel, middle left', on: 'mantel', at: [3.79, 1.45, 0.06], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'mantel-4': { name: 'Mantel, middle right', on: 'mantel', at: [3.79, 1.45, 0.44], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'mantel-5': { name: 'Mantel, right', on: 'mantel', at: [3.79, 1.45, 0.82], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'mantel-6': { name: 'Mantel, far right', on: 'mantel', at: [3.79, 1.45, 1.2], turn: -Math.PI / 2, room: [0.38, 0.3] },
} as const satisfies Record<string, DisplaySpot>;
export type SpotId = keyof typeof DISPLAY_SPOTS;
/** the spots in the placement menu's order: the mantel left to right, the bookcases, the desk */
export const SPOT_IDS: readonly SpotId[] = [
  'mantel-1', 'mantel-2', 'mantel-3', 'mantel-4', 'mantel-5', 'mantel-6', 'bookcase-door-1', 'bookcase-door-2',
  'bookcase-door-3', 'bookcase-door-4', 'bookcase-trophies-1', 'bookcase-trophies-2', 'bookcase-trophies-3', 'desk',
];

/** The most pieces on display at once in the house of records: the rest stay owned, in storage (from play, Kenneth's:
 *  "only so many can be on display at once"). Fewer than the spots, so where each stands is a choice. */
export const DISPLAY_MOST = 12;

/** where the placement menu is opened (the room's frame): the curios lectern (world/curiosLectern.ts) at the west wall by
 *  the door, where the room's own save-slot pedestal stood (from play, Kenneth's: "swap with save slot pedestal, we
 *  don't need it, we already got one near hall of heroes": the village's chronicle on the hall's porch opens the same
 *  save slots), and where its reader stands, east of it, facing the wall (the house's half is 4.6 by 3.6: its x is
 *  -4.6 + 0.9, its z 3.6 - 1.6) */
export const ARRANGE_AT = { at: [-3.7, 2.0] as [number, number], stand: [-2.6, 2.0] as [number, number] };

/** The house of records' object that opens the placement menu (data/houses/records.ts). */
export function arrangeObject(): Omit<VillageObject, 'room'> {
  return {
    id: 'recordsCurios', use: 'curios', at: ARRANGE_AT.at, reach: 1.4, stand: ARRANGE_AT.stand, label: 1.5,
    tall: 1.5, name: 'Curios', verb: 'Arrange curios',
  };
}

/** A point (x, z) of `p`'s own frame in the room's. */
export function inRoom(p: Placed, x: number, z: number): [number, number] {
  const c = Math.cos(p.turn), s = Math.sin(p.turn);
  return [p.x + x * c + z * s, p.z - x * s + z * c];
}

/** how near the hero must be to a spot to buy, and where the card's name hangs over the piece's foot (m) */
const BUY = { reach: 1.2, label: 0.4, tall: 0.38 };

/** The shop's spots as objects to use (data/houses/merchant.ts): each named by the piece on it as it's stocked, and
 *  away while it's bare (game/decorShop.ts). */
export function shopDecorObjects(): Omit<VillageObject, 'room'>[] {
  return SHOP_SPOT_DEFS.map((spot, i) => ({
    id: `shopDecor${i}`, use: 'decor', at: [spot.at[0], spot.at[2]], reach: BUY.reach, stand: [spot.stand[0], spot.stand[1]],
    label: spot.at[1] + BUY.label, tall: spot.at[1] + BUY.tall, name: 'Curio', verb: 'Buy',
  }));
}
