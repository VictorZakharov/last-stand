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
  'brooch', 'candlesticks', 'dagger', 'gemDish', 'goblet', 'hourglass', 'musicBox', 'owl', 'pearls', 'ring',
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
  brooch: { name: 'Moonstone Brooch', line: 'A silver brooch round a pale moonstone, on a velvet pad.', price: 2,
    spot: 'desk' },
  candlesticks: { name: 'Brass Candlesticks', line: 'A pair of turned brass candlesticks, their tapers new.', price: 2,
    spot: 'mantel-1' },
  dagger: { name: 'Ornate Dagger', line: 'A gilt-hilted dagger with a garnet pommel, cradled on its stand.', price: 4,
    spot: 'bookcase-trophies-right' },
  gemDish: { name: 'Dish of Loose Gems', line: 'A pewter dish of cut stones, waiting for their settings.', price: 4,
    spot: 'mantel-3' },
  goblet: { name: 'Jewelled Goblet', line: 'A gold goblet set round its bowl with rubies and sapphires.', price: 5,
    spot: 'bookcase-trophies-left' },
  hourglass: { name: 'Brass Hourglass', line: 'An hourglass in a brass frame, its sand run through.', price: 3,
    spot: 'mantel-4' },
  musicBox: { name: 'Music Box', line: 'A walnut box, open on its brass comb and pinned drum.', price: 6,
    spot: 'bookcase-door-right' },
  owl: { name: 'Bronze Owl', line: 'A little bronze owl with amber eyes, on a stone plinth.', price: 4,
    spot: 'mantel-2' },
  pearls: { name: 'Pearl Necklace', line: 'A strand of pearls with a sapphire drop, on its velvet bust.', price: 5,
    spot: 'bookcase-door-left' },
  ring: { name: 'Garnet Ring', line: 'A gold ring set with a garnet, in its open case.', price: 3,
    spot: 'mantel-5' },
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
 *  middle; each stand's top (m: its width, depth and height) and how far either side of its middle its two pieces
 *  stand. Four pieces show at once, two a stand. */
export const SHOP_STANDS: readonly Placed[] = [{ x: -2.35, z: -0.75, turn: 0.35 }, { x: 2.35, z: -0.75, turn: -0.35 }];
export const SHOP_STAND = { w: 0.74, d: 0.42, top: 0.92, apart: 0.18 };
/** how many pieces his shop shows at once */
export const SHOP_SPOTS = SHOP_STANDS.length * 2;

/** How long after the hero leaves the shop (game seconds, `G.time`) a sold spot is stocked again: picked for each sale
 *  between the two. A spot sold is left bare while he's in. */
export const RESTOCK_AFTER = { least: 120, most: 180 };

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
 *   deep from 0.65 to 0.97 out of the wall, 2.3 long; five spots along it, left to right facing it. Lit by the fire
 *   under it.
 * - The two bookcases' tops on the west wall, 2.6 m up and 0.38 deep (`bookcase` in world/rooms.ts): the one by the
 *   door 1.5 wide at z 1.9, the one by the trophies 1.2 wide at z -1.7; two spots on each, left and right facing it.
 *   Lit by the west wall's lantern between them.
 * - The reading desk by the door on the east wall: its top 0.76 up, 0.7 deep by 1.1 along, at z 2.2; one spot at its
 *   end by the hearth, its ledger, ink, seal, scrolls and candle beside it (world/recordsDesk.ts).
 */
export const DISPLAY_SPOTS = {
  'bookcase-door-left': {
    name: 'Bookcase by the door, left', on: 'bookcase', at: [-4.41, 2.6, 2.25], turn: Math.PI / 2, room: [0.6, 0.36],
  },
  'bookcase-door-right': {
    name: 'Bookcase by the door, right', on: 'bookcase', at: [-4.41, 2.6, 1.55], turn: Math.PI / 2, room: [0.6, 0.36],
  },
  'bookcase-trophies-left': {
    name: 'Bookcase by the trophies, left', on: 'bookcase', at: [-4.41, 2.6, -1.4], turn: Math.PI / 2,
    room: [0.5, 0.36],
  },
  'bookcase-trophies-right': {
    name: 'Bookcase by the trophies, right', on: 'bookcase', at: [-4.41, 2.6, -2.0], turn: Math.PI / 2,
    room: [0.5, 0.36],
  },
  desk: { name: 'Reading desk', on: 'desk', at: [3.92, 0.76, 1.83], turn: -Math.PI / 2, room: [0.34, 0.3] },
  'mantel-1': { name: 'Mantel, far left', on: 'mantel', at: [3.79, 1.45, -0.59], turn: -Math.PI / 2, room: [0.4, 0.3] },
  'mantel-2': { name: 'Mantel, left', on: 'mantel', at: [3.79, 1.45, -0.17], turn: -Math.PI / 2, room: [0.4, 0.3] },
  'mantel-3': { name: 'Mantel, middle', on: 'mantel', at: [3.79, 1.45, 0.25], turn: -Math.PI / 2, room: [0.4, 0.3] },
  'mantel-4': { name: 'Mantel, right', on: 'mantel', at: [3.79, 1.45, 0.67], turn: -Math.PI / 2, room: [0.4, 0.3] },
  'mantel-5': { name: 'Mantel, far right', on: 'mantel', at: [3.79, 1.45, 1.09], turn: -Math.PI / 2, room: [0.4, 0.3] },
} as const satisfies Record<string, DisplaySpot>;
export type SpotId = keyof typeof DISPLAY_SPOTS;
/** the spots in the placement menu's order: the mantel left to right, the bookcases, the desk */
export const SPOT_IDS: readonly SpotId[] = [
  'mantel-1', 'mantel-2', 'mantel-3', 'mantel-4', 'mantel-5', 'bookcase-door-left', 'bookcase-door-right',
  'bookcase-trophies-left', 'bookcase-trophies-right', 'desk',
];

/** The most pieces on display at once in the house of records: the rest stay owned, in storage (from play, Kenneth's:
 *  "only so many can be on display at once"). Fewer than the spots, so where each stands is a choice. */
export const DISPLAY_MOST = 8;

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

/** Where shop spot `i` stands in the shop's frame: its stand, and the spot's middle on its top (x, z). */
export function shopSpot(i: number): { stand: Placed; at: [number, number] } {
  const stand = SHOP_STANDS[Math.floor(i / 2)];
  return { stand, at: inRoom(stand, (i % 2 ? 1 : -1) * SHOP_STAND.apart, 0) };
}

/** how far before a spot the hero stands to buy (m: clear of his stand's circle, 0.43, and his own), how near he must
 *  be, and where the card's name hangs (m) */
const BUY = { before: 0.85, reach: 1.2, label: 1.32, tall: 1.3 };

/** The shop's spots as objects to use (data/houses/merchant.ts): each named by the piece on it as it's stocked, and
 *  away while it's bare (game/decorShop.ts). */
export function shopDecorObjects(): Omit<VillageObject, 'room'>[] {
  return Array.from({ length: SHOP_SPOTS }, (_, i) => {
    const { stand, at } = shopSpot(i);
    const stand2 = inRoom(stand, (i % 2 ? 1 : -1) * SHOP_STAND.apart, BUY.before);
    return {
      id: `shopDecor${i}`, use: 'decor', at, reach: BUY.reach, stand: stand2, label: BUY.label, tall: BUY.tall,
      name: 'Curio', verb: 'Buy',
    };
  });
}
