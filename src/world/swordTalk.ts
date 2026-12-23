// What Odo and the smith say over a load of swords (world/swordPickup.ts), and how they stand to say it: a handshake,
// how's life, here for the swords, yep; and that it's too heavy for one (from Kenneth's own idea of it).
import { Vec3 } from '../engine/api/index.ts';
import { forgeToWorld, HEARTH } from '../data/forge';
import { GOODBYE, MEETS, TRESTLES } from '../data/swordPickup';
import { smooth } from '../util';
import type { HandOn } from '../entities/models/folkWork';
import type { Work } from './errands';
import { DOOR, inShop } from './shopWay';
import type { Man, SwordPickup } from './swordPickup';

type Who = 'odo' | 'smith';
/** each line: whose, when it's said, how long it's up (s) */
export const TALK: readonly { who: Who; at: number; line: string; long: number }[] = [
  { who: 'odo', at: 0.35, line: 'Hello there! How’s life?', long: 2.1 },
  { who: 'smith', at: 2.6, line: 'Hot. Same as ever.', long: 1.9 },
  { who: 'odo', at: 4.7, line: 'I’m here for the swords.', long: 2 },
  { who: 'smith', at: 6.9, line: 'Yep. All six, packed.', long: 2 },
  { who: 'odo', at: 9.1, line: 'Too heavy for one! Take a side?', long: 2.1 },
  { who: 'smith', at: 11.2, line: 'Aye.', long: 1.2 },
];
/** the whole of it (s), and the handshake's: hands out, clasped, let go */
const LONG = 12.1, SHAKE = { from: 0.15, clasp: 0.85, to: 2.25 };

/** what a line's sayer shows with an open hand as he says it, by the line: from when, and how long he looks at it (s) */
const SHOWN: Partial<Record<number, { what: 'fire' | 'crate'; from: number; looks: number; /** the hand that shows it, his left (0) or right */ hand?: 0 | 1 }>> = {
  1: { what: 'fire', from: 0.15, looks: 0.8, hand: 0 }, 2: { what: 'crate', from: 0.5, looks: 0.9 }, 3: { what: 'crate', from: 0.1, looks: 1.1 },
};

const DOWN = new Vec3(0, -0.6, 0);
/** how a shake goes (s in it): his hand out to the other's, shaken, let go before its end; and how far it's shaken (m) */
const CLASP = { out: 0.75, opens: 0.42, pumps: 0.028 };
/** `man`'s right hand in the other's, `t` into `secs` of it: palm to palm at `middle`, thumbs up, his fingers closed
 *  round the other's hand once they've met, shaken from the elbow, opened and drawn back. `way` is from him to the other. */
export function shakes(man: Man, pickup: SwordPickup, t: number, secs: number, middle: Vec3, way: Vec3, high = 1.03): void {
  const { life } = man, k = smooth(Math.min(1, t / CLASP.out)), off = smooth(Math.min(1, Math.max(0, (t - secs + CLASP.opens) / CLASP.opens)));
  const held = smooth(Math.min(1, Math.max(0, (t - CLASP.out + 0.12) / 0.22))) * (1 - smooth(Math.min(1, off * 2.4)));
  const pump = held * CLASP.pumps * Math.sin(Math.max(0, t - CLASP.out) * 11);
  // (his right side: his left is the way turned a quarter)
  const right = new Vec3(-way.z, 0, way.x);
  const at = middle.clone().addScaledVector(way, SHAKES.back - 0.15 * (1 - k) - 0.16 * off).addScaledVector(right, SHAKES.palm + 0.03 * (1 - k) + 0.035 * off).setY(high + pump - 0.02 * (1 - k));
  pickup.hand(man, 1, 'shake', at, right.clone().add(new Vec3(0, -0.12, 0)).normalize(), 0.02, 0.22, way.clone().setY(-0.16));
  life.right = { ...life.right as HandOn, curl: 0.12 + SHAKES.curl * held };
  life.settle(0.1 * k * (1 - off), 0.13 * k * (1 - off), 0.012);
}
/** where each palm's middle is of the place they meet: back toward its man, off to his right (m), and its fingers' curl closed */
export const SHAKES = { back: -0.032, palm: -0.007, curl: 0.52 };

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
    if (t > SHAKE.from && t < SHAKE.to) shakes(man, pickup, t - SHAKE.from, SHAKE.to - SHAKE.from, middle, way);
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
    } else if (who === 'odo' && t > 9.1 && t < 11) {
      // (his arms opened at the size of it, his eyes on it)
      life.look = pickup.seen(man, t < 9.9 ? crate : face);
      const wide = 0.24 + 0.06 * smooth(Math.min(1, (t - 9.1) / 0.7));
      for (const s of [1, -1]) {
        // (its length between his palms, thumbs up)
        const open = { key: 'opens', at: life.mine(s * wide, 1.05, 0.34), dir: life.mineWay(s, -0.25, 0).normalize(), r: 0.01, elbow: 0.2, flat: life.mineWay(-s * 0.1, 0.05, 1), curl: 0.24, loose: true };
        if (s > 0) life.left = open; else life.right = open;
      }
    } else {
      life.left = null;
      if (t >= SHAKE.to) life.right = null;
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
const PARTS = { from: 4.5, to: 6.9, long: 8.0 };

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
    if (t > PARTS.from && t < PARTS.to) shakes(man, pickup, t - PARTS.from, PARTS.to - PARTS.from, middle, way, DOOR.step + 1.03);
    else life.right = null;
  });
  life.nod = 0;
  life.right = life.look = null;
}
