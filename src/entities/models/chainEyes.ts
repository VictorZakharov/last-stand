// The chain's cuts and held strikes as he sees them himself: the same strikes, each kept in his view from the moment it's
// raised, so he can tell by his weapon which one he holds. (Taken as they are from the body the others see, the weapon was
// raised behind his own shoulder, and the view was empty until it struck.)
import { CUT } from '../../combat/chainLinks';
import { Vec3 } from '../../engine/api/index.ts';
import { downBy, read } from './swordChain';
import type { Held } from '../../combat/swordHew';

type Rows = readonly (readonly number[])[];

// Beat | the right hand (cm from his eyes: right, up, ahead) | the weapon's way (right, up, ahead)
const RIGHT = [0.00, 29, -13, 60, 30, 72, 52];
const LEFT = [2.00, -28, -13, 58, -34, 72, 50];
/** a two-hander's forehand after its blow, out to his left */
const CARRIED_ON: Rows = [
  [1.10, -5, -21, 69, -31, 12, 94],
  [1.20, -13, -28, 64, -52, 9, 84],
  [1.30, -18, -31, 60, -66, 9, 73],
  [1.40, -22, -31, 58, -74, 10, 65],
  [1.55, -28, -28, 58, -77, 16, 58],
];
const KEYS: Record<number, Rows> = {
  [CUT.open]: [
    // (heaved up there from under the view's edge as he steps in, never waiting)
    [-0.75, 32, -24, 54, 46, 40, 78],
    RIGHT,
    // (laid well out to his right: upright as it rests, nothing told a cut was coming, nor from where)
    [0.50, 20, -8, 60, 72, 28, 63],
    // (already on its way in: reared up again from where he held it, he drew back first and seemed unsure)
    [0.68, 23, -11, 63, 72, 25, 64],
    [0.80, 22, -12, 65, 62, 22, 75],
    [0.90, 15, -14, 68, 43, 18, 88],
    [1.00, 6, -16, 70, 8, 16, 98],
    // (on out to his left, slower and slower: near there two frames after the blow, it stopped dead. His fist sinks as it goes:
    // held level, his upper arm lay across the whole view)
    // (and stays in his arm's reach, the blade doing the sweeping: 90 cm off, his arm was a straight bar over the foe)
    [1.10, -2, -21, 63, -31, 12, 94],
    [1.20, -7, -27, 58, -52, 9, 84],
    [1.30, -11, -30, 54, -66, 9, 73],
    [1.40, -14, -30, 52, -74, 10, 65],
    [1.55, -18, -25, 51, -77, 16, 58],
    [1.76, -23, -20, 53, -68, 38, 57],
    LEFT,
  ],
  [CUT.back]: [
    [0, ...LEFT.slice(1)],
    [0.50, -30, -11, 58, -44, 74, 40],
    // (his fist low, or the sleeve behind it stood across a third of the view)
    [0.80, -24, -19, 65, -62, 28, 72],
    [1.00, 0, -24, 69, 0, 20, 98],
    [1.10, 13, -27, 68, 28, 18, 94],
    // (carried out in line with his arm: turned out square to his right, no arm but one from his left could hold it so)
    [1.20, 23, -27, 65, 48, 18, 85],
    [1.50, 33, -25, 60, 58, 28, 76],
    [1.75, 34, -21, 58, 52, 44, 74],
    // (low: his elbow goes over to the hand's other side from here, and with the fist up it crossed his view)
    [2.00, 29, -17, 57, 42, 60, 66],
  ],
  [CUT.drive]: [
    // (held up with its head leaning out ahead, and reared back only as it comes down: laid back over him throughout, the
    // head was out over the top of the view, and his wrist bent back as far as it goes under a bare haft)
    // (over the foe, before his brow: leaning out to his right, it was the hold of a cut from there)
    [0.00, 26, -15, 58, 38, 60, 68],
    [0.25, 20, -9, 59, 12, 58, 80],
    [0.50, 13, 0, 60, -12, 57, 81],
    [0.68, 12, 7, 62, -4, 84, 45],
    [0.80, 12, 5, 64, 4, 68, 72],
    // (down onto its crown and on through its chest, away from him, a little across: straight ahead, it stood up before
    // him and only sank out of the view, and at half across it was a chop from the side, a maul's head beside the foe)
    // (its head on the line he looks along as it lands, and as low as a foe's crown is while he looks up at it)
    [0.90, 13, -2, 66, -7, 40, 91],
    [1.00, 14, -15, 68, -12, 31, 94],
    // (and on down through it to the foot of the view: stopped at its chest, it sank a little and was lifted away)
    [1.12, 13, -23, 68, -17, 2, 98],
    [1.28, 11, -29, 65, -26, -26, 92],
    [1.55, 15, -28, 58, -38, -14, 91],
    // (its point comes up before him on its way out to the side: straight across, his wrist was left behind)
    [1.76, 23, -21, 58, -2, 50, 86],
    [2.00, 34, -16, 57, 42, 80, 30],
  ],
  [CUT.poke]: [
    [0.00, 32, -15, 40, -20, 8, 97],
    // (drawn back to where it's still seen: out of the view, the thrust had no wind-up)
    [0.50, 25, -14, 38, 12, 20, 97],
    // (his fist low and the point up at the foe: level with it, the whole of his arm lay along the view behind the hilt)
    // (on the foe already here: a thrust lands as its point goes in, before the beat)
    [0.80, 13, -17, 60, -17, 7, 98],
    [1.00, 9, -17, 75, -17, 6, 98],
    [1.30, 9, -17, 76, -17, 6, 98],
    [1.60, 23, -18, 60, -4, 26, 96],
    [2.00, 32, -16, 56, 34, 78, 40],
  ],
  [CUT.under]: [
    // (its head out to his right, side on: pointed away from him, he saw the haft's end alone)
    // (from low on his right up across the foe to high on his left, as the body the others see swings it)
    // (lying out to his right, seen along its haft: its head up, it was the hold of a cut from the right let down a little)
    [0.00, 19, -14, 58, 66, 6, 74],
    [0.50, 19, -14, 58, 72, -2, 70],
    [0.80, 16, -18, 63, 28, -8, 95],
    [1.00, 7, -12, 69, 2, 14, 98],
    // (its head goes on up in view as his arm drops away under the foe: his fist raised with it hid the foe behind his
    // forearm, the head out over the top)
    [1.20, 4, -8, 66, -30, 52, 80],
    // (his fist kept on his own side, the forearm seen coming up to it: across him, a hand stood there with no arm)
    [1.50, 6, -12, 61, -52, 62, 59],
    [2.00, 10, -18, 58, -46, 66, 59],
  ],
};
/** A two-hander's swing from underneath: its hands low and its head out ahead near level. (Its head hung down, as a
 *  one-hander's, the haft's end stood up in his face and hid the foe.) It comes up leaning right, clear of his forearm. */
const GREAT_UNDER: Rows = [
  [0.00, 34, -25, 58, 46, -4, 88],
  [0.50, 36, -26, 57, 48, -8, 86],
  [0.80, 29, -25, 62, 34, -12, 92],
  [1.00, 14, -17, 69, 5, 12, 98],
  // (up and off to his left, clear of the foe: straight up before him, the haft and his fists hid it)
  [1.20, 6, -10, 66, -40, 40, 82],
  [1.50, 0, -12, 62, -64, 44, 63],
  [2.00, 4, -16, 59, -58, 48, 66],
];
/** A two-hander's cuts across, where they aren't a one-hander's: its head comes in at a foe's chest from the side, through whoever
 *  stands there. (Tipped up till it was before him, a maul went by over the heads beside him as they were flung away.) Out of
 *  the backhand it's let down low on his right, and the overhead is heaved up from there in one go: raised at the cut's end, it
 *  stood up beside him for half a second and only drifted. */
const GREAT_KEYS: Record<number, Rows> = {
  [CUT.open]: instead(KEYS[CUT.open], [[0.68, 28, -13, 62, 74, 10, 66], [0.80, 26, -17, 64, 66, 2, 75], [0.90, 18, -17, 68, 42, 4, 91], [1.00, 6, -18, 70, 6, 8, 99],
    ...CARRIED_ON,
    // (raised as the next is wound: stood upright there at once, it hung for seven frames)
    [1.76, -29, -19, 60, -62, 30, 71], [2.00, -25, -14, 58, -52, 66, 48]]),
  [CUT.back]: instead(KEYS[CUT.back], [[0.00, -25, -14, 58, -52, 66, 48], [0.50, -31, -8, 58, -60, 62, 46], [0.80, -27, -18, 63, -70, 2, 68], [0.90, -16, -18, 68, -44, 8, 90],
    [1.20, 21, -22, 66, 40, 8, 91], [1.50, 28, -22, 62, 52, 10, 84], [1.75, 29, -21, 60, 50, 22, 83], [2.00, 29, -19, 58, 46, 40, 78]]),
  [CUT.drive]: instead(KEYS[CUT.drive], [[0.00, 29, -19, 58, 46, 40, 78], [0.25, 24, -12, 59, 32, 56, 75],
    // (up clear of the foe's face, and slowed in it: fast through, a greatsword was gone under the view as the foe was hurt)
    // (his fists no higher than his chin as it rears back: at the height of his eyes, his sleeve stood across a third of the view)
    [0.50, 18, -1, 59, 9, 62, 74], [0.68, 14, -4, 60, 0, 84, 52], [0.80, 13, -7, 62, 3, 74, 67], [0.90, 13, -14, 66, -7, 52, 85],
    [1.00, 13, -19, 69, -12, 37, 92], [1.12, 12, -25, 70, -14, 22, 97], [1.28, 11, -31, 67, -20, 2, 98]]),
  [CUT.under]: GREAT_UNDER,
};
/** `rows` with those of `others` at their beats, whether it has any there or not. */
function instead(rows: Rows, others: Rows): Rows {
  const beats = new Set(others.map(([beat]) => beat));
  return [...rows.filter(([beat]) => !beats.has(beat)), ...others].sort((a, b) => a[0] - b[0]);
}
/** The keys of a cut, by its weapon. */
function keysOf(kind: number, great: boolean): Rows {
  return (great ? GREAT_KEYS[kind] : undefined) ?? KEYS[kind] ?? (great ? GREAT_KEYS : KEYS)[CUT.back];
}
/** After a cut to his right his hand rolls thumb up, the edge down and ahead of him, from here to here in the beat. */
const ROLLED = [0.95, 1.9] as const, GREAT_ROLLED = [0.95, 1.35] as const, THUMB_UP = new Vec3(0, -1, 0.6).normalize();
/** Out of a cut to his left it rolls through the same, on to the edge the backhand leads with, from here to here in the beat:
 *  left to the change of cuts, a greatsword's guard went from one side of its blade to the other in a frame. */
const ROLLS_ON = [1.24, 1.75] as const;
/** ...a two-hander's as soon as it's through: later, his elbow was held up by it and his sleeve lay across the whole view */
const GREAT_ROLLS_ON = [1.24, 1.95] as const;
/** Out of an overhead or a thrust the weapon comes upright again, its edge from under it to ahead of him: left facing down,
 *  the edge was along the haft by the end, and his hand turned over on it in a frame. */
const STANDS = [1.35, 1.9] as const, EDGE_ON = new Vec3(0, -0.3, 1).normalize();
/** a two-hander's hands stay nearer the middle, where both reach */
const GREAT_IN = 0.72;
/** ...and raised for a cut across, its head leans out ahead of him: upright, as a one-hander's, it stood over the top of the
 *  view, and he held a bare haft. By beat, how far it leans (a forehand's end is where the backhand is raised from), and how
 *  far his hands are lowered with it (cm): across him on his left, his wrist lets it lean less. */
const LEANS: Record<number, Rows> = {
  // (low as his hands turn over on their way to the next: up in the view, his forearm lay over half of it)
  [CUT.open]: [[0, 1, 0], [0.5, 1, 9], [0.8, 0, 0], [1.4, 0, 0], [1.7, 0.6, 3], [2, 1, 5]],
  [CUT.back]: [[0, 1, 5], [0.5, 1, 7], [0.8, 0, 0], [1, 0, 1], [1.12, 0, 5], [1.24, 0, 11], [1.34, 0, 8], [1.6, 0, 0], [2, 0.4, 3]],
  // (and lower as it's reared back: at the height of his eyes, his sleeve stood across a third of the view)
  [CUT.drive]: [[0, 0.6, 7], [0.5, 0.6, 13], [0.7, 0.35, 14], [0.84, 0, 8], [0.95, 0, 0], [1.2, 0, 2], [1.4, 0, 14], [1.65, 0.3, 18], [2, 1, 9]],
};
/** how much nearer him and lower a two-hander's hands are in its overhead (cm) */
const DRAWN_IN = { back: 14, down: 4 } as const, DRAWN_IN_ONE = { back: 11, down: 8 } as const,
  NOT_DRAWN = { back: 0, down: 0 } as const;
const LEAN = { rise: 0.48, on: 1.6 } as const;
/** the edge is led along the way it goes from here to here in the beat; before and after, as at the nearer */
const LED = [0.8, 1.2] as const, STEP = 0.04;
/** how far along the weapon its way is read (m) */
const HEAD = 0.75;
/** the beat an overhead is held ready at */
const WAITS_AT = 0.5;
/** a thrust goes in with its edge down */
const DOWN = new Vec3(0, -1, 0);
const ELBOW = new Vec3(-0.55, -0.8, -0.15);
/** ...and out to his side as he swings up from underneath: straight under the fist, no arm was seen behind it */
const ELBOW_OUT = new Vec3(-0.95, -0.3, -0.1);

/** ...and right under the fists as a two-hander comes down from overhead: out to the side, the forearm lay across half the view */
const ELBOW_UNDER = new Vec3(-0.12, -1, -0.1);

/** A forehand's elbow, by beat (left, up, ahead): in under his fist through the blow, and out again as his palm turns down. Out to
 *  his side, a blow with the palm up asked more of his forearm than it turns, and his elbow went over the top to give it, the
 *  whole of his sleeve across the view for a frame. */
const ELBOW_FOREHAND: Rows = [
  [0.4, -0.55, -0.8, -0.15], [0.7, 0, -1, -0.12], [0.88, 0.45, -0.9, -0.1], [1.3, 0.45, -0.9, -0.1], [1.6, 0, -1, -0.1], [2, -0.3, -0.9, -0.1],
];
const vecOf = ([x, y, z]: readonly number[]): Vec3 => new Vec3(x, y, z);

/** The most a blow through his eyes is turned onto a foe beside where he looks (rad), and the beats it turns there and back over. */
const TURNS = { most: 0.32, from: 0.55, there: 0.92, till: 1.2, back: 1.7 } as const;
const UP = new Vec3(0, 1, 0);

/** `held` turned about his eyes onto a foe standing `aside` of where he looks (rad, to his left), at `beat`. (Every blow landed
 *  dead ahead: checked in the body, a maul stopped a hand's breadth beside a dummy that was already flung away.) */
export function turnedOnto(held: Held, aside: number, beat: number): Held {
  const share = beat < TURNS.till ? (beat - TURNS.from) / (TURNS.there - TURNS.from) : (TURNS.back - beat) / (TURNS.back - TURNS.till);
  const on = Math.min(1, Math.max(0, share)), angle = Math.max(-TURNS.most, Math.min(TURNS.most, aside)) * on * on * (3 - 2 * on);
  if (!angle) return held;
  const turn = (v: Vec3): Vec3 => v.clone().applyAxisAngle(UP, angle);
  return { at: turn(held.at), blade: turn(held.blade), palm: turn(held.palm), elbow: held.elbow };
}

/** How far to his left (rad) the head of his weapon is seen at a beat of a cut, turned onto a foe `aside` of where he looks. */
export function headSeen(kind: number, beat: number, great: boolean, aside: number): number {
  const { at, blade } = turnedOnto(eyesHeld(kind, beat, great), aside, beat);
  return Math.atan2(at.x + HEAD * blade.x, at.z + HEAD * blade.z);
}

/** How the weapon is held `at` a beat of the cut `kind` (`CUT`), as `Held` has it (left, up, ahead), about his eyes. */
export function eyesHeld(kind: number, at: number, great: boolean, waits = false): Held {
  // (held ready he waits with the head in view; the rearing back is the start of the blow)
  // (a heavy head is down in the foe as it's hurt: on the beat it was still over its crown)
  const beat = waits && kind === CUT.drive ? Math.min(at, WAITS_AT) : great && kind === CUT.drive ? (at + downBy(at, true)) / 2 : at;
  const rows = keysOf(kind, great);
  const { at: place, blade } = placed(kind, rows, beat, great);
  const led = Math.min(LED[1], Math.max(LED[0], beat));
  const way = kind === CUT.poke ? DOWN : headAt(kind, rows, led + STEP, great).sub(headAt(kind, rows, led - STEP, great));
  if (kind === CUT.back) {
    const [from, to] = great ? GREAT_ROLLED : ROLLED;
    const share = Math.min(1, Math.max(0, (beat - from) / (to - from)));
    way.addScaledVector(blade, -way.dot(blade)).normalize().lerp(THUMB_UP, share * share * (3 - 2 * share));
  }
  const [rolls, rolled] = great ? GREAT_ROLLS_ON : ROLLS_ON;
  if (kind === CUT.open && beat > rolls) {
    const linear = Math.min(1, (beat - rolls) / (rolled - rolls)), share = linear * linear * (3 - 2 * linear);
    // (while his fist is under the view: no arm turns over there without its elbow going round, and begun at the blow his
    // whole sleeve stood across the view for a frame)
    const comes = keysOf(CUT.back, great);
    const back = headAt(CUT.back, comes, LED[0] + STEP, great).sub(headAt(CUT.back, comes, LED[0] - STEP, great));
    for (const edge of [way, back]) edge.addScaledVector(blade, -edge.dot(blade)).normalize();
    way.multiplyScalar((1 - share) ** 2).addScaledVector(THUMB_UP, 3 * share * (1 - share)).addScaledVector(back, share ** 2);
  }
  if (kind === CUT.drive || kind === CUT.poke) {
    const share = Math.min(1, Math.max(0, (beat - STANDS[0]) / (STANDS[1] - STANDS[0])));
    way.normalize().lerp(EDGE_ON, share * share * (3 - 2 * share));
  }
  const palm = new Vec3().crossVectors(blade, way);
  const elbow = (kind === CUT.under ? ELBOW_OUT : kind === CUT.drive ? ELBOW_UNDER : ELBOW).clone();
  // (across him on his left it hangs under his fists: out to the side, the forearm lay over the view's foot, and as a
  // forehand ended his upper arm stood across half the view)
  if (kind === CUT.open) elbow.copy(vecOf(read(ELBOW_FOREHAND, beat)));
  if (great && kind === CUT.back) elbow.lerp(ELBOW_UNDER, 0.6 * Math.min(1, Math.max(0, place.x / 0.15)));
  return { at: place, blade, palm: palm.normalize(), elbow: elbow.normalize() };
}

function placed(kind: number, rows: Rows, beat: number, great: boolean): { at: Vec3; blade: Vec3 } {
  const [right, up, ahead, out, rise, on] = read(rows, beat);
  // (a strike with no keys of its own is the backhand's, its lean too: held left, a maul's head was out over the view)
  const leans = KEYS[kind] ? LEANS[kind] : LEANS[CUT.back];
  const [lean, lowered] = great && leans ? read(leans, beat) : [0, 0];
  // (at the arm's whole length there was no bend for the elbow to hang by, and the forearm lay flat across the view)
  const drawn = kind !== CUT.drive ? NOT_DRAWN : great ? DRAWN_IN : DRAWN_IN_ONE;
  const at = new Vec3(-right * (great ? GREAT_IN : 1), up - lowered - drawn.down, ahead - drawn.back).multiplyScalar(0.01);
  // (a two-hander's comes down before him, both arms on it: across him, a maul's head went down beside the foe's)
  const across = great && kind === CUT.drive && out < 0 ? out * 0.4 : out;
  return { at, blade: new Vec3(-across, rise * (1 + (LEAN.rise - 1) * lean), on * (1 + (LEAN.on - 1) * lean)).normalize() };
}

function headAt(kind: number, rows: Rows, beat: number, great: boolean): Vec3 {
  const { at, blade } = placed(kind, rows, beat, great);
  return at.addScaledVector(blade, HEAD);
}
