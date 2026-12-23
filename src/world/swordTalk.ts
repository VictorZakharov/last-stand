// What Odo and the smith say over a load of swords (world/swordPickup.ts), and how they stand to say it: a handshake,
// how's life, here for the swords, yep; and that it's too heavy for one (from Kenneth's own idea of it).
import { Vec3 } from '../engine/api/index.ts';
import { MEETS, TRESTLES } from '../data/swordPickup';
import { smooth } from '../util';
import type { Work } from './errands';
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

/** `who`'s side of it, the other stood before him. */
export function* talks(man: Man, who: Who, pickup: SwordPickup): Work {
  const { life } = man, other: Who = who === 'odo' ? 'smith' : 'odo';
  const mine = MEETS[who], his = MEETS[other], face = new Vec3(his.x, 1.62, his.z), crate = new Vec3(TRESTLES.x, TRESTLES.high + 0.25, TRESTLES.z);
  const middle = new Vec3((mine.x + his.x) / 2, 0, (mine.z + his.z) / 2), way = new Vec3(his.x - mine.x, 0, his.z - mine.z).normalize(), aside = new Vec3(way.z, 0, -way.x);
  yield* pickup.wait(life, `${other} is here`, () => { life.look = pickup.seen(man, face); life.settle(0.02, 0, 0.008); });
  const said = new Set<number>(), at = new Vec3(), dir = new Vec3(), flat = new Vec3();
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
    if (t > SHAKE.from && t < SHAKE.to) {
      // their right hands clasped between them, shaken twice
      const k = smooth(Math.min(1, (t - SHAKE.from) / (SHAKE.clasp - SHAKE.from))), off = Math.min(1, Math.max(0, (t - SHAKE.to + 0.3) / 0.3));
      const pumps = t > SHAKE.clasp ? 0.035 * Math.sin((t - SHAKE.clasp) * 11.5) * (1 - off) : 0;
      at.copy(middle).addScaledVector(way, -0.018 - 0.16 * (1 - k) - 0.1 * off).addScaledVector(aside, -0.012).setY(1.04 + pumps);
      pickup.hand(man, 1, 'shake', at, dir.set(way.x * -0.25, 1, way.z * -0.25).normalize(), 0.021, 0.3);
      life.settle(0.1 * k * (1 - off), 0.12 * k, 0.012);
    } else life.right = null;
    const points = TALK.findIndex((l) => l.who === 'smith' && l.line.startsWith('Yep'));
    if (who === 'smith' && line === points) {
      // (the crate shown, an open hand to it)
      life.look = pickup.seen(man, crate);
      const p = life.mine(0, 0, 0), to = life.look.clone().sub(p).setY(0).normalize(), hand = p.addScaledVector(to, 0.52).setY(1.12);
      life.right = null;
      const i = life.mineWay(1, 0, 0).dot(to) > 0 ? 0 : 1, shows = { key: 'shows', at: hand, dir: new Vec3(0, -1, 0).addScaledVector(to, -0.2).normalize(), r: 0.01, elbow: 0.3, flat: to.clone().setY(0.1) };
      if (i) life.right = shows; else life.left = shows;
    } else if (who === 'odo' && t > 9.1 && t < 11) {
      // (his arms opened at the size of it, his eyes on it)
      life.look = pickup.seen(man, t < 9.9 ? crate : face);
      const wide = 0.3 + 0.1 * smooth(Math.min(1, (t - 9.1) / 0.6));
      for (const s of [1, -1]) {
        const open = { key: 'opens', at: life.mine(s * wide, 1.08, 0.3), dir: life.mineWay(s * 0.5, -0.85, 0), r: 0.01, elbow: 0.25, flat: flat.copy(life.mineWay(s * 0.35, 0.15, 1)).clone() };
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
