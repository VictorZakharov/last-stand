// The words of each foe's plate in the library's study corner (#964, world/foePlate.ts): a scholar's line under its
// name, and its parts named round its engraving, each by a leader line from the figure's edge at that height (`at`:
// 0 its top, 1 its feet) on that side, to its name in the plate's margin. Every foe that can be studied has one
// (data/insights.ts' keys: `lab foeplates` holds it). Each part named is one its model has
// (entities/models/, entities/foes/, entities/bosses/), as the guide's picture of it shows it from its front.
import type { EnemyId } from './enemies';

/** A part named on a plate: its name, the height on the figure its line starts at (0 top, 1 feet) and the side. */
export interface PlatePart { text: string; at: number; side: 'left' | 'right' }

/** One foe's plate: the line under its name and its parts named. */
export interface PlateWords { line: string; parts: readonly PlatePart[] }

/** the plates, by foe, in the foes' alphabetical order (an entry added in its place: `check:sorted` reads no list of
 *  objects) */
export const FOE_PLATES: Partial<Record<EnemyId, PlateWords>> = {
  barkhulk: {
    line: 'A walking oak of the Thornwood. Its seams bend soft and green under the bark.',
    parts: [
      { text: 'crown of twigs', at: 0.06, side: 'left' },
      { text: 'bark a hand thick', at: 0.32, side: 'right' },
      { text: 'green seams', at: 0.5, side: 'left' },
      { text: 'root feet', at: 0.94, side: 'right' },
    ],
  },
  bellwarden: {
    line: 'A chapel bell borne up by the ringer who never left it. Count its swing.',
    parts: [
      { text: 'crown', at: 0.04, side: 'right' },
      { text: 'cracked bronze', at: 0.42, side: 'left' },
      { text: 'sound bow', at: 0.72, side: 'right' },
      { text: 'ghostly ring', at: 0.95, side: 'left' },
    ],
  },
  brute: {
    line: 'A cinder that never cooled. Slow to turn: circle to its flank.',
    parts: [
      { text: 'burning crown', at: 0.06, side: 'right' },
      { text: 'molten seams', at: 0.34, side: 'left' },
      { text: 'slamming fists', at: 0.56, side: 'right' },
      { text: 'cooled crust', at: 0.86, side: 'left' },
    ],
  },
  cantor: {
    line: 'Choirmaster of the ossuary. It sings on the hour it died.',
    parts: [
      { text: 'crown of candles', at: 0.05, side: 'left' },
      { text: 'candle ring', at: 0.14, side: 'right' },
      { text: 'rotted vestments', at: 0.6, side: 'right' },
      { text: 'tattered hem', at: 0.94, side: 'left' },
    ],
  },
  colossus: {
    line: 'A shell of crypt stone round a void. Its legs are the oldest stone.',
    parts: [
      { text: 'horned helm', at: 0.06, side: 'left' },
      { text: 'magma core', at: 0.34, side: 'right' },
      { text: 'stone fists', at: 0.56, side: 'left' },
      { text: 'cracked legs', at: 0.86, side: 'right' },
    ],
  },
  dunestinger: {
    line: 'Plated like a gate. Watch the tail when you keep away, the pincers when you do not.',
    parts: [
      { text: 'venom sting', at: 0.1, side: 'left' },
      { text: 'plated shoulders', at: 0.36, side: 'right' },
      { text: 'great pincers', at: 0.66, side: 'left' },
      { text: 'listening legs', at: 0.72, side: 'right' },
    ],
  },
  dustdjinn: {
    line: 'A storm that learnt to talk. Come at it from the side.',
    parts: [
      { text: 'crest of sand', at: 0.05, side: 'left' },
      { text: 'borrowed gold', at: 0.3, side: 'right' },
      { text: 'burning dust', at: 0.38, side: 'left' },
      { text: 'whirl of sand', at: 0.8, side: 'right' },
    ],
  },
  husk: {
    line: 'A dead man walking, long of reach. It swings once, and hard.',
    parts: [
      { text: 'sunken skull', at: 0.07, side: 'right' },
      { text: 'withered ribs', at: 0.32, side: 'left' },
      { text: 'long reach', at: 0.5, side: 'right' },
      { text: 'shambling feet', at: 0.95, side: 'left' },
    ],
  },
  imp: {
    line: 'Daemon minor, drawn from the life. Light of body: every blow throws it.',
    parts: [
      { text: 'ridged horns', at: 0.04, side: 'right' },
      { text: 'torn wing', at: 0.25, side: 'left' },
      { text: 'hooked claws', at: 0.56, side: 'left' },
      { text: 'clawed feet', at: 0.95, side: 'left' },
    ],
  },
  linenbound: {
    line: 'Still on watch, and long past its relief. It swings once, and hard.',
    parts: [
      { text: 'golden circlet', at: 0.05, side: 'right' },
      { text: 'captain\'s collar', at: 0.22, side: 'left' },
      { text: 'trailing linen', at: 0.5, side: 'right' },
      { text: 'patient tread', at: 0.95, side: 'left' },
    ],
  },
  mossback: {
    line: 'A hulking beast grown over with moss. It plods, and its reach is long.',
    parts: [
      { text: 'mossy hump', at: 0.08, side: 'left' },
      { text: 'heavy brow', at: 0.2, side: 'right' },
      { text: 'knuckled arms', at: 0.6, side: 'left' },
      { text: 'thick hide', at: 0.82, side: 'right' },
    ],
  },
  rootmother: {
    line: 'She grew from the hollow tree. Her vine reads which way you run.',
    parts: [
      { text: 'thorned crown', at: 0.2, side: 'right' },
      { text: 'bark skin', at: 0.5, side: 'left' },
      { text: 'grasping hands', at: 0.62, side: 'right' },
      { text: 'roots for legs', at: 0.92, side: 'left' },
    ],
  },
  sandnip: {
    line: 'A jewel with a temper. Light of body: every blow throws it.',
    parts: [
      { text: 'feathered feelers', at: 0.06, side: 'right' },
      { text: 'gilded case', at: 0.4, side: 'left' },
      { text: 'nipping claws', at: 0.55, side: 'right' },
      { text: 'quick feet', at: 0.95, side: 'left' },
    ],
  },
  sporecaller: {
    line: 'A fungal caster that keeps its distance. It ducks the shots it sees.',
    parts: [
      { text: 'spore cap', at: 0.07, side: 'right' },
      { text: 'ragged mantle', at: 0.28, side: 'right' },
      { text: 'spore staff', at: 0.52, side: 'left' },
      { text: 'stalk body', at: 0.66, side: 'right' },
      { text: 'root foot', at: 0.97, side: 'right' },
    ],
  },
  stag: {
    line: 'A stag of charred wood, still burning. It charges down the lane it lights.',
    parts: [
      { text: 'burning antlers', at: 0.08, side: 'left' },
      { text: 'ember cracks', at: 0.42, side: 'right' },
      { text: 'charred hide', at: 0.56, side: 'left' },
      { text: 'cloven hooves', at: 0.94, side: 'right' },
    ],
  },
  thornheart: {
    line: 'The ancient heart of the forest. Its roar wakes the undergrowth.',
    parts: [
      { text: 'leafy crown', at: 0.06, side: 'right' },
      { text: 'heartwood', at: 0.36, side: 'left' },
      { text: 'limbs of oak', at: 0.52, side: 'right' },
      { text: 'roots', at: 0.92, side: 'left' },
    ],
  },
  thornling: {
    line: 'Small and darting, of thorn and bark. They come from every side.',
    parts: [
      { text: 'thorn spines', at: 0.1, side: 'left' },
      { text: 'bark body', at: 0.42, side: 'right' },
      { text: 'scratching claws', at: 0.62, side: 'left' },
      { text: 'twig legs', at: 0.9, side: 'right' },
    ],
  },
  twinslab: {
    line: 'Slab, the broad twin, bound to Reliquary by a chain of bone. One life for two.',
    parts: [
      { text: 'iron helm', at: 0.06, side: 'right' },
      { text: 'battered plate', at: 0.32, side: 'left' },
      { text: 'tombstone', at: 0.5, side: 'right' },
      { text: 'bone feet', at: 0.95, side: 'left' },
    ],
  },
  witch: {
    line: 'She keeps her distance and hurls the void. She sees the blow coming.',
    parts: [
      { text: 'hood', at: 0.06, side: 'left' },
      { text: 'void orb', at: 0.42, side: 'right' },
      { text: 'casting hand', at: 0.46, side: 'left' },
      { text: 'ragged robe', at: 0.86, side: 'right' },
    ],
  },
};
