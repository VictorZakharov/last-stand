// Ten jobs apiece. Each nested list belongs to one physical stop of the existing walk.
// A work stroke, hand signal or inspection uses the equipment already in the actor's hands.
import type { CastleSpeaker, Livery } from '../../data/castle';

export type Action = 'write' | 'dip' | 'read' | 'trace' | 'turnPage' | 'dust' | 'stamp' | 'shelve' | 'measure'
  | 'warm' | 'call' | 'listen' | 'point' | 'shade' | 'salute' | 'wave' | 'beckon' | 'halt' | 'inspect'
  | 'hammer' | 'tongs' | 'temper' | 'weigh' | 'groom' | 'pat' | 'bridle' | 'feed' | 'brush' | 'whistle' | 'lure'
  | 'glove' | 'falcon' | 'prune' | 'snip' | 'level' | 'clean' | 'knot' | 'polish' | 'sight' | 'test' | 'hone'
  | 'fold' | 'press' | 'smooth' | 'pin' | 'stir' | 'season' | 'sample' | 'fan' | 'knead' | 'roll' | 'flour'
  | 'serve' | 'wipe' | 'toast' | 'balance' | 'lift' | 'lower' | 'tip' | 'checkRope' | 'rest';
export type Job = readonly [name: string, action: Action, reach?: number];
type Schedule = readonly (readonly Job[])[];
type Role = CastleSpeaker | Exclude<Livery, 'guard' | 'recruit'> | 'baker' | 'valet';

const baker: Schedule = [
  [['Knead the morning loaf', 'knead'], ['Dust the dough', 'flour'], ['Roll out flatbread', 'roll'],
    ['Pinch the crust seam', 'pin', -0.05], ['Press the loaf flat', 'press', 0.12]],
  [['Stir the oven broth', 'stir'], ['Scatter salt over the pot', 'season', 0.16],
    ['Test the oven heat', 'fan', 0.4], ['Skim the surface', 'sample', 0.05]],
  [['Call for a clean trencher', 'call', 0.2]],
];

const carrier: Schedule = [
  [['Lower the well pails', 'lower', 0.08], ['Check the near rope', 'checkRope', -1],
    ['Hoist the full buckets', 'lift', 0.12], ['Settle the yoke', 'balance', 0.09]],
  [['Check the crossing', 'rest', 0.45], ['Counter the left swing', 'balance', -0.13]],
  [['Offer the cook a pail', 'tip', 1], ['Drain the other bucket', 'tip', -1],
    ['Inspect the far knot', 'checkRope', 1]],
  [['Reset the empty beam', 'rest', -0.38]],
];

const castellan: Schedule = [
  [['Enter the gate returns', 'write'], ['Compare the watch columns', 'read', 0.16],
    ['Seal the orders', 'stamp', -0.09], ['Trace the northern route', 'trace', 0.18],
    ['Turn the duty sheet', 'turnPage', 0.14]],
  [['Dispatch the west runner', 'point', -0.49], ['Call in the tally', 'beckon', 0.36]],
  [['Warm the writing hand', 'warm', -0.11], ['Inspect the keep keys', 'inspect', 0.22]],
  [['Signal the next round', 'wave', 0.45]],
];

const chronicler: Schedule = [
  [['Copy the lost riders’ names', 'write'], ['Dip the quill', 'dip', -0.29],
    ['Proofread the last entry', 'read', -0.17], ['Flatten the crease', 'smooth', 0.18],
    ['Trace a family line', 'trace', -0.14], ['Open a new folio', 'turnPage', 0.17]],
  [['Check the window light', 'shade', 0.13], ['Examine the pen nib', 'inspect', -0.12]],
  [['Measure a spine', 'measure', 0.18], ['Reach for the upper volume', 'shelve', 0.3]],
];

const cook: Schedule = [
  [['Turn the camp stew', 'stir'], ['Lift a spoonful', 'sample', -0.04],
    ['Cool the broth', 'fan', 0.26], ['Crumble dried herbs', 'season', 0.24],
    ['Scrape the kettle edge', 'stir', 1.38], ['Check the steam', 'shade', 0.16]],
  [['Call the mess line', 'call', -0.05], ['Direct the water carrier', 'point', 0.51],
    ['Wave off the crows', 'wave', 0.34], ['Count the waiting bowls', 'inspect', 0.36]],
];

const falconer: Schedule = [
  [['Recall Needle', 'falcon'], ['Tighten the hawking glove', 'glove', 0.23],
    ['Present the fist', 'lure', 0.38], ['Give a two-note whistle', 'whistle', 2],
    ['Track the climbing bird', 'shade', 0.09], ['Cast the lure wide', 'wave', 0.57]],
  [['Listen for the jesses', 'listen', 0.23], ['Wind the leather leash', 'knot', 0.12],
    ['Offer a morsel', 'feed', 0.19], ['Signal a turn over the garden', 'point', -0.52]],
];

const gardener: Schedule = [
  [['Clip the rose tips', 'prune'], ['Trim the lower runners', 'snip', -0.1]],
  [['Check the first cut', 'level', 0.1]],
  [['Shape the fountain hedge', 'snip', 0.18], ['Open the centre shoots', 'prune', 1.55]],
  [['Align the blades', 'level', 0.21]],
  [['Cut back the north border', 'snip', -0.035], ['Clear the hinge', 'clean', 0.18]],
  [['Inspect the blade edge', 'level', 0.34]],
  [['Thin the inner branches', 'snip', 0.08]],
  [],
];

const gateSergeant: Schedule = [
  [['Challenge the road', 'call', 0.13], ['Bar the gate', 'halt', 0.38],
    ['Screen the south horizon', 'shade', 0.06], ['Take the courier’s token', 'inspect', -0.27],
    ['Release the foot traffic', 'beckon', 0.32], ['Direct carts to the yard', 'point', -0.61]],
  [['Report to the wall', 'wave', 0.51], ['Hear the next patrol', 'listen', 0.17],
    ['Check the gate ring', 'inspect', 0.13], ['Salute the returning guard', 'salute', 0.12]],
];

const housekeeper: Schedule = [
  [['Fold the bed linen', 'fold'], ['Press a clean edge', 'press', 0.08],
    ['Brush lint from the cloth', 'dust', 0.23], ['Smooth both corners', 'smooth', 0.24],
    ['Pin the folded bundle', 'pin', 0.11]],
  [['Inspect the linen keys', 'inspect', 0.17]],
  [['Measure the stair runner', 'measure', 0.35], ['Call for a page', 'call', 0.18],
    ['Signal the hearth side', 'point', 0.58]],
  [['Check the apron ties', 'knot', 0.08]],
];

const page: Schedule = [
  [['Fill the west cup', 'serve'], ['Wipe the west setting', 'wipe', -0.19]],
  [['Check the east rim', 'inspect', -0.19], ['Pour for the east bench', 'serve', 1.16],
    ['Straighten the east trencher', 'wipe', -0.11]],
  [['Acknowledge the head table', 'salute', -0.15]],
  [['Request more water', 'toast', 0.28], ['Listen for the cook', 'listen', -0.14],
    ['Check the jug handle', 'knot', 0.25], ['Thank the baker', 'wave', -0.42]],
];

const quartermaster: Schedule = [
  [['Oil the training sword', 'polish'], ['Sight down the edge', 'sight', 0.18],
    ['Buff the blade tip', 'hone', 0.36], ['Test the crossguard', 'test', 0.22],
    ['Wipe the ricasso', 'hone', 0.13]],
  [['Count the empty hooks', 'point', -0.34], ['Check the tang', 'test', 0.14]],
  [['Warm the sword hand', 'warm', 0.21], ['Inspect the sword in firelight', 'sight', 0.35]],
  [['Test the balance', 'weigh', 0.21]],
];

const smith: Schedule = [
  [['Draw out the hot iron', 'hammer'], ['Turn the stock', 'tongs', 0.14],
    ['Planish the face', 'hammer', 1.31], ['Check the forged edge', 'temper', 0.16],
    ['Set the heel', 'hammer', 0.82], ['Lift the shoe free', 'tongs', 0.28]],
  [['Test the forge heat', 'warm', 0.14], ['Present the iron to the coals', 'temper', 0.25],
    ['Weigh the hammer', 'weigh', -0.24], ['Signal the striker', 'point', 0.46]],
];

const stablehand: Schedule = [
  [['Groom the grey', 'groom'], ['Smooth the forelock', 'pat', 0.12],
    ['Check the grey’s noseband', 'bridle', 0.07]],
  [['Brush loose hair from the pad', 'brush', 0.21], ['Offer the chestnut feed', 'feed', 0.28]],
  [['Comb the second mane', 'groom', 1.36], ['Rub under the cheek strap', 'bridle', -0.09],
    ['Calm the second horse', 'pat', -0.025]],
  [['Whistle for the farrier', 'whistle', 1], ['Inspect the brush', 'inspect', -0.21]],
];

const valet: Schedule = [
  [['Check the riders’ blankets', 'measure', 0.27], ['Dust the long room ledge', 'dust', -0.25],
    ['Count the empty beds', 'point', -0.45], ['Inspect the candle line', 'shade', -0.08]],
  [['Hail the stair guard', 'wave', -0.35], ['Hear the hall bell', 'listen', -0.19]],
  [['Raise the jug to the hall', 'toast', 0.35], ['Watch for a refill signal', 'shade', -0.19],
    ['Direct visitors along the bridge', 'point', -0.54]],
  [['Bow at the landing', 'salute', -0.23]],
];

// sorted
export const JOBS: Record<Role, Schedule> = {
  baker,
  carrier,
  castellan,
  chronicler,
  cook,
  falconer,
  gardener,
  gateSergeant,
  housekeeper,
  page,
  quartermaster,
  smith,
  stablehand,
  valet,
};
