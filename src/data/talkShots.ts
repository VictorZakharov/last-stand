// How each of the village's folk is seen while he's talked to (game/talkCam.ts), and what of his stands for each thing
// he offers: its banner is pinned over it (ui/screens/talk/talkPins.ts). In his room's frame (m), him left of the
// screen's middle: what can be asked about stands down its right.
import { SCHOLAR_DESK } from './houses/library';
import { BAR, BREW_IDS, KEEPER_SPOT } from './tavern';

export type Place = readonly [x: number, y: number, z: number];

export interface TalkShot {
  /** where the camera stands, what it looks at, and its field of view on a 16:9 screen (degrees) */
  eye: Place;
  at: Place;
  fov: number;
  /** his face, which an upright screen is filled with, over where he stands: he's followed as he leaves it */
  face: Place;
  /** how far his head reaches from his face's middle (m): up to his hair or his hat, and to a side */
  reach: { up: number; side: number };
  /** where he stands for it, and how far off it he may (m): met elsewhere, he's seen from before him instead */
  met: Place;
  within: number;
  /** what each thing offered is pinned to, by what it does or the node it leads to */
  pins: Readonly<Record<string, Place>>;
}

/** Bertram and Odo this near their places behind their counters are talked to at them; further off, where they are (m) */
export const AT_COUNTER_WITHIN = 0.6;

/** where the talk's three sample mugs stand on the bar, in the order he offers them (world/talkMugs.ts) */
export const TALK_MUGS: readonly Place[] = [
  [BAR.x - 0.14, BAR.top, -1.03],
  [BAR.x - 0.12, BAR.top, 0.08],
  [BAR.x - 0.26, BAR.top, 0.44],
];
/** how far over a mug's foot its banner points */
const OVER_MUG = 0.2;

/** A place at Hollis's table, given in the table's own frame. */
function byDesk(x: number, y: number, z: number): Place {
  const c = Math.cos(SCHOLAR_DESK.turn), s = Math.sin(SCHOLAR_DESK.turn);
  return [SCHOLAR_DESK.x + x * c + z * s, y, SCHOLAR_DESK.z - x * s + z * c];
}
const BOOK = byDesk(0, 0.86, 0.66), SCROLL = byDesk(-0.4, 1.02, 0.78), STACK = byDesk(0.42, 1, 0.72);

const BARE = { up: 0.22, side: 0.17 };
/** Odo's hat: its brim, and its plume over it */
const HATTED = { up: 0.38, side: 0.34 };

export const TALK_SHOTS: Readonly<Record<string, TalkShot>> = {
  keeper: {
    eye: [2.55, 1.72, -1.15], at: [4.6, 1.25, -0.15], fov: 40, face: [4.62, 1.62, -0.7], reach: BARE,
    met: [KEEPER_SPOT.x, 0, KEEPER_SPOT.z], within: AT_COUNTER_WITHIN,
    pins: Object.fromEntries(BREW_IDS.map((id, i) => [id, [TALK_MUGS[i][0], BAR.top + OVER_MUG, TALK_MUGS[i][2]] as const])),
  },
  scholar: {
    eye: byDesk(0.35, 1.5, 2.2), at: byDesk(0.42, 0.97, 0), fov: 40, face: byDesk(0, 1.2, 0), reach: BARE,
    met: byDesk(0, 0, 0.1), within: 0.3,
    pins: { pages: BOOK, pagesWhere: BOOK, quest: BOOK, reward: BOOK, ruins: SCROLL, ruinsOn: SCROLL, key: SCROLL,
      challengeReward: STACK },
  },
  shopCounter: {
    eye: [-0.2, 1.62, -0.95], at: [0.12, 1.37, -2.95], fov: 42, face: [0.1, 1.7, -2.95], reach: HATTED,
    met: [0.1, 0, -2.95], within: AT_COUNTER_WITHIN,
    pins: { buyCurio: [-0.95, 1.16, -2.3], curios: [-0.95, 1.16, -2.3], trade: [-0.45, 1.52, -2.4],
      furniture: [0.4, 1.18, -2.45] },
  },
};
