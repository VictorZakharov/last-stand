// The lone Sword's held strikes: a press held stops the cut in its wind-up, the sword raised ready, and lets it go with the
// button. Which strike waits follows the mouse's pull, or else where he moves and where the foes stand.

export type Strike = 'right' | 'left' | 'overhead' | 'poke' | 'under';
/** the mouse pulled down, or a step back: a sword's point goes straight through, an axe or a mace comes up from underneath */
export const lowStrike = (weapon: string | null, other: string | null = null): Strike =>
  ([weapon, other ?? weapon].every(name => name === 'Sword' || name === 'Greatsword') ? 'poke' : 'under');
/** Which of a pair's weapons make a held strike (0 the right hand's, 1 the left's): each its own side's cut, and both the rest.
 *  (All were the right's: from play, "why he needs the other sword then".) */
export const pairStrikes = (strike: Strike): readonly number[] => (strike === 'right' ? [0] : strike === 'left' ? [1] : [0, 1]);
/** Whether a strike goes in deep on its own line: in the back, it's a backstab. */
export const deep = (strike?: Strike): boolean => strike === 'poke' || strike === 'under';
/** how much longer than the Sword's each weapon's strikes take: its weight is slower to turn round */
const PACE: Record<string, number> = { Axe: 1.08, Mace: 1.15, Greatsword: 1.3, Greataxe: 1.45, Maul: 1.6 };
export const paceOf = (weapon: string | null): number => PACE[weapon ?? ''] ?? 1;
/** each strike's cut (swordChain.ts: the chain's three, the poke, the backhand it opens with), the beat of it he waits
 *  at, the beat a press still held is taken for a held strike at (the overhead's before its blade drops behind him), and its
 *  time from its start to the blow and from there to settled (s) */
export const STRIKES: Record<Strike, { link: number; beat: number; takes: number; wind: number; out: number }> = {
  right: { link: 0, beat: 0.42, takes: 0.42, wind: 0.231, out: 0.189 },
  left: { link: 4, beat: 0.36, takes: 0.36, wind: 0.3, out: 0.24 },
  overhead: { link: 2, beat: 0.66, takes: 0.26, wind: 0.36, out: 0.203 },
  poke: { link: 3, beat: 0.4, takes: 0.4, wind: 0.27, out: 0.3 },
  under: { link: 5, beat: 0.4, takes: 0.4, wind: 0.32, out: 0.3 },
};

/** A strike held ready. */
export interface Brace {
  strike: Strike;
  /** how long he has held one ready, and this one (s) */
  held: number;
  since: number;
  /** the other games have been told of it */
  shown?: boolean;
  /** pulled from one strike's pose to another's */
  changed: boolean;
  /** how much longer his weapon's weight makes a change of side take (`paceOf`) */
  pace: number;
  /** the button is up: it goes as soon as the pose is reached */
  let?: boolean;
  /** the strike the mouse's pull picked */
  pulled?: Strike;
  /** which strike it is has been settled, by a pull or by none coming */
  chosen?: boolean;
  /** he looks up over the horizon (`looksHigh`) */
  high?: boolean;
  /** it has become a Power Strike (data/powerStrike.ts) */
  peak?: boolean;
}

export const BRACE = {
  /** a pose is reached by then, from the cut's wind-up and from another strike's pose; let go sooner, a strike waits for it (s) */
  settle: 0.17, high: 0.22, changes: 0.22,
  /** a press up again within this of being taken for a held one is a tap: its cut goes on (s) */
  tap: 0.09,
  /** ...and one held this long with no pull is the strike a hold makes by itself (s): asked for at once, the weapon went down
   *  for it and up again before the hand had begun to pull */
  unasked: 0.16,
  /** a pull this far picks a strike (px), and goes no further than this: pulled back the other way, it's soon the other
   *  strike's. (Let go of at 7 a second, as it was, only a flick was ever heard: a hand pulling steadily at 250 px/s
   *  never came to the 42 px asked for, from play, "I dont see it working") */
  pull: 24, most: 46,
  /** how far either side of straight down a pull is still a poke's, and of straight up an overhead's (degrees), and how
   *  much further round a pull goes before it leaves the strike it's on: a hand pulls down towards itself, seldom straight */
  down: 62, up: 48, keeps: 8,
  /** looked up this far over the horizon (degrees) a strike comes from overhead, until the look is this far under it again */
  looks: 10, lower: 2,
  /** a strike starts to gather strength once held this long, and hits hardest held this long (s), by this much more (from
   *  the owner: "reduce regular strike charge time by 1/3": they were 0.2 and 1) */
  gathers: 0.133, full: 0.667, power: 0.5,
  /** ...and one held this long becomes a Power Strike, once he has the Energy for it (s): half a second past its strongest,
   *  as it always was ("keep power strike additional charge time same") */
  peak: 1.167,
  /** over the shoulder, how far a strike let go turns him in to the foe it's meant for (rad) */
  turns: 0.95,
};

export const bracing = (strike: Strike, pace = 1): Brace => ({ strike, pace, changed: false, held: 0, since: 0 });

/** How far a strike held `held` seconds has gathered its strength, 0 to 1: nothing for one hardly held. */
export const gathered = (held: number): number => Math.min(1, Math.max(0, held - BRACE.gathers) / (BRACE.full - BRACE.gathers));
/** How far past its strongest it has gathered into a Power Strike, 0 to 1. */
export const peaking = (held: number): number => Math.min(1, Math.max(0, held - BRACE.full) / (BRACE.peak - BRACE.full));
/** How much harder it hits. */
export const heldPower = (held: number): number => 1 + BRACE.power * gathered(held);

/** How far the mouse is pulled since the button went down (px, right and down), held as a stick is. */
export interface Pull { x: number; y: number }

/** `pull` moved by the mouse. */
export function pullBy(pull: Pull, x: number, y: number): void {
  pull.x += x;
  pull.y += y;
  const far = Math.hypot(pull.x, pull.y);
  if (far <= BRACE.most) return;
  pull.x *= BRACE.most / far;
  pull.y *= BRACE.most / far;
}

/** The strike `pull` asks for, once it has gone far enough: the one it's on, `now`, until it's well out of its part. */
export function pulledTo({ x, y }: Pull, now?: Strike): Strike | undefined {
  if (Math.hypot(x, y) < BRACE.pull) return undefined;
  const offDown = Math.atan2(Math.abs(x), y) * 180 / Math.PI;
  const side = x > 0 ? 'right' : 'left';
  const keeps = (strike: Strike) => (now === strike ? BRACE.keeps : now ? -BRACE.keeps : 0);
  if (offDown < BRACE.down + keeps('poke')) return 'poke';
  if (180 - offDown < BRACE.up + keeps('overhead')) return 'overhead';
  return side;
}

/** Whether he looks up far enough for an overhead (`up`: degrees over the horizon), having done so (`was`) or not. (From the
 *  owner: "default should be poke direction", "hit from high should be done by raising above horizon by more than 10 degrees") */
export const looksHigh = (up: number, was = false): boolean => up > BRACE.looks - (was ? BRACE.lower : 0);

/** From above, where the drag is read from: the clicked point, brought along behind the cursor no further off than a stick is
 *  pulled. (He faces the cursor all the while, from the owner: "direction is incorrect, relative to mouse cursor"; read from
 *  where he clicked, a long drag had to be taken all the way back before it asked for another strike.) */
export function trailed(from: Pull, x: number, y: number): void {
  const pull = { x: 0, y: 0 };
  pullBy(pull, x - from.x, y - from.y);
  from.x = x - pull.x;
  from.y = y - pull.y;
}

/** The strike a drag from above asks for: `off` is how far round from his line to the cursor the mouse went (rad,
 *  positive to his left). The blow goes the way of the drag: on through the foe, across it either way, or down on it as the
 *  mouse is drawn back towards him. */
export function draggedTo({ x, y }: Pull, off: number, now?: Strike): Strike | undefined {
  if (Math.hypot(x, y) < BRACE.pull) return undefined;
  const keeps = (strike: Strike) => (now === strike ? 0.14 : now ? -0.14 : 0), far = Math.abs(off);
  if (far < Math.PI / 4 + keeps('poke')) return 'poke';
  if (far > Math.PI * 3 / 4 - keeps('overhead')) return 'overhead';
  return off > 0 ? 'right' : 'left';
}

/** The strike his step asks for: `way` is where he moves off his line to the foe (rad, positive to his left), none when he
 *  stands. Aside, a cut going the way he steps. */
export function steppedTo(way: number | undefined): Strike | undefined {
  const off = Math.abs(way ?? 0);
  return way !== undefined && off > 0.7 && off < 2.25 ? way > 0 ? 'right' : 'left' : undefined;
}

/** How long the pose of `brace` takes to be reached (s): the overhead's goes the furthest. */
export const settling = ({ changed, strike, pace }: Brace): number =>
  changed ? BRACE.changes * pace * (strike === 'under' ? 1.35 : 1) : (strike === 'overhead' ? BRACE.high : BRACE.settle) * pace;
