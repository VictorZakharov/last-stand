// Odo's curios (from play, Kenneth's: "in Odo's shop you can buy jewellery, gems and some other display pieces... each
// one bought is placed somewhere in the house of records, purely as decor"; their house the player's own since #1076's review): what each piece is, what he asks for it,
// where it stands in his shop for sale (world/shopDecor.ts, game/decorShop.ts), and the player's house's display spots
// on its own furniture that a piece bought may stand on, so many at once (world/homeDecor.ts; arranged by the
// player, ui/screens/curios). Paid for in gear, as his trade is (loot/decor.ts): no coin. Decor only: a piece gives no
// stat, no power, nothing a run reads. Each model is world/decor/<id>.ts.
import type { VillageObject } from './village';
import { RARITY_VALUE } from './merchant';
import type { RarityId } from '../types';

declare module './village' {
  interface VillageUses { curios: true; decor: true }
}

/** The pieces, each a model of its own (world/decor/<id>.ts). */
export const DECOR_IDS = [
  'amberLantern', 'amulet', 'anchor', 'armillary', 'balance', 'bell', 'brooch', 'bust', 'candlesticks', 'chessSet', 'circlet',
  'compass', 'crown', 'crystals', 'dagger', 'divingHelm', 'dragonEgg', 'fan', 'fossil', 'gemDish', 'gemTray', 'globe',
  'goblet', 'handMirror', 'helm', 'horn', 'hourglass', 'idol', 'illuminatedBook', 'inkwellSet', 'lotus',
  'lyre', 'medallion', 'meteorite', 'moth', 'musicBox', 'owl', 'peacock', 'pearls', 'pocketWatch', 'reliquary',
  'ring', 'runeTablet', 'sapphireRing', 'ship', 'signetRing', 'snuffBox', 'spyglass', 'teapot', 'totem', 'tower',
  'urn', 'vial', 'violin', 'windmill',
] as const;
export type DecorId = (typeof DECOR_IDS)[number];

/** The rarities a curio's price is set in: any but common. */
export type CurioRarity = Exclude<RarityId, 'common'>;

/**
 * A piece: its name, a line on it (the buy card's), what Odo asks for it (`cost`: so many pieces of a rarity, as his tag
 * says it; `price`, that in the cheapest common's, as his trade's prices are: `worth` in loot/merchant.ts), the display
 * spot it takes as it's bought, while that's free (spread over every piece of furniture, so a slot owning them all shows
 * some on each), and whether it's a grand piece: built the same size as the rest but shown half as big again on the
 * shop's large displays and the Homestead's round table.
 */
export interface DecorDef {
  name: string; line: string; cost: readonly [number, CurioRarity]; price: number; spot: SpotId; grand?: true;
  /** a gift, not a ware (Hollis's Circlet, the hunt's reward; the Marshal's Medallion, the challenges'): never in
   *  Odo's shop, never bought, sold or traded; owned by the save slot once it's given, and shown in `SPECIAL_COLOUR`,
   *  never a rarity's (its `cost` reads nowhere) */
  special?: true;
  /** the way it faces on a display spot unless the player turns it, in quarter turns from facing the room as the
   *  spot does (`Quarter`; none: 0, its front to the room) */
  facing?: Quarter;
}

/** A curio's own way on its spot, in quarter turns about its upright, each a quarter to the left as seen from above
 *  (the player turns it to any angle from there: loot/decor.ts `Turns`). */
export type Quarter = 0 | 1 | 2 | 3;
/** A quarter turn (rad). */
export const QUARTER = Math.PI / 2;

/** What a level-1 piece of each rarity pays toward a curio, in the cheapest common's (higher-level gear a tenth more a
 *  level, as in his trade): his trade's worth up to epic, and above it each rung a few of the one under, as they drop
 *  (a legendary about a third as often as an epic deep in a run, an ascendant a tenth as often as a legendary, an
 *  ultimate a quarter as often as an ascendant: `LOOT.rarityWeights` in data/waves.ts). He'd never trade a legendary or
 *  better, but takes one for a trinket. (Every legendary once paid an epic's worth, and every piece was priced in
 *  legendaries: from play, Kenneth's "not everything should cost legendaries", the mirror among the cheap.) */
export const CURIO_WORTH: Record<RarityId, number> = { ...RARITY_VALUE, legendary: 50, ascendant: 200, ultimate: 800 };
/** A grand piece's size over a plain one's where it stands on a grand spot. */
export const GRAND_SCALE = 1.6;

/** The table `DECOR` is made from: what each asks, in pieces of one rarity. The plain household pieces (an inkwell, a
 *  bell, a mirror, a compass) magics and rares, the finer ones epics, jewellery and the larger pieces legendaries, the
 *  grandest few (a globe, an armillary, the pearls, the crown) ascendants, and the ship alone an ultimate. The artifacts
 *  from the battlegrounds (from play, Kenneth's: "Lets have some more variety, maybe some artifacts too": the fossil, the
 *  horn, the idol, the fallen star, the reliquary, the rune tablet, the totem, the vial) rares to ascendants, the star
 *  and the reliquary among the dearest. */
const DEFS: Record<DecorId, Omit<DecorDef, 'price'>> = {
  amberLantern: { name: 'Amber Lantern', line: 'Six amber panes under a sweeping jade roof.',
    cost: [5, 'rare'], spot: 'mantel-3' },
  amulet: { name: 'Amulet under Glass', line: 'A sapphire amulet on its chain, laid on a cushion under a glass cloche.',
    cost: [5, 'legendary'], spot: 'mantel-2' },
  anchor: { name: 'Admiral’s Anchor', line: 'A hemp line coils around a steel anchor with gilded flukes.',
    cost: [4, 'rare'], spot: 'mantel-2' },
  armillary: { name: 'Brass Armillary', line: 'A great armillary sphere of brass rings turning on its stand.', cost: [2, 'ascendant'],
    spot: 'table-centre', grand: true },
  balance: { name: 'Jeweller’s Balance', line: 'Fine chains suspend a ruby and a sapphire in bronze pans.',
    cost: [3, 'epic'], spot: 'shelf-1', grand: true },
  bell: { name: 'Brass Hand Bell', line: 'A hand bell of polished brass with a turned wooden handle, on its block.',
    cost: [3, 'rare'], spot: 'bookcase-door-2' },
  brooch: { name: 'Moonstone Brooch', line: 'A silver brooch round a pale moonstone, pinned to a silver jewel tree hung with pearls.',
    cost: [2, 'legendary'], spot: 'desk' },
  bust: { name: 'Marble Bust', line: 'A marble portrait bust, a cloak pinned at his shoulder, on a turned socle.', cost: [6, 'legendary'],
    spot: 'bookcase-trophies-3', grand: true },
  candlesticks: { name: 'Brass Candlesticks', line: 'A pair of turned brass candlesticks, their tapers new.', cost: [5, 'magic'],
    spot: 'mantel-1' },
  chessSet: { name: 'Carved Chess Set', line: 'A board of dark and pale squares, the pieces carved in ivory and ebony.',
    cost: [3, 'epic'], spot: 'bookcase-trophies-1' },
  // (Hollis's gift for his hunt, game/hollisQuest.ts: its pace is the hunt's, wherever it stands or in storage; put
  // away, it lies on its cushion in the Hall of Records' cabinet, world/trophies/circlet.ts. From Kenneth's review of
  // #1076: "artifact that Hollis gives, could also be placed/arranged how you wish using the curio")
  circlet: { name: 'Hollis\u2019s Circlet', line: 'Hollis\u2019s Circlet: +2% movement speed for every hero.',
    cost: [1, 'ultimate'], spot: 'desk', special: true },
  compass: { name: 'Brass Binnacle', line: 'A ship\'s compass under a glass dome on its walnut post, an iron ball either side.',
    cost: [4, 'rare'], spot: 'shelf-3' },
  crown: { name: 'Gem-set Crown', line: 'A small gold crown set with rubies and sapphires, on its velvet cushion.',
    cost: [3, 'ascendant'], spot: 'bookcase-trophies-2' },
  crystals: { name: 'Amethyst Cluster', line: 'A cluster of amethyst crystals grown from a stone base.', cost: [2, 'epic'],
    spot: 'mantel-6' },
  dagger: { name: 'Ornate Dagger', line: 'A gilt-hilted dagger with a garnet pommel, its point sunk in a block of slate.',
    cost: [3, 'epic'], spot: 'shelf-4' },
  divingHelm: { name: 'Copper Diving Helm', line: 'A deep-sea helmet with three barred ports and a riveted collar.',
    cost: [4, 'legendary'], spot: 'bookcase-trophies-2', grand: true },
  dragonEgg: { name: 'Jade Dragon Egg', line: 'Rows of overlapping jade scales held in a claw of gold.',
    cost: [2, 'ascendant'], spot: 'table-centre', grand: true },
  fan: { name: 'Crimson Court Fan', line: 'A tasselled folding fan with gilded ribs and a ruby pivot.',
    cost: [4, 'rare'], spot: 'case-door-2' },
  fossil: { name: 'Coiled Stone', line: 'A great coiled shell turned to stone, dug from under the crypt, in a brass cradle.',
    cost: [5, 'rare'], spot: 'case-door-2' },
  gemDish: { name: 'Dish of Loose Gems', line: 'A pewter dish of cut stones, waiting for their settings.', cost: [3, 'legendary'],
    spot: 'mantel-3' },
  gemTray: { name: 'Tiered Stand of Cut Gems', line: 'Three brass dishes up a rod, each lined in velvet and set with cut stones, an emerald at the top.',
    cost: [4, 'legendary'], spot: 'shelf-6' },
  globe: { name: 'Brass Globe', line: 'A great globe of the world on a brass meridian, its seas blue and its lands painted.',
    cost: [2, 'ascendant'], spot: 'bookcase-door-3', grand: true },
  goblet: { name: 'Jewelled Goblet', line: 'A gold goblet set round its bowl with rubies and sapphires.', cost: [4, 'legendary'],
    spot: 'stack-1' },
  handMirror: { name: 'Silver Hand Mirror', line: 'A silver hand mirror, its glass bright, propped on a little easel.',
    cost: [4, 'rare'], spot: 'shelf-5' },
  helm: { name: 'Plumed Helm', line: 'A nasal helm of polished plate with brass strips and a red plume, on a carved head.',
    cost: [6, 'legendary'], spot: 'mantel-4', grand: true },
  horn: { name: 'Warden\'s Horn', line: 'A curved horn of pale bone bound in bronze, that once called the gates shut.',
    cost: [3, 'legendary'], spot: 'case-door-3' },
  hourglass: { name: 'Brass Hourglass', line: 'An hourglass in a brass frame, its sand run through.', cost: [3, 'rare'],
    spot: 'stack-2' },
  idol: { name: 'Crouching Idol', line: 'A squat green-stone figure with amber eyes, found walled up in the crypt.',
    cost: [4, 'epic'], spot: 'case-door-4' },
  illuminatedBook: { name: 'Illuminated Psalter', line: 'A pair of gilded pages, with blue initials and a scarlet ribbon.',
    cost: [3, 'epic'], spot: 'desk' },
  inkwellSet: { name: 'Inkwell Set', line: 'A pewter inkwell with a quill and a sand pot on a little tray.', cost: [4, 'magic'],
    spot: 'shelf-1' },
  // (Hollis's gift for the first challenge at the war table, game/challengeReward.ts: its energy is the reward's,
  // wherever it stands or in storage; put away, it hangs on its easel on the Hall of Records' cabinet's top shelf,
  // world/trophies/medallion.ts)

  lotus: { name: 'Moonstone Lotus', line: 'Pearl and amethyst petals open on a pool of turquoise.',
    cost: [3, 'legendary'], spot: 'shelf-5' },
  lyre: { name: 'Sun Lyre', line: 'Nine pearl strings stretched between curving bronze arms.',
    cost: [4, 'epic'], spot: 'bookcase-door-2', grand: true },
  medallion: { name: 'The Marshal\u2019s Medallion', line: 'Each new challenge won grants every hero +1% max energy.',
    cost: [1, 'ultimate'], spot: 'mantel-3', special: true },
  meteorite: { name: 'Fallen Star', line: 'A lump of black star-iron, one face sawn and polished, its seams still glowing.',
    cost: [2, 'ascendant'], spot: 'case-trophies-2' },
  moth: { name: 'Lagoon Moth', line: 'A long-tailed enamel moth with four sapphire eyespots.',
    cost: [3, 'epic'], spot: 'mantel-6' },
  musicBox: { name: 'Music Box', line: 'A walnut box, open on its brass comb and pinned drum.', cost: [4, 'epic'],
    spot: 'shelf-2' },
  owl: { name: 'Bronze Owl', line: 'A little bronze owl with amber eyes, on a stone plinth.', cost: [2, 'epic'],
    spot: 'mantel-5' },
  peacock: { name: 'Sapphire Peacock', line: 'A cobalt bird spreads a fan of jade feathers tipped with sapphires.',
    cost: [2, 'ascendant'], spot: 'bookcase-door-4', grand: true },
  pearls: { name: 'Pearl Necklace', line: 'A strand of pearls with a sapphire drop, on its velvet bust.', cost: [2, 'ascendant'],
    spot: 'bookcase-door-1' },
  pocketWatch: { name: 'Gold Pocket Watch', line: 'A gold pocket watch hung open from a brass stand, its chain looped to the foot.',
    cost: [3, 'legendary'], spot: 'bookcase-door-4' },
  reliquary: { name: 'Skull Reliquary', line: 'A skull from the ossuary on a crimson cushion, in a gilt cage.',
    cost: [2, 'ascendant'], spot: 'case-trophies-3' },
  ring: { name: 'Garnet Ring', line: 'A gold ring set with a garnet, slipped down an ebony ring cone.', cost: [2, 'legendary'],
    spot: 'shelf-4' },
  runeTablet: { name: 'Rune Tablet', line: 'A broken slab of slate cut with runes still faintly lit, in iron brackets.',
    cost: [4, 'legendary'], spot: 'case-trophies-4' },
  sapphireRing: { name: 'Sapphire Ring', line: 'A silver ring, its sapphire ringed in seed pearls, on its velvet cushion.', cost: [3, 'legendary'],
    spot: 'mantel-4' },
  ship: { name: 'Miniature Ship', line: 'A ship under full sail, carved of boxwood, in its cradle.', cost: [1, 'ultimate'],
    spot: 'mantel-5', grand: true },
  signetRing: { name: 'Signet Ring', line: 'A heavy gold signet ring on a walnut plinth, a letter sealed with its crest beside it.',
    cost: [2, 'legendary'], spot: 'stack-2' },
  snuffBox: { name: 'Silver Snuff Box', line: 'An engraved silver snuff box, its lid open on its hinge, gilt inside.', cost: [5, 'rare'],
    spot: 'bookcase-door-1' },
  spyglass: { name: 'Brass Spyglass', line: 'A brass spyglass with a leather grip, lying in its walnut cradle.',
    cost: [2, 'epic'], spot: 'bookcase-door-3' },
  teapot: { name: 'Cobalt Teapot', line: 'White porcelain with a curled blue handle and gilt trim.',
    cost: [5, 'magic'], spot: 'shelf-4' },
  totem: { name: 'Thornwood Totem', line: 'A post of black thornwood carved with three faces, an owl at the top, thorns at its sides.',
    cost: [3, 'epic'], spot: 'mantel-1' },
  tower: { name: 'Ivory Keep', line: 'A tiny three-towered castle with blue roofs and amber windows.',
    cost: [5, 'legendary'], spot: 'bookcase-trophies-1', grand: true },
  urn: { name: 'Glazed Urn', line: 'A great urn of white porcelain painted in blue, its handles gilt and its lid knobbed.',
    cost: [4, 'legendary'], spot: 'bookcase-trophies-3', grand: true },
  vial: { name: 'Vial of Bog-Light', line: 'A glass vial of the Thornwood\'s glowing bog-ichor, corked and waxed, in a brass stand.',
    cost: [2, 'epic'], spot: 'shelf-2' },
  violin: { name: 'Rosewood Violin', line: 'A four-stringed fiddle with a carved scroll and ebony pegs.',
    cost: [3, 'legendary'], spot: 'case-trophies-3' },
  windmill: { name: 'Meadow Windmill', line: 'Four linen sails above a little mill on a mossy hill.',
    cost: [3, 'rare'], spot: 'mantel-4', grand: true },
};

/** Every piece, each with what he asks (its cost's pieces at their rarity's worth). */
export const DECOR = Object.fromEntries(DECOR_IDS.map((id) => {
  const [count, rarity] = DEFS[id].cost;
  return [id, { ...DEFS[id], price: count * CURIO_WORTH[rarity] }];
})) as Record<DecorId, DecorDef>;

/** a special curio's colour (its card's ring and the spot panel's border; nothing in the room, from Kenneth: "have this blue orb removed"): a soft teal no rarity
 *  has (from Kenneth's review of #1076: "Should have unique colour around it, so you know its special") */
export const SPECIAL_COLOUR = '#8ff0dc';
/** The colour a curio is shown in: a special one's own, else its rarity's (`rarityColour`, the caller's). */
export const curioColour = (id: DecorId, rarityColour: (r: CurioRarity) => string): string =>
  DECOR[id].special ? SPECIAL_COLOUR : rarityColour(DECOR[id].cost[1]);
/** Curio `id` named as a line says it, with its article ("the Brass Hand Bell"; `capital`, "The ..."), or bare
 *  where its name is its own (Hollis's Circlet: "the Hollis's Circlet" read wrong). */
export const curioNamed = (id: DecorId, capital = false): string =>
  DECOR[id].special ? specialNamed(DECOR[id].name, capital) : `${capital ? 'The' : 'the'} ${DECOR[id].name}`;
/** a special piece's own name, its "The" (the Marshal's Medallion's) small mid-sentence */
const specialNamed = (name: string, capital: boolean): string => (capital ? name : name.replace(/^The /, 'the '));
/** The curios Odo sells: every one but the special ones. */
export const WARES: readonly DecorId[] = DECOR_IDS.filter((id) => !DEFS[id].special);

/** A rarity's name as a tag says it, for `count` pieces: "1 ultimate", "4 rares", "2 legendaries". */
export const rarityCount = (count: number, rarity: RarityId): string =>
  `${count} ${count === 1 ? rarity : rarity === 'legendary' ? 'legendaries' : `${rarity}s`}`;

/** The words on a piece's price tag in the shop (as the tags on his display table: "3 rares"): its cost. */
export const priceTag = (id: DecorId): string => rarityCount(...DECOR[id].cost);

/** How many times his price what's given must be worth for the card to say it's a poor deal: he gives no change, and
 *  a curio may be paid with anything, a legendary too (from play, Kenneth's: "a legendary can pay for a curio... just
 *  a poor deal, with no change given back"). */
export const FAR_OVER = 2;

/** the most a piece takes of a spot (m): across, deep and tall, its holder (a case, a stand, a bust) its own */
export const PIECE_ROOM = { across: 0.3, deep: 0.24, tall: 0.34 };

/** A piece of furniture in a room's frame: where its middle stands (x, z) and how it's turned (rad about y: 0 faces the
 *  door, +z). */
export interface Placed { x: number; z: number; turn: number }

/** The shop's own furniture a spot is on: the display table, a slim stand and the grand plinth. */
export type ShopOn = 'table' | 'stand' | 'plinth';

/**
 * A spot of Odo's shop (the shop's frame): the furniture it's on, its middle on that top (x, the top's height, z), the
 * way a piece there faces (rad about y: 0 faces the door, +z), how much of the top is its own (m: along it and deep),
 * and where the hero stands to buy (x, z), clear of the furniture and Odo's way along his counter. A grand spot can also
 * feature a small piece at its display scale. A large piece always needs one of these spots.
 */
export interface ShopSpotDef {
  on: ShopOn; at: readonly [number, number, number]; turn: number; room: readonly [number, number];
  stand: readonly [number, number]; grand?: true; scale?: number;
}

/** the display table (world/houses/merchant.ts): its middle, and its runner's top, where its curio stands. Up toward
 *  the west end of Odo's counter: by the door it crowded the way in (from play, Kenneth's: "move it a bit close to
 *  counter, seems too cluttered so close to entry") */
export const SHOP_TABLE = { x: -1.75, z: -0.4, top: 0.797 };
/** Left of the shop entrance, clear of both chess chairs and the path to the display table. */
// The guest walks between these crates and White's chair (-2.22, 3.1) to reach Black.
// Allow both obstacle radii plus the hero's diameter and the room grid's clearance.
export const SHOP_PACKING = { x: -1.14, z: 1.32 };
/** Stand on the aisle side. The packing crates block the walk from the front edge to Odo. */
const TABLE_AISLE = 0.89;
/** the grand plinth on the shop's floor, a stone block with a cap, and a plain piece's stand, slimmer and taller so a
 *  small piece is seen (each its top's height and its breadth) */
export const SHOP_PLINTH = { top: 0.5, wide: 0.6 };
export const SHOP_STAND = { top: 0.84, wide: 0.34 };

/** Every spot of the shop, in the order they're numbered (`shopDecor0`...), each in a place of its own (from play,
 *  Kenneth's: "Curios should not be just placed on that one table, different spots"; three of the four stood on the
 *  display table before): the display table's grand one, a stand before the counter's east end, a stand in the back
 *  corner beyond its west end and the grand plinth in the corner beyond its east end. Four pieces at a time (from
 *  Victor's review of #1076: "should be fewer at a time... to give more value, like 3-4"). */
export const SHOP_SPOT_DEFS: readonly ShopSpotDef[] = [
  {
    on: 'table', at: [SHOP_TABLE.x - 0.08, SHOP_TABLE.top, SHOP_TABLE.z], turn: 0, room: [0.5, 0.44],
    stand: [SHOP_TABLE.x + TABLE_AISLE, SHOP_TABLE.z + 0.36], grand: true, scale: GRAND_SCALE,
  },
  {
    on: 'stand', at: [1.95, SHOP_STAND.top, -0.55], turn: -0.2, room: [SHOP_STAND.wide, SHOP_STAND.wide],
    stand: [1.82, 0.1],
  },
  {
    on: 'stand', at: [-3.5, SHOP_STAND.top, -2.7], turn: 0.55, room: [SHOP_STAND.wide, SHOP_STAND.wide],
    stand: [-3.1, -2.05],
  },
  {
    on: 'plinth', at: [3.75, SHOP_PLINTH.top, -2.9], turn: -0.55, room: [SHOP_PLINTH.wide, SHOP_PLINTH.wide],
    stand: [3.15, -2.2], grand: true, scale: GRAND_SCALE,
  },
];
/** how many pieces his shop shows at once */
export const SHOP_SPOTS = SHOP_SPOT_DEFS.length;

/** The height a piece's foot stands at on shop spot `i` (m) */
export const shopSpotTop = (i: number): number => SHOP_SPOT_DEFS[i].at[1];

/** How often Odo sets out new curios (ms of real time: from Victor's review of #1076, "maybe once every 24 hours",
 *  "every couple waves... thats too often, low value"): the stock is the day's, counted from the epoch, the same
 *  for every game on that day, and in co-op the host's day. */
export const RESTOCK_EVERY = 24 * 60 * 60 * 1000;
/** The line over his curios: how long till the next lot, in hours and minutes, the minute begun counted whole. */
export function newLotIn(ms: number, goods = 'curios'): string {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(minutes / 60), m = minutes % 60;
  const hours = h ? `${h} ${h === 1 ? 'hour' : 'hours'}` : '';
  return `New ${goods} in ${hours}${h && m ? ' ' : ''}${m ? `${m} min` : ''}`;
}

/** The furniture of the player's house a spot is on: the hearth's mantel, a bookcase's top or one of its shelves
 *  among its books (each against the west wall, so shown and hidden with it), the reading desk, the round table, the open
 *  shelf (against the west wall) and the two stacks of ledgers on the floor. */
export type SpotOn = 'mantel' | 'bookcase' | 'caseShelf' | 'desk' | 'table' | 'shelf' | 'stack' | 'loft';

/**
 * A display spot: its name in the placement menu (short, so it reads whole there and tells the spot from its neighbours
 * by its first words: `lab decor` reads it for cuts), the furniture it's on, its middle on that top in the room's frame
 * (x, the top's height, z), the way a piece there faces (rad about y: 0 faces the door, +z; each faces into the room),
 * and how much of the top is its own (m: along it and deep), which a piece must stand within, clear of its neighbours'.
 * A grand spot shows a grand piece `GRAND_SCALE` as big (a plain piece there stands its own size).
 */
export interface DisplaySpot {
  name: string; on: SpotOn; at: readonly [number, number, number]; turn: number; room: readonly [number, number];
  grand?: true;
}

/** the round table's middle (the room's frame), its top's height and radius: a small table against the west wall under
 *  the board of bests (from play, Kenneth's: "way too big... put a smaller version under the Best waves banked board"),
 *  one grand piece in its middle */
export const HOME_TABLE = { x: -4.1, z: 0.1, top: 0.766, radius: 0.4 };
/** the open shelf against the west wall: its middle's z, its width, depth and height, its boards' heights and how far
 *  either side of its middle its two spots on a board stand (all m); wall x = -z in the wall's frame */
export const HOME_SHELF = { z: -3.0, wide: 0.9, deep: 0.38, high: 1.95, boards: [0.5, 0.95, 1.4] as const, apart: 0.22 };
/** the west wall's two bookcases (world/homeFurniture.ts): their depth, shelves and height (their tops spots), each
 *  one's name, its middle along the wall (the wall's frame: x = -z) and its width; each shelf's board 0.035 thick, the
 *  first 0.1 up and the rest `(high - 0.2) / shelves` apart */
export const HOME_CASES = {
  deep: 0.38, shelves: 5, high: 2.6, board: 0.035,
  cases: [{ name: 'Door bookcase', along: -1.9, wide: 1.5 }, { name: 'Trophy bookcase', along: 1.7, wide: 1.2 }],
} as const;
/** how far apart a bookcase's shelves are (m), and the height of shelf `k`'s top (0 the lowest) */
export const CASE_PITCH = (HOME_CASES.high - 0.2) / HOME_CASES.shelves;
export const caseShelfTop = (k: number): number => 0.1 + k * CASE_PITCH + HOME_CASES.board;
/** the clear height over a bookcase's shelf, under the next (m) */
export const CASE_CLEAR = CASE_PITCH - HOME_CASES.board;
/** what a spot among a bookcase's books has of its shelf (m: along it, deep), the books in it making way for a piece */
export const CASE_GAP = [0.34, 0.3] as const;
/** the two stacks of ledgers on the floor: where each stands (room frame), how many ledgers high, each ledger's thickness */
export const HOME_STACKS: readonly { at: readonly [number, number]; books: number }[] = [
  // (the second out before the nook by the hearth's corner, east of the posts: at the back wall, where it stood, the loft
  // came over it, and between the posts it stood in the way into the nook under the loft; its ledgers' corners clear of
  // the hearth's stone slab, which runs to z -0.95: at -0.95 its lower ledgers stood half sunk in the slab, Victor's
  // review of #1309, "Books are clipping through fireplace base"; `lab spotview` reads the floor under each stack)
  { at: [-4.0, -0.75], books: 6 }, { at: [3.8, -1.25], books: 5 },
];
/** the loft's furniture (world/homeLoft.ts; data/houses/home.ts `LOFT` lays the loft out): its floor's top, the bed
 *  along the back wall (its x from and to, its head at the east wall; its z from and to), the blanket chest at its foot
 *  (its middle, its size along x and z, its height) and the stand at its head (its middle, its side, its height); the
 *  chest's top and the stand's each a spot, and its floor's front edge (z) (all m, the room's frame) */
export const HOME_LOFT = {
  top: 2.4, front: -1.4,
  bed: { x0: 2.35, x1: 4.48, z0: -3.52, z1: -2.48 },
  chest: { x: 1.92, z: -3.0, w: 0.48, d: 0.92, high: 0.5 },
  stand: { x: 4.2, z: -2.05, side: 0.42, high: 0.58 },
};
export const LEDGER = { wide: 0.42, high: 0.07, deep: 0.32 };

/** A spot on the open shelf's board `b` (0 to 2), its left (-1) or right (1) half, facing the room (wall x = -z). */
function shelfSpot(b: number, side: -1 | 1): DisplaySpot {
  return {
    name: `Shelf, ${['low', 'middle', 'high'][b]} ${side < 0 ? 'right' : 'left'}`, on: 'shelf', turn: Math.PI / 2,
    at: [-4.6 + HOME_SHELF.deep / 2 + 0.01, HOME_SHELF.boards[b] + 0.018, HOME_SHELF.z + side * HOME_SHELF.apart],
    room: [0.4, 0.34],
  };
}
/** A spot among bookcase `c`'s books (`HOME_CASES`), on its shelf `k` (0 the lowest), `off` along it from its
 *  middle (the wall's x), facing the room: named by its shelf counted from the top, as one reads a bookcase (from play,
 *  Kenneth's: "allow more placing on these book shelves as well"). Its middle is the shelf's, 0.19 out of the wall, where
 *  the books' spines are a little behind. */
function caseSpot(c: number, k: number, off: number): DisplaySpot {
  const kase = HOME_CASES.cases[c];
  return {
    name: `${kase.name}, shelf ${HOME_CASES.shelves - k}`, on: 'caseShelf', turn: Math.PI / 2,
    at: [-4.6 + HOME_CASES.deep / 2, caseShelfTop(k), -(kase.along + off)], room: CASE_GAP,
  };
}
/** A spot on top of ledger stack `i`. */
function stackSpot(i: number): DisplaySpot {
  const s = HOME_STACKS[i];
  return {
    name: `Ledgers by the ${i === 0 ? 'bests' : 'trophies'}`, on: 'stack',
    at: [s.at[0], s.books * LEDGER.high, s.at[1]], turn: i === 0 ? Math.PI / 2 : 0, room: [0.36, 0.28],
  };
}

/**
 * The player's house's display spots, on the room's own furniture (laid out as the house of records' were, where they first stood) (from play, Kenneth's: "no new tables", then "a round
 * table in the House of Records" and "a bookshelf with no books to put items on... items placeable on top of stacks of
 * books"), clear of what already stands on each and of the trophies' places and plates (the back wall's shields, the east
 * wall's cabinet). The room (world/houses/home.ts): half 4.6 by 3.6.
 * - The hearth's mantel on the east wall (its middle at z 0.25, turned to face west): its shelf's top 1.45 m up, 0.32
 *   deep from 0.65 to 0.97 out of the wall, 2.3 long; six spots along it, left to right facing it. Lit by the fire
 *   under it.
 * - The two bookcases' tops on the west wall, 2.6 m up and 0.38 deep (`bookcase` in world/rooms.ts): the one by the
 *   door 1.5 wide at z 1.9, four spots on it; the one by the trophies 1.2 wide at z -1.7, three; each left to right
 *   facing it. Lit by the west wall's lantern between them.
 * - Three spots among each bookcase's books (`caseSpot`), on three of its shelves, left and right in turn: the
 *   books on each spot's part of its shelf stand there till a piece takes it, when they leave it.
 * - The reading desk by the door on the east wall: its top 0.76 up, 0.7 deep by 1.1 along, at z 2.2; one spot at its
 *   end by the hearth, its ledger, ink, seal, scrolls and candle beside it (world/homeDesk.ts).
 * - A small round table against the west wall under the board of bests (`HOME_TABLE`): a grand spot in its middle
 *   (world/homeFurniture.ts).
 * - An open shelf against the west wall by the back corner (`HOME_SHELF`): three boards of two spots, books standing
 *   on each half-board till a piece takes it, when they leave it.
 * - Two stacks of ledgers on the floor (`HOME_STACKS`), a spot on top of each.
 * (A window's sill is 0.18 deep, less than a piece's own room, and the cabinet's cornice a crest: neither holds one.)
 */
// Commissioned tables start in storage. Their display centres are in each
// model's own frame until the table is placed on either floor.
function tabletop(name: string, height: number, side: number): DisplaySpot {
  return { name, on: 'table', at: [0, height, 0], turn: 0, room: [side, side], ...(side >= .62 && { grand: true }) };
}

export const TABLE_SPOTS = {
  'top-trestle': tabletop('Harvest table', .82, 0.62),
  'top-marble': tabletop('Dawn console', .94, 0.56),
  'top-mosaic': tabletop('Compass table', .79, 0.62),
  'top-posyTable': tabletop('Posy table', .61, 0.47),
  'top-pearlTable': tabletop('Pearl table', .62, 0.4),
  'top-starTable': tabletop('Star table', .64, 0.48),
  'top-feast': tabletop('High hall table', 0.81, 0.62),
  'top-octagon': tabletop('Cloister table', 0.78, 0.62),
  'top-braid': tabletop('Knotwork table', 0.49, 0.62),
  'top-fold': tabletop('Campaign table', 0.64, 0.48),
  'top-lily': tabletop('Waterlily stand', 0.69, 0.52),
};
export const tableSpots = Object.keys(TABLE_SPOTS) as (keyof typeof TABLE_SPOTS)[];

export const DISPLAY_SPOTS = {
  ...TABLE_SPOTS,
  'bookcase-door-1': {
    name: 'Door bookcase, top 1', on: 'bookcase', at: [-4.41, 2.6, 2.44], turn: Math.PI / 2, room: [0.36, 0.36],
  },
  'bookcase-door-2': {
    name: 'Door bookcase, top 2', on: 'bookcase', at: [-4.41, 2.6, 2.08], turn: Math.PI / 2, room: [0.36, 0.36],
  },
  'bookcase-door-3': {
    name: 'Door bookcase, top 3', on: 'bookcase', at: [-4.41, 2.6, 1.72], turn: Math.PI / 2, room: [0.36, 0.36],
  },
  'bookcase-door-4': {
    name: 'Door bookcase, top 4', on: 'bookcase', at: [-4.41, 2.6, 1.36], turn: Math.PI / 2, room: [0.36, 0.36],
  },
  'bookcase-trophies-1': {
    name: 'Trophy bookcase, top 1', on: 'bookcase', at: [-4.41, 2.6, -1.3], turn: Math.PI / 2,
    room: [0.4, 0.36],
  },
  'bookcase-trophies-2': {
    name: 'Trophy bookcase, top 2', on: 'bookcase', at: [-4.41, 2.6, -1.7], turn: Math.PI / 2,
    room: [0.4, 0.36],
  },
  'bookcase-trophies-3': {
    name: 'Trophy bookcase, top 3', on: 'bookcase', at: [-4.41, 2.6, -2.1], turn: Math.PI / 2,
    room: [0.4, 0.36],
  },
  // (the door bookcase's lower two on its side away from the door: the curios lectern stands before its other side,
  // its desk over a metre up, and hid a piece there from the room)
  'case-door-2': caseSpot(0, 3, -0.35), 'case-door-3': caseSpot(0, 2, 0.45), 'case-door-4': caseSpot(0, 1, 0.45),
  'case-trophies-2': caseSpot(1, 3, 0.27), 'case-trophies-3': caseSpot(1, 2, -0.27),
  'case-trophies-4': caseSpot(1, 1, 0.27),
  desk: { name: 'Reading desk', on: 'desk', at: [3.92, 0.76, 1.83], turn: -Math.PI / 2, room: [0.34, 0.3] },
  'mantel-1': { name: 'Mantel, far left', on: 'mantel', at: [3.79, 1.45, -0.7], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'mantel-2': { name: 'Mantel, left', on: 'mantel', at: [3.79, 1.45, -0.32], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'mantel-3': { name: 'Mantel, middle left', on: 'mantel', at: [3.79, 1.45, 0.06], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'mantel-4': { name: 'Mantel, middle right', on: 'mantel', at: [3.79, 1.45, 0.44], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'mantel-5': { name: 'Mantel, right', on: 'mantel', at: [3.79, 1.45, 0.82], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'mantel-6': { name: 'Mantel, far right', on: 'mantel', at: [3.79, 1.45, 1.2], turn: -Math.PI / 2, room: [0.38, 0.3] },
  'shelf-1': shelfSpot(0, 1), 'shelf-2': shelfSpot(0, -1), 'shelf-3': shelfSpot(1, 1), 'shelf-4': shelfSpot(1, -1),
  'shelf-5': shelfSpot(2, 1), 'shelf-6': shelfSpot(2, -1),
  'stack-1': stackSpot(0), 'stack-2': stackSpot(1),
  // (the loft's two: the blanket chest's lid at the bed's foot, the stand by its head)
  'loft-chest': {
    name: 'Loft, blanket chest', on: 'loft', turn: 0, room: [0.42, 0.8],
    at: [HOME_LOFT.chest.x, HOME_LOFT.top + HOME_LOFT.chest.high, HOME_LOFT.chest.z],
  },
  'loft-stand': {
    name: 'Loft, bedside stand', on: 'loft', turn: 0, room: [0.36, 0.36],
    at: [HOME_LOFT.stand.x, HOME_LOFT.top + HOME_LOFT.stand.high, HOME_LOFT.stand.z],
  },
  'table-centre': {
    name: 'Round table', on: 'table', at: [HOME_TABLE.x, HOME_TABLE.top, HOME_TABLE.z], turn: Math.PI / 2,
    room: [0.62, 0.62], grand: true,
  },
} as const satisfies Record<string, DisplaySpot>;
export type SpotId = keyof typeof DISPLAY_SPOTS;
/** the spots in the placement menu's order: the mantel left to right, the bookcases (each one's top, then its shelves
 *  from the top down), the desk, the table, the shelf, the stacks */
export const SPOT_IDS: readonly SpotId[] = [
  'mantel-1', 'mantel-2', 'mantel-3', 'mantel-4', 'mantel-5', 'mantel-6', 'bookcase-door-1', 'bookcase-door-2',
  'bookcase-door-3', 'bookcase-door-4', 'case-door-2', 'case-door-3', 'case-door-4', 'bookcase-trophies-1',
  'bookcase-trophies-2', 'bookcase-trophies-3', 'case-trophies-2', 'case-trophies-3', 'case-trophies-4', 'desk',
  'table-centre',
  'shelf-1', 'shelf-2', 'shelf-3', 'shelf-4', 'shelf-5', 'shelf-6', 'stack-1', 'stack-2', 'loft-chest', 'loft-stand',
  ...tableSpots,
];

/** The spots Auto-place fills in the curios menu (loot/decor.ts `autoPlaced`; from play, Kenneth's: "some on the
 *  bookcases, one on top, one on the table, a couple above the fire... a little apart, never crowded", the mantel set
 *  in a row of six all side by side), in the order it fills them: round the room's furniture in turn, so however few
 *  are ticked they spread over it, and never two neighbouring spots of one piece of furniture (a bookcase's shelves among its books too; on the mantel its second
 *  and fifth, a bookcase's first and third, the shelf's boards in a zigzag). Its spots past the ticked pieces stand
 *  empty; ticked pieces past its spots wait in storage. */
const AUTO_SPOTS: readonly SpotId[] = [
  'table-centre', 'mantel-2', 'bookcase-door-1', 'desk', 'case-door-3', 'bookcase-trophies-1', 'mantel-5', 'shelf-5',
  'stack-1', 'case-trophies-2', 'bookcase-door-3', 'shelf-1', 'bookcase-trophies-3', 'stack-2', 'shelf-4',
];
export const AUTO_PLACE = {
  spots: AUTO_SPOTS,
  /** how many it sets over the fire */
  mantel: AUTO_SPOTS.filter((s) => DISPLAY_SPOTS[s].on === 'mantel').length,
};

/** The most pieces on display at once in the player's house: the rest stay owned, in storage (from play, Kenneth's:
 *  "only so many can be on display at once"). Fewer than the spots, so where each stands is a choice. */
export const DISPLAY_MOST = 16;

/** where the placement menu is opened (the room's frame): the curios lectern (world/curiosLectern.ts) at the west wall by
 *  the door, where the room's own save-slot pedestal stood (from play, Kenneth's: "swap with save slot pedestal, we
 *  don't need it, we already got one near hall of heroes": the village's chronicle on the hall's porch opens the same
 *  save slots), and where its reader stands, east of it, facing the wall (the house's half is 4.6 by 3.6: its x is
 *  -4.6 + 0.9, its z 3.6 - 1.6) */
export const ARRANGE_AT = { at: [-3.8, 2.0] as [number, number], stand: [-2.6, 2.0] as [number, number] };

/** The player's house's object that opens the placement menu (data/houses/home.ts). */
export function arrangeObject(): Omit<VillageObject, 'room'> {
  return {
    id: 'homeCurios', use: 'curios', at: ARRANGE_AT.at, reach: 1.4, stand: ARRANGE_AT.stand, label: 1.5,
    tall: 1.5, name: 'Homestead', verb: 'Arrange Homestead',
  };
}

/** how near the hero must be to a display spot to use it (the mantel's end is reached past the ledgers beside the
 *  hearth, a bookcase's top past the lectern and the table before it), how far out before it its user stands, how far
 *  back from the loft's front edge he stands at a loft spot, how far over the spot's top its name hangs, and how near
 *  two spots' places on the floor are for them to stand one over the other (m) */
const AT_SPOT = { reach: 1.3, before: 0.8, offEdge: 0.35, label: 0.38, stacked: 0.01 };

/** The spots standing one over another at `spot`'s place on the floor (the open shelf's three boards), the highest
 *  first: one object uses them all, as from above or across the room no one of them can be told from the others. */
const spotStackCache = new Map<SpotId, SpotId[]>();

export function spotStack(spot: SpotId): SpotId[] {
  if (spot.startsWith('top-')) return [spot];
  const hit = spotStackCache.get(spot);
  if (hit) return hit;
  const [x, , z] = DISPLAY_SPOTS[spot].at;
  const over = (other: SpotId): boolean => !other.startsWith('top-') && Math.abs(DISPLAY_SPOTS[other].at[0] - x) < AT_SPOT.stacked
    && Math.abs(DISPLAY_SPOTS[other].at[2] - z) < AT_SPOT.stacked;
  const list = SPOT_IDS.filter(over).sort((a, b) => DISPLAY_SPOTS[b].at[1] - DISPLAY_SPOTS[a].at[1]);
  spotStackCache.set(spot, list);
  return list;
}

/** Whether `spot` has an object of its own: the first of its stack in `SPOT_IDS`' order. */
const leadsStack = (spot: SpotId): boolean => SPOT_IDS.find((other) => spotStack(spot).includes(other)) === spot;

/** The piece of furniture `spot` is on, by its name before the comma ("Mantel", "Door bookcase", "Shelf", "Loft"),
 *  and every spot on it in `SPOT_IDS`' order: the spot's dialog steps through them (ui/screens/curioSpot). */
export const spotFurniture = (spot: SpotId): string => DISPLAY_SPOTS[spot].name.split(',')[0];
export const spotsBeside = (spot: SpotId): SpotId[] => SPOT_IDS.filter((other) => spotFurniture(other) === spotFurniture(spot));

/** The id of the object at display spot `spot` (ui/screens/curioSpot), its stack's, and the spot leading the stack an
 *  object's id names (null: no spot's object). */
export const spotObjectId = (spot: SpotId): string => `curioSpot-${SPOT_IDS.find((other) => spotStack(spot).includes(other))}`;
export const spotOfObject = (id: string): SpotId | null => SPOT_IDS.find((spot) => `curioSpot-${spot}` === id) ?? null;

/** Each display spot as an object to use, a stack of them as one (data/houses/home.ts; from Victor's review of #1076,
 *  "where is (E) inspect" and "dialog to place something new there"): E (a click, a tap) at a curio on display opens
 *  its card, with what else may stand there, and at an empty spot what may stand there (ui/screens/curioSpot names
 *  each by what stands on it as the arrangement is). A loft spot's floor is the loft's, so it's used from up there
 *  alone. */
export function displaySpotObjects(): Omit<VillageObject, 'room'>[] {
  return SPOT_IDS.filter(leadsStack).map((spot) => {
    const { at, turn, on } = DISPLAY_SPOTS[spot];
    const top = Math.max(...spotStack(spot).map((other) => DISPLAY_SPOTS[other].at[1]));
    const loft = on === 'loft';
    const x = at[0] + Math.sin(turn) * AT_SPOT.before;
    const z = at[2] + Math.cos(turn) * AT_SPOT.before;
    const floor = loft ? HOME_LOFT.top : 0;
    return {
      id: spotObjectId(spot), use: 'curioSpot', at: [at[0], at[2]], reach: AT_SPOT.reach,
      stand: [x, loft ? Math.min(z, HOME_LOFT.front - AT_SPOT.offEdge) : z],
      label: top - floor + AT_SPOT.label, tall: top - floor + AT_SPOT.label, floor,
      name: DISPLAY_SPOTS[spot].name, verb: 'Place a curio',
    };
  });
}

/** A point (x, z) of `p`'s own frame in the room's. */
export function inRoom(p: Placed, x: number, z: number): [number, number] {
  const c = Math.cos(p.turn), s = Math.sin(p.turn);
  return [p.x + x * c + z * s, p.z - x * s + z * c];
}

/** how near the hero must be to a spot to buy, and where the card's name hangs over the piece's foot (m) */
const BUY = { reach: 1.2, label: 0.4, tall: 0.38 };

/** The shop's spots as objects to use (data/houses/merchant.ts): each named by the piece on it as it's stocked, and
 *  away while it's bare (game/decorShop.ts). A grand spot's label hangs higher, over its piece's size. */
export function shopDecorObjects(): Omit<VillageObject, 'room'>[] {
  return SHOP_SPOT_DEFS.map((spot, i) => ({
    id: `shopDecor${i}`, use: 'decor', at: [spot.at[0], spot.at[2]], reach: BUY.reach, stand: [spot.stand[0], spot.stand[1]],
    label: spot.at[1] + BUY.label * (spot.scale ?? 1) + (spot.grand ? 0.1 : 0),
    tall: spot.at[1] + BUY.tall * (spot.scale ?? 1), name: 'Curio', verb: 'Buy',
  }));
}
