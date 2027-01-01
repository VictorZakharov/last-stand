// How Brother Hollis delivers each line, and what the faces on the cards are pictured with.
import type { HollisLine } from '../hollis';
import type { Take } from '../lips';

/** Jaw drop, lip rounding, lift at the corners and brow raise. The latter two can go negative. */
export interface SpeechPose {
  open: number; round: number; smile: number; brow: number;
  /** the mouth itself, as Bulwark's people module has it (`mouth_parts`), and how far a word leant on lifts his brows:
   *  what a grown head shows in place of the rest */
  mouth?: Float32Array;
  accent?: number;
}
export const rest: SpeechPose = { open: 0, round: 0, smile: 0, brow: 0 };

// Each line's take: his brow and smile where he leans on a word, and how he looks as he says it.
export const takes: Record<HollisLine, Take> = {
  again: [0.9, 0.65, 'warm'],
  black: [0.55, 0.62, 'thoughtful'],
  brilliant: [1, 0.85, 'surprised'],
  castle: [0.85, 0.25, 'wry'],
  challengeHand: [0.52, 0.39],
  challenges: [0.57, 0.34],
  check: [0.6, 0.18, 'proud'],
  checked: [1, -0.35, 'surprised'],
  chess: [0.83, 0.74],
  accept: [0.55, 0.63, 'warm'],
  decline: [0.83, 0.24, 'curious'],
  goodbye: [0.62, 0.76, 'warm'],
  draw: [0.48, 0.42, 'amused'],
  full: [0.39, -0.17],
  fullHand: [1, 0.72],
  arrive1: [0.46, 0.55, 'curious'],
  arrive2: [0.46, 0.55, 'curious'],
  arrive3: [0.46, 0.55, 'warm'],
  below: [-0.6, -0.19],
  door: [0.88, 0.1],
  hold1: [0.62, 0.53, 'warm'],
  hold2: [0.72, 0.5, 'warm'],
  hub: [0.94, 0.4],
  hunt: [0.58, 0.47],
  keyGiven: [-0.46, 0.22],
  leave1: [0.62, 0.53, 'warm'],
  leave2: [0.72, 0.5, 'warm'],
  leave3: [0.7, 0.63, 'warm'],
  lost: [0.85, 0.55, 'warm'],
  mate: [0.75, 0.52, 'proud'],
  none: [0.68, 0.48],
  notYet: [-0.72, -0.3],
  pages: [0.63, 0.26],
  pagesReward: [0.76, 0.52],
  pagesWhere: [0.54, -0.2],
  pen: [0.72, 0.64],
  promote: [0.55, 0.58, 'curious'],
  queen: [1, -0.48, 'worried'],
  quest: [0.72, 0.33],
  questDone: [0.58, 0.86],
  questHand: [0.99, 0.7],
  ready: [0.77, 0.49],
  resign: [0.8, 0.47, 'wistful'],
  ruins: [0.71, 0.25],
  ruinsFound: [0.84, 0.45],
  ruinsOn: [-0.54, 0.1],
  ruinsOpen: [-0.55, -0.18],
  ruinsSeen: [0.86, 0.22],
  rumour: [-0.76, -0.25],
  sealer: [0.54, 0.32],
  self: [0.8, 0.63],
  stones: [0.61, 0.58],
  sunkenKey: [-0.58, -0.16],
  take: [0.68, 0.6, 'wry'],
  trade: [0.45, 0.19, 'thoughtful'],
  village: [-0.63, -0.24],
  wallStones: [0.6, 0.42],
  white: [0.73, 0.45, 'curious'],
};

// A small set of real renders for the card. Match the continuous pose without a new GPU draw per frame.
export const portraitPoses: SpeechPose[] = [
  rest,
  { open: 0.22, round: 0, smile: 0.42, brow: 0 },
  { open: 0.54, round: 0, smile: 0.32, brow: 0 },
  { open: 1, round: 0, smile: 0.38, brow: 0.67 },
  { open: 0.43, round: 1, smile: 0, brow: 0 },
  { open: 0.39, round: 0, smile: 1, brow: 0.54 },
  { open: 0.79, round: 0.69, smile: 0, brow: 0.7 },
  { open: 0.65, round: 0, smile: -0.35, brow: -0.55 },
];

export function portraitIndex(p: SpeechPose): number {
  if (p.open < 0.08) return 0;
  let best = Infinity, index = 0;
  for (let i = 1; i < portraitPoses.length; i++) {
    const q = portraitPoses[i];
    const distance = 3 * (p.open - q.open) ** 2 + (p.round - q.round) ** 2
      + 0.3 * (p.smile - q.smile) ** 2 + 0.15 * (p.brow - q.brow) ** 2;
    if (distance < best) { best = distance; index = i; }
  }
  return index;
}
