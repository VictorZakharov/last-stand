// The cart's tailboard let down and put up by one of the men (from Kenneth: "the way they open and close the door for the
// trailer thing, needs improvemnt"): its two hooks lifted off first, a hand on the board meanwhile; then taken by its
// edge in both hands and lowered, he backing out of its way and bending with it till it hangs level on its chains; and
// up again the same way, pressed home, its hooks dropped over.
import { Vec3 } from '../engine/api/index.ts';
import { smooth } from '../util';
import { CART } from './donkeyCart';
import type { Work } from './errands';
import type { Man, SwordPickup } from './swordPickup';

/** the tailboard dropped (rad), and how far a hook's lifted off (rad) */
export const DROPPED = -Math.PI / 2, HOOK_OFF = 2.1;
/** how far behind the tail he stands to it shut and dropped (m), where on its edge his hands go, how long it takes (s) */
const STANDS = { shut: 0.56, dropped: 0.92 }, HANDS = 0.27, TAKES = { down: 1.45, up: 1.5, hook: 0.38 };

/** Let `down` or put up by `man`, from behind it. */
export function* tailboard(man: Man, pickup: SwordPickup, down: boolean): Work {
  const { life } = man, { gate, hooks } = pickup.team.cart, edge = new Vec3(), way = new Vec3();
  const stand = (gap: number): void => { Object.assign(life.at, pickup.mark(man, pickup.byTail(0, gap))); };
  const onEdge = (i: 0 | 1): void => {
    // (the board's top edge, its far face to his palm, his thumbs on the near one)
    gate.localToWorld(edge.set(i ? -HANDS : HANDS, CART.high - 0.012, -0.004));
    way.set(1, 0, 0).transformDirection(gate.matrixWorld);
    pickup.hand(man, i, 'edge', edge, way, 0.016, 0.3);
  };
  const onHook = (i: 0 | 1): void => {
    hooks[i].localToWorld(edge.set(0, 0.004, -0.05));
    way.set(1, 0, 0).transformDirection(gate.matrixWorld);
    pickup.hand(man, i, 'hook', edge, way, 0.008, 0.4);
  };
  /** one hook lifted off or dropped over, his other hand on the board */
  function* hook(i: 0 | 1): Work {
    const other = i ? 0 : 1, lean = 0.24, aside = i ? -0.16 : 0.16;
    yield* life.act(0.34, () => { onHook(i); onEdge(other); life.look = pickup.seen(man, hooks[i].localToWorld(new Vec3())); life.settle(lean, aside, 0.04); });
    const from = pickup.hooks[i], to = down ? 1 : 0;
    yield* life.act(TAKES.hook, (s) => { pickup.hooks[i] = from + (to - from) * smooth(s); onHook(i); onEdge(other); life.settle(lean, aside, 0.04); });
    pickup.tell.clink(edge);
  }
  /** the board turned to `to`, his feet and his back going with it */
  function* turns(to: number, secs: number): Work {
    const from = pickup.gate;
    yield* life.act(secs, (s) => {
      // (its weight: slow off the top and slowest as it comes level; lifted with a heave, eased home)
      const k = down ? smooth(s) * 0.6 + smooth(smooth(s)) * 0.4 : smooth(s ** 0.85);
      pickup.gate = from + (to - from) * k;
      const open = pickup.gate / DROPPED;
      stand(STANDS.shut + (STANDS.dropped - STANDS.shut) * smooth(Math.min(1, open * 1.15)));
      onEdge(0);
      onEdge(1);
      life.look = pickup.seen(man, gate.localToWorld(new Vec3(0, CART.high * 0.8, 0)));
      life.settle(0.16 + 0.5 * open * open, 0, 0.03 + 0.17 * open);
    });
    pickup.gate = to;
  }
  if (down) {
    yield* life.walk(pickup.mark(man, pickup.byTail(0, STANDS.shut)));
    yield* hook(1);
    yield* hook(0);
    yield* life.act(0.3, () => { onEdge(0); onEdge(1); life.settle(0.16, 0, 0.03); });
    yield* turns(DROPPED, TAKES.down);
    pickup.tell.knock(edge, 0.3);
    yield* life.act(0.18, () => { onEdge(0); onEdge(1); life.settle(0.66, 0, 0.2); });
  } else {
    yield* life.walk(pickup.mark(man, pickup.byTail(0, STANDS.dropped)));
    yield* life.act(0.65, () => { onEdge(0); onEdge(1); life.look = pickup.seen(man, gate.localToWorld(new Vec3(0, CART.high * 0.8, 0))); life.settle(0.66, 0, 0.2); });
    yield* turns(0, TAKES.up);
    pickup.tell.knock(edge, 0.7);
    yield* hook(0);
    yield* hook(1);
  }
  life.left = life.right = null;
  life.look = null;
  yield* life.act(0.25, () => life.settle(0.05));
}
