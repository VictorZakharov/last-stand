// What Odo and the smith say over a load of swords (world/swordPickup.ts), and how they stand to say it: a handshake,
// how's life, here for the swords, yep; and that it's too heavy for one (from Kenneth's own idea of it).
import { Vec3 } from '../engine/api/index.ts';
import { forgeToWorld, HEARTH } from '../data/forge';
import { GOODBYE, MEETS, TRESTLES } from '../data/swordPickup';
import { smooth } from '../util';
import type { HandOn } from '../entities/models/folkWork';
import type { Clasp } from '../entities/models/handClasp';
import type { Work } from './errands';
import { DOOR, inShop } from './shopWay';
import type { Man, SwordPickup } from './swordPickup';

type Who = 'odo' | 'smith';
/** each line: whose, when it's said, how long it's up (s) */
export const TALK: readonly { who: Who; at: number; line: string; long: number }[] = [
  { who: 'odo', at: 0.35, line: 'Hello there! How’s life?', long: 2.25 },
  { who: 'smith', at: 2.75, line: 'Hot. Same as ever.', long: 1.9 },
  { who: 'odo', at: 4.85, line: 'I’m here for the swords.', long: 2.15 },
  { who: 'smith', at: 7.2, line: 'Yep. All six, packed.', long: 2 },
  { who: 'odo', at: 9.4, line: 'Too heavy for one! Take a side?', long: 2.35 },
  { who: 'smith', at: 11.75, line: 'Aye.', long: 1.2 },
];
/** the line he shows the crate's size on, and how long after it begins he looks back up from it (s) */
const HEAVY = 4, LOOKS_UP = 0.8;
/** the whole of it (s), and the handshake's */
const LONG = 12.65, SHAKE = { from: 0.1, to: 2.8 };

/** what a line's sayer shows with an open hand as he says it, by the line: from when, and how long he looks at it (s) */
const SHOWN: Partial<Record<number, { what: 'fire' | 'crate'; from: number; looks: number; /** the hand that shows it, his left (0) or right */ hand?: 0 | 1 }>> = {
  1: { what: 'fire', from: 0.3, looks: 0.8, hand: 0 }, 2: { what: 'crate', from: 0.5, looks: 0.9 }, 3: { what: 'crate', from: 0.1, looks: 1.1 },
};

const DOWN = new Vec3(0, -0.6, 0);
/** a shake's moments (s in it): his hand up and held out, brought in to the other's, closed on it, shaken till, and let go;
 *  then drawn apart till its end */
const CLASP = { out: 0.62, meets: 1.0, closed: 1.18, shaken: 2.12, opens: 2.32 };
/** its shakes: how far up and down the first goes (m), how much each next loses, how many a second */
const PUMP = { by: 0.034, dies: 0.75, beat: 2.7 };
/** a clasp's lie: each palm's middle back toward its man and off to his right of where they meet (m), his fingers down
 *  across the other's palm (rad); and how far off he holds his hand out before he brings it in: back, and to his right */
const LIES = { back: 0.034, off: -0.002, slant: 0.61, before: 0.1, wide: 0.045 };
/** his fingers closed round the other's hand: the smith's bigger hand goes further round */
const CLASPED: Record<Who, Clasp> = {
  odo: { fingers: [[0.23, 0.45, 0.76], [0.3, 0.99, 0.76], [0.38, 0.81, 0.76], [0.42, 0.68, 0.76]], thumb: [0.15, 0.2, 0.75, 0.07, 0.1] },
  smith: { fingers: [[0.26, 0.68, 0.76], [0.38, 1.27, 0.76], [0.46, 1.13, 0.76], [0.42, 1.08, 0.76]], thumb: [0.18, 0.2, 0.75, 0.09, 0.12] },
};
/** 0 before `from`, 1 after `to`, eased between */
const over = (t: number, from: number, to: number): number => smooth(Math.min(1, Math.max(0, (t - from) / (to - from))));

/** `man`'s right hand shaken in the other's, `t` into `secs` of it, on the one clock both go by: held out open beside where
 *  they meet, brought in palm to palm, closed, shaken from the elbow, opened, and only then drawn away. `middle` is where
 *  they meet, `way` from him to the other. */
export function shakes(man: Man, who: Who, pickup: SwordPickup, t: number, secs: number, middle: Vec3, way: Vec3, high = 1.05): void {
  const { life } = man, right = new Vec3(-way.z, 0, way.x);
  const out = over(t, 0, CLASP.out), closed = over(t, CLASP.meets - 0.04, CLASP.closed) * (1 - over(t, CLASP.shaken, CLASP.opens));
  // (in ahead first, then across onto the other's palm; away the other way about: neither hand goes through the other)
  const ahead = over(t, CLASP.out - 0.12, CLASP.meets - 0.06), on = over(t, CLASP.out + 0.12, CLASP.meets);
  const off = over(t, CLASP.opens - 0.05, CLASP.opens + 0.2), away = over(t, CLASP.opens + 0.05, secs);
  const back = LIES.back + LIES.before * (1 - ahead) + 0.16 * away, wide = LIES.off + LIES.wide * (1 - on + off);
  const beat = (t - CLASP.closed + 0.06) * PUMP.beat, shaken = beat > 0 && t < CLASP.opens ? Math.sin(beat * Math.PI * 2) * PUMP.by * Math.exp(-PUMP.dies * beat) * (1 - over(t, CLASP.shaken - 0.15, CLASP.shaken + 0.05)) : 0;
  const at = middle.clone().addScaledVector(way, -back).addScaledVector(right, wide).setY(high + shaken - 0.03 * (1 - out));
  pickup.hand(man, 1, 'shake', at, right, 0.02, 0.2, way.clone().multiplyScalar(Math.cos(LIES.slant)).setY(-Math.sin(LIES.slant)));
  life.right = { ...life.right as HandOn, clasp: { hand: CLASPED[who], share: closed } };
  // (he leans in to it from his right shoulder, which gives a little with each shake, and nods on the first)
  const leans = out * (1 - away);
  life.settle(0.11 * leans - 0.5 * shaken, 0.17 * leans, 0.012 * leans - 0.12 * shaken);
  life.nod += 0.13 * Math.sin(over(t, CLASP.meets, CLASP.meets + 0.75) * Math.PI);
}

/** `who`'s side of it, the other stood before him. */
export function* talks(man: Man, who: Who, pickup: SwordPickup): Work {
  const { life } = man, other: Who = who === 'odo' ? 'smith' : 'odo';
  const mine = MEETS[who], his = MEETS[other], face = new Vec3(his.x, 1.62, his.z), crate = new Vec3(TRESTLES.x, TRESTLES.high + 0.25, TRESTLES.z);
  const [fx, fz] = forgeToWorld(HEARTH.fire.x, HEARTH.fire.z), shown = { crate, fire: new Vec3(fx, HEARTH.fire.y, fz) };
  const middle = new Vec3((mine.x + his.x) / 2, 0, (mine.z + his.z) / 2), way = new Vec3(his.x - mine.x, 0, his.z - mine.z).normalize();
  yield* pickup.wait(life, `${other} is here`, () => { life.look = pickup.seen(man, face); life.settle(0.02, 0, 0.008); });
  const said = new Set<number>();
  yield* life.act(LONG, (_s, t) => {
    let line = -1;
    TALK.forEach((l, i) => {
      if (l.who !== who || t < l.at) return;
      if (!said.has(i)) { said.add(i); pickup.tell.say(who, l.line, l.long); }
      if (t < l.at + l.long) line = i;
    });
    const spoken = line < 0 ? 0 : t - TALK[line].at, speaks = line >= 0 ? 1 : 0;
    // (a word nodded along with; a nod to the other's too, once he's said it)
    const heard = TALK.some((l) => l.who === other && t > l.at + l.long * 0.7 && t < l.at + l.long * 0.7 + 0.7);
    life.nod = speaks * 0.045 * Math.sin(spoken * 7.5) + (heard ? 0.1 * Math.sin(((t * 1) % 0.7) / 0.7 * Math.PI) : 0);
    life.look = pickup.seen(man, face);
    life.settle(0.03 + 0.03 * speaks, 0.05 * Math.sin(t * 0.9), 0.008);
    const shook = pickup.since('odo is here', 'smith is here') - SHAKE.from;
    if (shook > 0 && shook < SHAKE.to - SHAKE.from) shakes(man, who, pickup, shook, SHAKE.to - SHAKE.from, middle, way);
    else life.right = null;
    const of = line >= 0 ? SHOWN[line] : undefined, showing = of && spoken > of.from && spoken < TALK[line].long - 0.25;
    if (showing) {
      // (an open hand to what he speaks of, and a look at it, then back to who he tells)
      const thing = shown[of.what], p = life.mine(0, 0, 0), to = pickup.seen(man, thing).clone().sub(p).setY(0).normalize();
      const i = of.hand ?? (life.mineWay(1, 0, 0).dot(to) > 0 ? 0 : 1), side = life.mineWay(i ? -1 : 1, 0, 0), ahead = life.mineWay(0, 0, 1);
      // (what's behind him is shown out to his side: no arm goes back through him)
      const across = Math.max(0.35, side.dot(to)), on = Math.max(0.55, ahead.dot(to));
      to.copy(side).multiplyScalar(across).addScaledVector(ahead, on).normalize();
      life.look = pickup.seen(man, spoken - of.from < of.looks ? thing : face);
      // (small, from the elbow: his hand open, its palm in and a little up, his thumb up)
      const hand = p.addScaledVector(to, 0.4).addScaledVector(side, 0.12).setY(1.0 + 0.012 * Math.sin(spoken * 5));
      const shows = { key: 'shows', at: hand, dir: side.clone().multiplyScalar(0.8).add(DOWN), r: 0.01, elbow: 0.12, flat: to.clone().setY(0.05), curl: 0.26, loose: true };
      shows.dir.normalize();
      life.left = i ? null : shows;
      life.right = i ? shows : null;
    } else if (line === HEAVY && spoken < TALK[HEAVY].long - 0.2) {
      // (his arms opened at the size of it, his eyes on it)
      life.look = pickup.seen(man, spoken < LOOKS_UP ? crate : face);
      const wide = 0.24 + 0.06 * smooth(Math.min(1, spoken / 0.7));
      for (const s of [1, -1]) {
        // (its length between his palms, thumbs up)
        const open = { key: 'opens', at: life.mine(s * wide, 1.05, 0.34), dir: life.mineWay(s, -0.25, 0).normalize(), r: 0.01, elbow: 0.2, flat: life.mineWay(-s * 0.1, 0.05, 1), curl: 0.24, loose: true };
        if (s > 0) life.left = open; else life.right = open;
      }
    } else {
      life.left = null;
      if (shook >= SHAKE.to - SHAKE.from) life.right = null;
    }
  });
  life.nod = 0;
  life.left = life.right = null;
  life.look = null;
}

/** Their goodbye in the shop: each line as `TALK`'s, and the handshake on it. */
export const FAREWELL: typeof TALK = [
  { who: 'odo', at: 0.3, line: 'There! Thank you, my friend.', long: 2 },
  { who: 'smith', at: 2.5, line: 'Any time. I’ll take her home.', long: 2 },
  { who: 'odo', at: 4.8, line: 'Till the next six, then!', long: 1.9 },
  { who: 'smith', at: 6.9, line: 'Bye, Odo.', long: 1.3 },
];
const PARTS = { from: 4.4, to: 7.1, long: 8.1 };

/** `who`'s side of it. */
export function* farewell(man: Man, who: Who, pickup: SwordPickup): Work {
  const { life } = man, other: Who = who === 'odo' ? 'smith' : 'odo';
  const me = GOODBYE[who], him = GOODBYE[other], mine = inShop(me.x, me.z), his = inShop(him.x, him.z);
  const face = new Vec3(his.x, DOOR.step + 1.62, his.z), middle = new Vec3((mine.x + his.x) / 2, 0, (mine.z + his.z) / 2), way = new Vec3(his.x - mine.x, 0, his.z - mine.z).normalize();
  const looks = (): void => { life.look = pickup.seen(man, face); };
  yield* pickup.wait(life, `${other} is by`, () => { looks(); life.settle(0.02, 0, 0.008); });
  const said = new Set<number>();
  yield* life.act(PARTS.long, (_s, t) => {
    let speaks = 0;
    FAREWELL.forEach((l, i) => {
      if (l.who !== who || t < l.at) return;
      if (!said.has(i)) { said.add(i); pickup.tell.say(who, l.line, l.long); }
      if (t < l.at + l.long) speaks = Math.sin((t - l.at) * 7.5);
    });
    looks();
    // (a nod as they let go)
    const bows = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - PARTS.to - (who === 'odo' ? 0.5 : 0)) / 0.8)) * Math.PI));
    life.nod = 0.045 * speaks + 0.16 * bows;
    life.settle(0.03, 0.04 * Math.sin(t * 0.9), 0.008);
    const shook = pickup.since('odo is by', 'smith is by') - PARTS.from;
    if (shook > 0 && shook < PARTS.to - PARTS.from) shakes(man, who, pickup, shook, PARTS.to - PARTS.from, middle, way, DOOR.step + 1.05);
    else life.right = null;
  });
  life.nod = 0;
  life.right = life.look = null;
}
