// The Sword's three linked cuts as frames of the stick figure, from the keys the game plays.
import { BLADE, bend, SWORD } from './skeleton.mjs';
import { swordArm } from './wrist.mjs';

/** a cut's time (s, src/combat/cleaveMotion.ts): each one's wind-up to the blow, then the blow to settled */
const CUTS = [[0.231, 0.189], [0.183, 0.162], [0.36, 0.203]];
/** the first cut begins from the low carry, ahead of its own wind-up */
const FROM_CARRY = -0.75;
/** how long a step takes (s), how high the foot goes (m), and how far it slides or pivots on its ball without a step
 * (m) */
const STEP = { time: 0.15, high: 0.08, slides: 0.16 };
/** a foot this far up is off the floor (m): both at once is a hop, with nothing to push a cut from */
const OFF_FLOOR = 0.01;
/** an ankle's height standing (m) */
const ANKLE = 0.09;

/** When each cut starts (s), and the whole chain's length. */
function starts() {
  const at = [-FROM_CARRY * CUTS[0][0]];
  for (const [wind, out] of CUTS) at.push(at.at(-1) + wind + out);
  return at;
}

/** The cut played at `time`, and its beat (0 its start, 1 the blow, 2 settled). */
function beatAt(time) {
  const at = starts();
  let link = 0;
  while (link < 2 && time >= at[link + 1]) link++;
  const [wind, out] = CUTS[link];
  const into = time - at[link];
  return { link, beat: into <= wind ? into / wind : Math.min(2, 1 + (into - wind) / out) };
}

/** The feet from frame to frame: each planted until the keys put it elsewhere, then stepped there. */
class Feet {
  constructor() { this.feet = [null, null]; }

  /** Each foot's place now: `[left, up, ahead, turn]`. */
  step(wanted, dt) {
    return this.feet.map((foot, i) => {
      const goal = [wanted[i * 3], wanted[i * 3 + 1], wanted[i * 3 + 2]];
      if (!foot) this.feet[i] = foot = { from: goal, to: goal, t: 1 };
      if (goal.some((v, k) => Math.abs(v - foot.to[k]) > 1e-6)) this.feet[i] = foot = { from: foot.to, to: goal, t: 0 };
      foot.t = Math.min(1, foot.t + dt / STEP.time);
      const share = foot.t * foot.t * (3 - 2 * foot.t);
      const [x, z, turn] = foot.from.map((v, k) => v + (foot.to[k] - v) * share);
      const stepped = Math.hypot(foot.to[0] - foot.from[0], foot.to[1] - foot.from[1]) > STEP.slides;
      return [x, stepped ? Math.sin(Math.PI * foot.t) * STEP.high : 0, z, turn];
    });
  }
}

/** The chain's frames at `rate` a second: each the figure's points, its cut and beat, and what it couldn't reach. */
export async function chainFrames(load, figure, rate, great = false) {
  const { chainBody, chainFeet, chainHeld } = await load('/src/entities/models/swordChain.ts');
  const { greatCut } = await load('/src/combat/chainLinks.ts');
  return posedFrames(load, figure, rate, starts().at(-1), (time) => {
    const { link: kind, beat } = beatAt(time);
    const link = great ? greatCut(kind) : kind;
    return { link, beat, feet: chainFeet(link, beat), held: chainHeld(link, beat),
      body: (joints) => chainBody(joints, link, beat, 1) };
  });
}

/** A strike held ready first: raised, held a moment, let go and played out (`raise`, `hold`, then its cut's own
 * times). */
const READIED = { raise: 0.36, hold: 0.34 };
/** the poke's time, from its start to the blow, then to settled (s) */
const POKE_CUT = [0.34, 0.3];
/** the opening backhand's, and the blow up from underneath's */
const SWEEP_CUT = [0.3, 0.24], UNDER_CUT = [0.32, 0.3];

/** The frames of `strike` (src/entities/models/swordReadyPose.ts) raised from the low carry, held and let go. */
export async function readiedFrames(load, figure, rate, strike) {
  const { chainBody } = await load('/src/entities/models/swordChain.ts');
  const { READY, raisedBody, raisedHeld, readyFeet, struckFeet, struckHeld } =
    await load('/src/entities/models/swordReadyPose.ts');
  const { link, beat: held } = READY[strike];
  const [wind, out] = CUTS[link] ?? ({ left: SWEEP_CUT, under: UNDER_CUT }[strike] ?? POKE_CUT);
  const go = READIED.raise + READIED.hold;
  return posedFrames(load, figure, rate, go + wind * (1 - held) + out, (time) => {
    if (time < go) {
      const raised = Math.min(1, time / READIED.raise);
      return { link, beat: raised - 1, feet: readyFeet(strike, raised), held: raisedHeld(strike, raised),
        body: (joints) => raisedBody(joints, strike, raised, 1) };
    }
    const into = held * wind + time - go;
    const beat = into <= wind ? into / wind : Math.min(2, 1 + (into - wind) / out);
    return { link, beat, feet: struckFeet(strike, beat), held: struckHeld(strike, beat),
      body: (joints) => chainBody(joints, link, beat, 1) };
  });
}

/** `length` seconds of the figure posed by `poseAt(time)`: its body, sword and feet. */
async function posedFrames(load, figure, rate, length, poseAt) {
  const { joints, Vec3 } = figure;
  const { thighL, shinL } = joints.P;
  const hold = await swordArm(load, joints, BLADE);
  const feet = new Feet();
  const frames = [];
  const count = Math.round(length * rate);
  for (let i = 0; i <= count; i++) {
    const { link, beat, held, feet: wanted, body } = poseAt(i / rate);
    figure.reset();
    body(joints);
    const frame = figure.read();
    const wrist = hold(held, frame.chest);
    Object.assign(frame, { elbowR: wrist.elbow, handR: wrist.hand, wrist });
    frame.tip = wrist.hand.clone().addScaledVector(held.blade, SWORD);
    frame.short = { arm: wrist.hand.distanceTo(held.at.clone().add(frame.chest)) };
    feet.step(wanted, 1 / rate).forEach(([x, up, z, turn], k) => {
      const side = k ? 'R' : 'L';
      const ahead = new Vec3(Math.sin(turn), 0, Math.cos(turn));
      const leg = bend(frame['thigh' + side], new Vec3(x, ANKLE + up, z), thighL, shinL, ahead);
      frame['knee' + side] = leg.middle;
      frame['ankle' + side] = leg.end;
      // (a leg that can't reach its spot flat comes up onto the ball of its foot)
      frame['toe' + side] = new Vec3(x, up + 0.02, z).addScaledVector(ahead, 0.17);
      frame.short['leg' + side] = leg.short;
      frame['up' + side] = up;
    });
    frame.hops = frame.upL > OFF_FLOOR && frame.upR > OFF_FLOOR;
    frames.push({ ...frame, link, beat, time: i / rate });
  }
  return frames;
}
