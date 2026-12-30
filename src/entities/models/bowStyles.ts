// Each bow base's own build (#749): its limbs' length, lean and curve, its tips, its riser's length and fittings and its
// colours, as parameters the one working bow (`models/bow.ts`) is built from. Every bow keeps the same grip, shelf and
// sight window, so the hand, the arrow's rest and the nock sit where the ranger's poses put them whatever the base; a
// bow's brace height and string length follow from its limbs, and the draw bends them as far as keeps the string its
// length (`Bow.set`). Each braced string stands 18 to 21.5 cm off the grip, and each bow takes the ranger's whole draw
// (its nock 0.85 to 0.97 m behind the grip) with its limbs bent short of `most` (worked out for every style by the
// bisection `Bow.set` runs: the short flat bow at 1.20 m tip to tip had to curl its tips back in past 0.9 m).

/** what each of a bow's materials is, as a style tints it (`Bow.style`) */
export type BowRole = 'fittings' | 'grip' | 'inlay' | 'limb' | 'riser' | 'serving' | 'string' | 'tips';

/** a material's look for a style (sRGB colours); what isn't given stays as the material was built */
export interface BowTint {
  color?: number;
  metalness?: number;
  roughness?: number;
  emissive?: number;
}

/** what's laid along each limb: the gilt vine down the belly, bands bound round the limb at shares of its length, or nothing */
export type BowInlay = { kind: 'vine' } | { kind: 'bands'; at: readonly number[]; len: number } | { kind: 'none' };

export interface BowStyle {
  /** its own name, for the lab and the caches */
  readonly id: string;
  /** half the riser's length, to the limbs' pockets (m; 0.2 to 0.26: the grip, the shelf and the window are the same in
   *  every riser, and the riser's ends are stretched or shortened to it) */
  readonly riser: number;
  /** each limb's length along it (m), and the share of it that bends (the rest, its tip, is stiff) */
  readonly limb: number;
  readonly work: number;
  /** the braced limb: its lean back from the pocket (rad), its curve back along the working part and on along the tip (rad/m:
   *  negative curls the tip forward, a recurve), and a kink forward where the two meet (rad: a horn bow's ears) */
  readonly lean: number;
  readonly curve: number;
  readonly recurve: number;
  readonly knee: number;
  /** how much of the draw's added bend reaches the stiff tip */
  readonly stiff: number;
  /** the most the limbs bend as the string is drawn (rad/m), the bisection's bound */
  readonly most: number;
  /** the limb's half width and half thickness at its root and its tip (m), and its section's shape: the powers on the
   *  across and through of a circle (0.5 and 0.7 a flat limb's rounded oblong, 1 an ellipse) */
  readonly width: readonly [number, number];
  readonly thick: readonly [number, number];
  readonly section: readonly [number, number];
  /** the limbs' wood (sRGB) on the back and on the belly, and the stiff tips' own where they're of another stuff */
  readonly back: number;
  readonly belly: number;
  readonly ears?: number;
  /** the caps on the limbs' ends: polished horn with the string's groove, a small plain nock, or a crystal */
  readonly cap: 'crystal' | 'horn' | 'nock';
  readonly inlay: BowInlay;
  /** brass rings towards the riser's ends (sinew bound inside them), and the leaf on its face above the window */
  readonly rings: boolean;
  readonly leaf: boolean;
  /** its materials' looks, by what each is */
  readonly tints: Readonly<Partial<Record<BowRole, BowTint>>>;
}

/** The recurve the ranger was first built with: lacquered limbs, horn tips, brass rings, a walnut riser and a gilt vine. */
export const RECURVE: BowStyle = {
  id: 'recurve', riser: 0.24, limb: 0.5, work: 0.72, lean: 0.25, curve: 1.6, recurve: -5, knee: 0, stiff: 0.15, most: 4,
  width: [0.022, 0.009], thick: [0.0085, 0.005], section: [0.5, 0.7], back: 0xbd9160, belly: 0x9c5a34,
  cap: 'horn', inlay: { kind: 'vine' }, rings: true, leaf: true, tints: {},
};

/** A leather collar's look on a plain bow's grip ends and its nocking point (the brass, where a bow has no brass). */
const LEATHER_FITTINGS: BowTint = { color: 0x3e2a1c, metalness: 0, roughness: 0.9 };

/** Each bow base's style. Bases not here (none yet) are built as the recurve. */
export const BOW_STYLES: Readonly<Record<string, BowStyle>> = {
  // a recurve of bronze in segments, darker bronze bands at their joints
  'Bronzerib Recurve': {
    id: 'bronzerib', riser: 0.24, limb: 0.5, work: 0.62, lean: 0.289, curve: 1.9, recurve: -5, knee: 0, stiff: 0.1, most: 6,
    width: [0.024, 0.01], thick: [0.009, 0.0055], section: [0.5, 0.7], back: 0xb8864a, belly: 0x8a5a2c,
    cap: 'horn', inlay: { kind: 'bands', at: [0.08, 0.19, 0.3, 0.41, 0.52, 0.63, 0.75, 0.87], len: 0.01 }, rings: true, leaf: true,
    tints: {
      limb: { metalness: 0.65, roughness: 0.45 }, riser: { color: 0x7a5030, metalness: 0.5, roughness: 0.55 }, grip: { color: 0x3a2418 },
      fittings: { color: 0xc0843e, metalness: 1, roughness: 0.4 }, tips: { color: 0xb07a3a, metalness: 1, roughness: 0.35 },
      inlay: { color: 0x5a3a1e, metalness: 0.8, roughness: 0.5 },
    },
  },
  'Ember Bow': {
    ...RECURVE, id: 'ember', back: 0x822609, belly: 0x33100c, cap: 'crystal',
    tints: {
      riser: { color: 0x331717 }, grip: { color: 0x231514 }, tips: { color: 0xff540c },
      fittings: { color: 0xc46628, metalness: 0.78, roughness: 0.36 }, inlay: { color: 0xff9928 },
    },
  },
  // black lacquer and gold: the recurve's own shape, its vine, rings, leaf and caps in gold
  'Gloamgold Bow': {
    ...RECURVE, id: 'gloamgold', back: 0x1c1a1a, belly: 0x111010,
    tints: {
      limb: { roughness: 0.55 }, riser: { color: 0x161414, roughness: 0.6 }, grip: { color: 0x1e1a18 },
      fittings: { color: 0xe8b54a, metalness: 1, roughness: 0.3 }, tips: { color: 0xe0b04a, metalness: 1, roughness: 0.3 },
      inlay: { color: 0xf0c45a, metalness: 0.9, roughness: 0.25 },
    },
  },
  // a horn bow: short working limbs and long stiff ears kinked forward, bound at the knee; a dark horn belly and a
  // bark-brown sinew back, the ears pale
  'Hornback Bow': {
    id: 'hornback', riser: 0.2, limb: 0.55, work: 0.64, lean: 0.264, curve: 2, recurve: 0.2, knee: 0.888, stiff: 0.04, most: 6,
    width: [0.021, 0.011], thick: [0.0095, 0.0085], section: [0.55, 0.7], back: 0x9b7b4f, belly: 0x3b2a20, ears: 0xd9c9a3,
    cap: 'horn', inlay: { kind: 'bands', at: [0.615, 0.665], len: 0.022 }, rings: true, leaf: false,
    tints: {
      riser: { color: 0x3b2a20 }, grip: { color: 0x6b2a22 },
      inlay: { color: 0x2a2018, metalness: 0, roughness: 0.9 },
    },
  },
  // a plain flatbow of one stave: wide flat limbs without a recurve, small horn nocks, leather at the grip
  'Hunting Bow': {
    id: 'hunting', riser: 0.2, limb: 0.52, work: 0.88, lean: 0.218, curve: 0.85, recurve: 1.4, knee: 0, stiff: 0.5, most: 6,
    width: [0.027, 0.013], thick: [0.0075, 0.0048], section: [0.45, 0.6], back: 0xc9a06a, belly: 0xa87442,
    cap: 'nock', inlay: { kind: 'none' }, rings: false, leaf: false,
    tints: { riser: { color: 0x8a6238 }, grip: { color: 0x5b3a26 }, fittings: LEATHER_FITTINGS },
  },
  // a reinforced flatbow: wide, flat limbs bound with iron bands, iron caps and rings
  'Ironbound Flatbow': {
    id: 'ironbound', riser: 0.22, limb: 0.54, work: 0.88, lean: 0.241, curve: 0.75, recurve: 0.75, knee: 0, stiff: 0.55, most: 6,
    width: [0.032, 0.017], thick: [0.0078, 0.0055], section: [0.4, 0.6], back: 0x8b6b48, belly: 0x6e4a2e,
    cap: 'horn', inlay: { kind: 'bands', at: [0.1, 0.26, 0.42, 0.58, 0.74, 0.9], len: 0.016 }, rings: true, leaf: false,
    tints: {
      riser: { color: 0x4a3526 }, grip: { color: 0x3a2a20 },
      fittings: { color: 0x6a6f76, metalness: 0.9, roughness: 0.5 }, tips: { color: 0x5a5f66, metalness: 0.9, roughness: 0.45 },
      inlay: { color: 0x5a5f66, metalness: 0.9, roughness: 0.5 },
    },
  },
  // a tall self bow of yew: narrow deep limbs, cream sapwood on the back and orange heartwood on the belly, horn nocks
  // and a green leather grip
  Longbow: {
    id: 'longbow', riser: 0.22, limb: 0.66, work: 0.95, lean: 0.177, curve: 0.45, recurve: 0.45, knee: 0, stiff: 0.8, most: 6,
    width: [0.017, 0.0075], thick: [0.012, 0.0058], section: [0.85, 0.75], back: 0xe6cf9e, belly: 0xb4552c,
    cap: 'nock', inlay: { kind: 'none' }, rings: false, leaf: false,
    tints: { riser: { color: 0xa85a33 }, grip: { color: 0x4b5a3a }, fittings: LEATHER_FITTINGS },
  },
  // the ranger's first bow
  'Recurve Bow': RECURVE,
  // dark wood with green crystal tips, its tips curled a little further and a pale green vine down the bellies
  'Thornglass Bow': {
    ...RECURVE, id: 'thornglass', limb: 0.53, work: 0.66, lean: 0.216, recurve: -5, stiff: 0.12, back: 0x3a2a24, belly: 0x241815,
    cap: 'crystal',
    tints: {
      riser: { color: 0x2a1e1a }, grip: { color: 0x2b3a2a }, fittings: { color: 0x7d8a80, metalness: 1, roughness: 0.45 },
      tips: { color: 0x3fd17a, metalness: 0, roughness: 0.15, emissive: 0x145c30 }, inlay: { color: 0x8fd9a8, metalness: 0.6, roughness: 0.3 },
    },
  },
};

/** The style a bow of base `base` is built as (the recurve for a base not listed). */
export const bowStyleOf = (base: string | null | undefined): BowStyle => (base ? BOW_STYLES[base] : undefined) ?? RECURVE;
