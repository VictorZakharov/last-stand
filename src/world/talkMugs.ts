// The three brews Bertram offers, a full mug of each on the bar while he's talked to: slid out from his side as the
// camera comes in, put away as the talk ends. For show alone: they're none of the house's ten (game/mugs.ts), and what
// he pours is one of those.
import { createKit } from '../core/materials';
import { BREW_IDS } from '../data/tavern';
import { TALK_MUGS } from '../data/talkShots';
import type { Node } from '../engine/api/index.ts';
import { buildMug, MUG, setMugBrew, setMugFill } from '../entities/models/flask';
import { disposeGeometries } from '../entities/models/rig';

/** how far each slides (m), for how long and how long after the one before it, and when the first sets off (s), and how
 *  many times faster they go back */
const SLIDE = { from: 0.32, time: 0.45, after: 0.09, starts: 0.3, back: 2 };

/** The mugs out: a frame of them, and put away again, back the way they came (`done` once they're gone). */
export interface TalkMugs { step(dt: number): void; away(): void; clear(): void; done: boolean }

export function talkMugs(room: Node, still: boolean): TalkMugs {
  const kit = createKit(0xffc27a);
  const mugs = BREW_IDS.map((brew, i) => {
    const mug = buildMug(kit), [x, y, z] = TALK_MUGS[i];
    setMugBrew(mug, brew);
    setMugFill(mug, 1);
    mug.position.set(x, y + MUG.foot, z);
    mug.visible = still;
    room.add(mug);
    return mug;
  });
  const last = SLIDE.time + SLIDE.after * mugs.length;
  let t = still ? last : -SLIDE.starts, way = 1;
  return {
    done: false,
    step(dt) {
      if (this.done || (way > 0 && t >= last)) return;
      t = Math.min(last, t + dt * way);
      mugs.forEach((mug, i) => {
        const k = Math.max(0, Math.min(1, (t - i * SLIDE.after) / SLIDE.time));
        mug.visible = k > 0;
        mug.position.x = TALK_MUGS[i][0] + SLIDE.from * (1 - k) ** 3;
      });
      if (way < 0 && t <= 0) this.clear();
    },
    away() { if (still) this.clear(); else way = -SLIDE.back; },
    clear() {
      if (this.done) return;
      this.done = true;
      for (const mug of mugs) {
        room.remove(mug);
        disposeGeometries(mug);
      }
      kit.dispose();
    },
  };
}
