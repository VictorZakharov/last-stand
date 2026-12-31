// `lab keeperday --trail left|right`: one of the keeper's hands frame by
// frame round the first time in each of his steps
// it goes into the bar or the back counter, or comes up close against his chest: where it is, how low its
// fingers hang and where it's sent. The watch says
// how far in it went and where; this says how it came there, which is what a fix is made from.

/** the frames kept before a hand goes in, and followed after it */
const BEFORE = 45, AFTER = 12;
/** how far in a top it is to be shown (m) */
const INTO = 0.02;
/** a hand over this height (m) and this near his middle, seen from above, is against his chest */
const CHEST = { from: 1.1, near: 0.26 };
/** one frame in so many is said */
const SAID_EVERY = 3;

const cm = (metres) => (metres * 100).toFixed(1).padStart(6);

/** A hand's trail, read once a frame. */
export class HandTrail {
  frames = [];
  shown = new Set();
  after = 0;

  /** @param {{ side: 'left' | 'right', tops: { x: number, y: number, hx:
   * number, hz: number, z: number }[], Vec3: any }} how */
  constructor({ side, tops, Vec3 }) {
    this.side = side;
    this.tops = tops;
    this.at = new Vec3();
  }

  read(tv) {
    const keeper = tv.keeper(), room = keeper.root.parent, i = this.side === 'left' ? 0 : 1;
    const place = (node, along = 0) => room.worldToLocal(node.localToWorld(this.at.set(0, -along, 0))).clone();
    const hand = keeper.handBones[i],
      wrist = place(i ? keeper.joints.handR : keeper.joints.handL);
    const tips = hand.f.map(finger => place(finger.j.at(-1), finger.len.at(-1)));
    const { job, step } = tv.doing(),
      goal = tv.body()[this.side],
      doing = `${job}: ${step}`;
    const depth = Math.max(...tips.flatMap(tip => this.tops.map(top => this.depthInto(tip, top))));
    this.frames.push({
      doing,
      wrist,
      low: Math.min(...tips.map(tip => tip.y)),
      depth,
      goal: goal && this.goalOf(goal, room),
      root: keeper.root,
    });
    this.frames.at(-1).stands = [keeper.root.position.x, keeper.root.position.z, keeper.root.rotation.y]
      .map(v => v.toFixed(2))
      .join(' ');
    if (this.after) {
      this.after--;
      this.say(this.frames.at(-1), this.after);
    } else if ((depth > INTO || this.atChest(wrist, keeper.root)) && !this.shown.has(doing)) {
      this.shown.add(doing);
      console.log(`-- ${doing}: his ${this.side} hand, its lowest fingertip, how far in (cm); where it's sent; him`);
      this.frames.forEach((frame, n) => this.say(frame, this.frames.length - 1 - n));
      this.after = AFTER;
    }
    if (this.frames.length > BEFORE) this.frames.shift();
  }

  atChest(wrist, { position }) {
    return wrist.y > CHEST.from && Math.hypot(wrist.x - position.x, wrist.z - position.z) < CHEST.near;
  }

  depthInto(tip, top) {
    return Math.min(top.hx - Math.abs(tip.x - top.x), top.hz - Math.abs(tip.z - top.z), top.y - tip.y);
  }

  goalOf(goal, room) {
    const at = goal.carried ? 'carried' : room.worldToLocal(this.at.copy(goal.at)).toArray().map(cm).join(' ');
    return `${at}${goal.flat ? ' flat' : ''}${goal.held ? ' holding' : ''}${goal.grip ? ' gripping' : ''}`;
  }

  say(frame, n) {
    if (n % SAID_EVERY) return;
    console.log(
      `  ${frame.wrist.toArray().map(cm).join(' ')} | ${cm(frame.low)} ${cm(frame.depth)} | ` +
      `${frame.goal ?? 'hangs'} | ${frame.stands} ${frame.doing}`
    );
  }
}
