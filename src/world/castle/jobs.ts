// Ten jobs apiece. Each nested list belongs to one physical stop of the existing walk.
// A work stroke, hand signal or inspection uses the equipment already in the actor's hands.
import type { CastleSpeaker, Livery } from '../../data/castle';
import type { Gesture } from './movement';

export type Action = 'write' | 'dip' | 'read' | 'trace' | 'turnPage' | 'dust' | 'stamp' | 'shelve' | 'measure'
  | 'warm' | 'call' | 'listen' | 'point' | 'shade' | 'salute' | 'wave' | 'beckon' | 'halt' | 'inspect'
  | 'hammer' | 'tongs' | 'temper' | 'weigh' | 'groom' | 'pat' | 'bridle' | 'feed' | 'brush' | 'whistle' | 'lure'
  | 'glove' | 'falcon' | 'prune' | 'snip' | 'level' | 'clean' | 'knot' | 'polish' | 'sight' | 'test' | 'hone'
  | 'fold' | 'press' | 'smooth' | 'pin' | 'stir' | 'season' | 'sample' | 'fan' | 'knead' | 'roll' | 'flour'
  | 'serve' | 'wipe' | 'toast' | 'scan' | 'survey' | 'balance' | 'lift' | 'lower' | 'tip' | 'checkRope' | 'rest';
export type Job = readonly [name: string, action: Action, reach: number, gesture: Gesture, seconds?: number];
type Schedule = readonly (readonly Job[])[];
type Role = CastleSpeaker | Exclude<Livery, 'guard' | 'recruit'> | 'baker' | 'valet';

const baker: Schedule = [
  [['Knead the morning loaf', 'knead', 0, ['tuck', 'press', 'lift', 'press', 'pullR', 'press', 'rise']],
    ['Dust the dough', 'flour', 0, ['pullL', 'highL', 'reachL', 'left', 'right', 'downL']],
    ['Roll out flatbread', 'roll', 0, ['peer', 'reachR', 'pullL', 'reachL', 'pullR', 'peer']],
    ['Pinch the crust seam', 'pin', -0.05, ['downR', 'close', 'tuck', 'downL', 'close', 'nod']],
    ['Press the loaf flat', 'press', 0.12, ['lift', 'spread', 'press', 'press', 'bow', 'rise']]],
  [['Stir the oven broth', 'stir', 0, ['cockR', 'reachR', 'followL', 'pullR', 'left', 'peer']],
    ['Scatter salt over the pot', 'season', 0.16, ['highL', 'cockL', 'downR', 'downL', 'reachL', 'tuck']],
    ['Test the oven heat', 'fan', 0.4, ['reachL', 'peer', 'pullL', 'rise', 'cockR']],
    ['Skim the surface', 'sample', 0.05, ['downR', 'followL', 'reachR', 'lift', 'peer', 'cockL']]],
  [['Call for a clean trencher', 'call', 0.2, ['right', 'tuck', 'rise', 'highR', 'nod']]],
];

const carrier: Schedule = [
  [['Lower the well pails', 'lower', 0.08, ['rise', 'downL', 'bow', 'press', 'downR']],
    ['Check the near rope', 'checkRope', -1, ['cockR', 'right', 'downR', 'downR', 'tuck', 'nod']],
    ['Hoist the full buckets', 'lift', 0.12, ['bow', 'press', 'tuck', 'lift', 'rise', 'highL']],
    ['Settle the yoke', 'balance', 0.09, ['left', 'right', 'cockL', 'cockR', 'still']]],
  [['Check the crossing', 'rest', 0.45, ['right', 'cockR', 'left', 'highL', 'peer']],
    ['Counter the left swing', 'balance', -0.13, ['downL', 'followR', 'pullR', 'rise', 'cockL']]],
  [['Offer the cook a pail', 'tip', 1, ['left', 'reachL', 'downL', 'bow', 'downL', 'tuck']],
    ['Drain the other bucket', 'tip', -1, ['right', 'downR', 'press', 'followR', 'peer', 'rise']],
    ['Inspect the far knot', 'checkRope', 1, ['cockL', 'left', 'downL', 'peer', 'nod']]],
  [['Reset the empty beam', 'rest', -0.38, ['rise', 'right', 'pullL', 'left', 'tuck']]],
];

const castellan: Schedule = [
  [['Enter the gate returns', 'write', 0, ['downR', 'peer', 'followL', 'nod', 'pullR', 'downR']],
    ['Compare the watch columns', 'read', 0.16, ['right', 'peer', 'left', 'cockR', 'right', 'nod']],
    ['Seal the orders', 'stamp', -0.09, ['lift', 'highL', 'reachL', 'press', 'tuck']],
    ['Trace the northern route', 'trace', 0.18, ['cockL', 'downR', 'left', 'highL', 'followR']],
    ['Turn the duty sheet', 'turnPage', 0.14, ['left', 'pullL', 'lift', 'followR', 'press', 'nod']]],
  [['Dispatch the west runner', 'point', -0.49, ['cockR', 'followL', 'right', 'reachR', 'highR']],
    ['Call in the tally', 'beckon', 0.36, ['peer', 'left', 'pullL', 'reachL', 'pullL', 'nod']]],
  [['Warm the writing hand', 'warm', -0.11, ['tuck', 'pullR', 'close', 'right', 'close']],
    ['Inspect the keep keys', 'inspect', 0.22, ['downL', 'pullL', 'cockR', 'peer', 'nod']]],
  [['Signal the next round', 'wave', 0.45, ['highL', 'spread', 'left', 'followR', 'rise']]],
];

const chronicler: Schedule = [
  [['Copy the lost riders’ names', 'write', 0, ['peer', 'downR', 'close', 'nod', 'cockL', 'downR', 'bow']],
    ['Dip the quill', 'dip', -0.29, ['right', 'pullR', 'downR', 'press', 'lift']],
    ['Proofread the last entry', 'read', -0.17, ['downL', 'followR', 'peer', 'right', 'followL', 'nod']],
    ['Flatten the crease', 'smooth', 0.18, ['lift', 'downR', 'spread', 'press', 'downL']],
    ['Trace a family line', 'trace', -0.14, ['peer', 'left', 'tuck', 'downR', 'right']],
    ['Open a new folio', 'turnPage', 0.17, ['cockR', 'right', 'lift', 'followL', 'press']]],
  [['Check the window light', 'scan', 0.23, ['rise', 'highL', 'cockL', 'left', 'highR']],
    ['Examine the pen nib', 'inspect', -0.12, ['pullR', 'tuck', 'cockR', 'peer', 'cockL']]],
  [['Measure a spine', 'measure', 0.18, ['right', 'close', 'spread', 'left', 'nod']],
    ['Reach for the upper volume', 'shelve', 0.3, ['highL', 'reachL', 'lift', 'pullL', 'downR']]],
];

const cook: Schedule = [
  [['Turn the camp stew', 'stir', 0, ['reachR', 'downL', 'pullR', 'followR', 'reachR', 'left']],
    ['Lift a spoonful', 'sample', -0.04, ['downR', 'pullR', 'lift', 'cockR', 'peer']],
    ['Cool the broth', 'fan', 0.26, ['left', 'downL', 'reachL', 'pullL', 'bow']],
    ['Crumble dried herbs', 'season', 0.24, ['cockL', 'highL', 'close', 'press', 'downR', 'reachL']],
    ['Scrape the kettle edge', 'stir', 1.38, ['downR', 'followR', 'reachR', 'followL', 'tuck']],
    ['Check the steam', 'shade', 0.16, ['peer', 'rise', 'cockL', 'highL', 'right']]],
  [['Call the mess line', 'call', -0.05, ['right', 'rise', 'highR', 'highL', 'nod']],
    ['Direct the water carrier', 'point', 0.51, ['left', 'reachL', 'downL', 'cockR']],
    ['Wave off the crows', 'wave', 0.34, ['tuck', 'highL', 'followR', 'highL', 'spread']],
    ['Count the waiting bowls', 'inspect', 0.36, ['downR', 'nod', 'left', 'nod', 'downL']]],
];

const falconer: Schedule = [
  [['Recall Needle', 'falcon', 0, ['highR', 'tuck', 'lift', 'highL', 'rise', 'left']],
    ['Tighten the hawking glove', 'glove', 0.23, ['downL', 'close', 'pullR', 'tuck', 'pullL', 'nod']],
    ['Present the fist', 'lure', 0.38, ['pullL', 'lift', 'reachL', 'highL', 'peer']],
    ['Give a two-note whistle', 'whistle', 2, ['cockR', 'rise', 'tuck', 'rise', 'highL']],
    ['Track the climbing bird', 'shade', -0.09, ['highR', 'rise', 'highL', 'left', 'cockL']],
    ['Cast the lure wide', 'wave', 0.57, ['pullR', 'followL', 'highL', 'left', 'downL']]],
  [['Listen for the jesses', 'listen', 0.23, ['cockL', 'left', 'peer', 'cockR', 'still']],
    ['Wind the leather leash', 'knot', 0.12, ['downR', 'pullL', 'close', 'pullR', 'close']],
    ['Offer a morsel', 'feed', 0.19, ['tuck', 'downL', 'reachL', 'peer', 'highL']],
    ['Signal a turn over the garden', 'point', -0.52, ['highL', 'right', 'highR', 'reachR', 'followR']]],
];

const gardener: Schedule = [
  [['Clip the rose bed edging', 'prune', 0, ['downR', 'reachL', 'close', 'downL', 'spread', 'peer']],
    ['Trim the lower runners', 'snip', -0.1, ['bow', 'right', 'close', 'left', 'press']]],
  [['Check the first cut', 'level', 0.1, ['rise', 'cockR', 'peer', 'followL', 'nod']]],
  [['Shape the fountain hedge', 'snip', 0.18, ['left', 'lift', 'followR', 'press', 'right']],
    ['Open the centre shoots', 'prune', 1.55, ['tuck', 'reachR', 'spread', 'close', 'downL']]],
  [['Align the blades', 'level', 0.21, ['lift', 'cockL', 'right', 'close', 'nod']]],
  [['Cut back the north border', 'snip', -0.035, ['right', 'downR', 'followL', 'downL', 'bow']],
    ['Clear the hinge', 'clean', 0.18, ['pullL', 'close', 'pullR', 'peer', 'tuck']]],
  [['Inspect the blade edge', 'level', 0.34, ['rise', 'lift', 'cockR', 'left', 'cockL']]],
  [['Thin the inner branches', 'snip', 0.08, ['spread', 'reachL', 'downR', 'close', 'rise']]],
  [],
];

const gateSergeant: Schedule = [
  [['Challenge the road', 'call', 0.13, ['peer', 'rise', 'right', 'highR', 'left']],
    ['Bar the gate', 'halt', -0.18, ['tuck', 'lift', 'reachL', 'spread', 'peer']],
    ['Screen the south horizon', 'shade', -0.08, ['right', 'highR', 'rise', 'left', 'cockL']],
    ['Take the courier’s token', 'inspect', -0.27, ['downR', 'reachR', 'pullR', 'cockL', 'peer']],
    ['Release the foot traffic', 'beckon', -0.24, ['peer', 'pullL', 'left', 'reachL', 'followL']],
    ['Direct carts to the yard', 'point', -0.37, ['highR', 'followR', 'right', 'downR', 'pullR']]],
  [['Report to the wall', 'wave', -0.22, ['left', 'highL', 'highR', 'highL', 'nod']],
    ['Hear the next patrol', 'listen', -0.17, ['cockL', 'peer', 'cockR', 'right', 'rise']],
    ['Check the gate ring', 'inspect', -0.13, ['downL', 'pullL', 'peer', 'cockL', 'close']],
    ['Salute the returning guard', 'salute', -0.12, ['rise', 'tuck', 'nod', 'bow', 'rise']]],
];

const housekeeper: Schedule = [
  [['Fold the bed linen', 'fold', 0, ['downL', 'pullL', 'lift', 'followR', 'downR', 'press']],
    ['Press a clean edge', 'press', 0.08, ['tuck', 'downL', 'press', 'followR', 'nod']],
    ['Brush lint from the cloth', 'dust', 0.23, ['downR', 'followL', 'pullL', 'followR', 'reachL']],
    ['Smooth both corners', 'smooth', 0.24, ['close', 'press', 'spread', 'peer', 'left']],
    ['Pin the folded bundle', 'pin', 0.11, ['peer', 'close', 'downL', 'tuck', 'downR', 'nod']]],
  [['Inspect the linen keys', 'inspect', 0.17, ['left', 'tuck', 'pullL', 'cockL', 'peer']]],
  [['Measure the stair runner', 'measure', 0.35, ['spread', 'left', 'right', 'close', 'downL']],
    ['Call for a page', 'call', 0.18, ['highL', 'peer', 'right', 'rise', 'nod']],
    ['Signal the hearth side', 'point', 0.58, ['left', 'followL', 'reachL', 'cockL', 'nod']]],
  [['Check the apron ties', 'knot', 0.08, ['downR', 'close', 'pullR', 'pullL', 'rise']]],
];

const page: Schedule = [
  [['Fill the west cup', 'serve', 0, ['right', 'peer', 'downL', 'press', 'lift', 'cockR']],
    ['Wipe the west setting', 'wipe', -0.19, ['downR', 'reachR', 'followL', 'pullR', 'left']]],
  [['Check the east rim', 'inspect', -0.19, ['peer', 'cockR', 'pullR', 'downR', 'nod']],
    ['Pour for the east bench', 'serve', 1.16, ['cockL', 'downL', 'left', 'bow', 'tuck', 'rise']],
    ['Straighten the east trencher', 'wipe', -0.11, ['right', 'followR', 'reachR', 'close', 'nod']]],
  [['Acknowledge the head table', 'salute', -0.15, ['rise', 'right', 'bow', 'nod', 'still']]],
  [['Request more water', 'toast', 0.28, ['lift', 'highL', 'highL', 'cockR', 'peer']],
    ['Listen for the cook', 'listen', -0.14, ['cockR', 'left', 'peer', 'right', 'nod']],
    ['Check the jug handle', 'knot', 0.25, ['pullL', 'close', 'cockL', 'tuck', 'lift']],
    ['Thank the baker', 'wave', -0.42, ['highR', 'right', 'followL', 'right', 'bow']]],
];

const quartermaster: Schedule = [
  [['Oil the training sword', 'polish', 0, ['peer', 'left', 'followR', 'downR', 'pullR', 'tuck']],
    ['Sight down the edge', 'sight', 0.18, ['lift', 'cockL', 'right', 'peer', 'highL']],
    ['Buff the blade tip', 'hone', 0.36, ['right', 'downR', 'reachR', 'left', 'pullR']],
    ['Test the crossguard', 'test', 0.22, ['tuck', 'close', 'peer', 'cockR', 'nod']],
    ['Wipe the ricasso', 'hone', 0.13, ['left', 'pullL', 'close', 'downR', 'followL']]],
  [['Count the empty hooks', 'point', -0.34, ['right', 'highR', 'left', 'right', 'nod']],
    ['Check the tang', 'test', 0.14, ['lift', 'cockR', 'downL', 'peer', 'pullR']]],
  [['Warm the sword hand', 'warm', 0.21, ['rise', 'close', 'pullL', 'spread', 'tuck']],
    ['Inspect the sword in firelight', 'sight', 0.35, ['highL', 'right', 'cockR', 'highR', 'left']]],
  [['Test the balance', 'weigh', 0.21, ['lift', 'downL', 'pullL', 'cockL', 'rise']]],
];

const smith: Schedule = [
  [['Draw out the hot iron', 'hammer', 0, ['pullR', 'downR', 'reachR', 'press', 'lift', 'bow', 'right']],
    ['Turn the stock', 'tongs', 0.14, ['downL', 'lift', 'followR', 'pullL', 'nod']],
    ['Planish the face', 'hammer', 1.31, ['lift', 'press', 'peer', 'lift', 'press', 'nod']],
    ['Check the forged edge', 'temper', 0.16, ['tuck', 'pullL', 'left', 'peer', 'cockR']],
    ['Set the heel', 'hammer', 0.82, ['right', 'highR', 'bow', 'downR', 'rise']],
    ['Lift the shoe free', 'tongs', 0.28, ['downL', 'reachL', 'pullL', 'rise', 'highL']]],
  [['Test the forge heat', 'warm', 0.14, ['reachL', 'peer', 'right', 'pullL', 'close']],
    ['Present the iron to the coals', 'temper', 0.25, ['left', 'downL', 'reachL', 'press', 'pullL']],
    ['Weigh the hammer', 'weigh', -0.24, ['right', 'lift', 'downR', 'pullR', 'cockL']],
    ['Inspect the colour of the shoe', 'tongs', 0.34, ['highL', 'followL', 'downL', 'reachL', 'nod']]],
];

const stablehand: Schedule = [
  [['Groom the grey', 'groom', 0, ['peer', 'reachR', 'highR', 'pullR', 'nod', 'left']],
    ['Smooth the forelock', 'pat', 0.12, ['highR', 'lift', 'reachR', 'downR', 'peer']],
    ['Check the grey’s noseband', 'bridle', 0.07, ['close', 'peer', 'cockR', 'reachR', 'tuck']]],
  [['Brush loose hair from the pad', 'brush', 0.21, ['right', 'pullR', 'followL', 'pullR', 'downR']]],
  [['Offer the chestnut feed', 'feed', 0.28, ['tuck', 'reachL', 'downL', 'peer', 'nod']],
    ['Comb the second mane', 'groom', 1.36, ['highR', 'peer', 'downR', 'right', 'reachR', 'lift'], 5.625],
    ['Rub under the cheek strap', 'bridle', -0.09, ['downR', 'followL', 'cockR', 'pullR', 'peer']],
    ['Calm the second horse', 'pat', -0.025, ['rise', 'highR', 'reachR', 'pullR', 'downR', 'nod']]],
  [['Whistle for the farrier', 'whistle', 1, ['right', 'rise', 'cockR', 'highL', 'left']],
    ['Inspect the brush', 'inspect', -0.21, ['downR', 'lift', 'cockR', 'right', 'nod']]],
];

const valet: Schedule = [
  [['Check the riders’ blankets', 'inspect', -0.27, ['downL', 'spread', 'right', 'close', 'nod']],
    ['Dust the long room ledge', 'dust', -0.25, ['left', 'reachR', 'followR', 'pullR', 'nod']],
    ['Count the empty beds', 'point', -0.45, ['right', 'reachR', 'left', 'reachR', 'highR']],
    ['Inspect the candle line', 'scan', 0.08, ['highR', 'cockL', 'rise', 'right', 'peer']]],
  [['Hail the stair guard', 'wave', -0.35, ['rise', 'highR', 'right', 'followL', 'cockR']],
    ['Hear the hall bell', 'listen', -0.19, ['highL', 'cockR', 'peer', 'nod', 'left']]],
  [['Raise the jug to the hall', 'toast', 0.35, ['pullL', 'lift', 'highL', 'highL', 'bow']],
    ['Watch for a refill signal', 'scan', -0.52, ['right', 'peer', 'cockR', 'left', 'nod']],
    ['Check both tables below', 'survey', -0.23, ['peer', 'left', 'nod', 'right', 'rise']]],
  [['Bow at the landing', 'salute', -0.23, ['tuck', 'bow', 'bow', 'nod', 'rise']]],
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
