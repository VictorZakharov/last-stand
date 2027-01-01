// Lunaveil, queen of the Thornwood's moths, sculpted whole (sculpts/bosses/lunaveil/). Here are her materials and how
// she moves. Her wings carry her: each downstroke lifts her and she sinks as they come up, each wing's tip and its
// streamer trailing the beat, and she leans into her turns. Every attack is a pose the wings are eased into and out of,
// so one broken off half way never snaps, and Moonfall's whole flight is her body's height over her root.
import { DoubleSide } from '../../engine/api/index.ts';
import type { AnimState, Model } from '../../types';
import { createKit } from '../../core/materials';
import { moonWing, pbrMaterialMaps } from '../../core/textures';
import { COCOON, EYES, RING } from '../../data/foes/lunaveil';
import { COCOON_AT, COCOON_TIME, stirring, wound } from '../lunaCocoon';
import { eyesTime, staresOf } from '../lunaEyes';
import { RING_AT, RING_TIME } from '../lunaRing';
import { fallPose, FALL_TIME } from '../lunaSky';
import { sculptSteps } from './form/lay';
import { Sculpt } from './shapes';
import { built } from './steps';
import { HOVER, mothRig, NO_SIZE } from './sculpts/bosses/lunaveil/rig';

/** her wingbeat (rad/s: a little over one a second) and how much faster she beats as she climbs */
const BEAT = { idle: 7, climb: 17 };
/** how fast a pose is eased into (1/s), her lean into a turn (rad for a rad/s, and its most) */
const EASE = 15, BANK = { per: 0.16, most: 0.42 };
/** how far round she turns as she winds herself in (rad) */
const TURNS = 4 * Math.PI;
/** how fast she may come down where a flight is broken off (m/s) */
const SETTLE = 26;

function ease(x: number): number {
  const s = Math.max(0, Math.min(1, x));
  return s * s * (3 - 2 * s);
}

/** What the wings and the body are asked for, each eased from frame to frame. */
const rest = () => ({
  /** the wings: raised (rad), swept back, how much of the beat they keep, how far their tips curl up */
  up: 0.16, sweep: 0.14, beat: 1, curl: 0,
  /** the body: pitched forward, off its hover (m); the abdomen curled under, the head bowed */
  lean: 0.3, high: 0, tail: 0, bow: 0,
  /** rolled onto her side as she flies round (rad), drawn back from where she stands (m), her wings and body shaken (0 to 1) */
  roll: 0, back: 0, shake: 0,
  /** the ribs before her heart open, her legs gathered in, reaching */
  open: 0, tuck: 0, reach: 0,
  /** her light over her resting light, the eyes on her wings open, wound into her cocoon (0 to 1) */
  light: 0, eyes: 0, husk: 0,
});
type Pose = ReturnType<typeof rest>;

/** flat on the floor, her wings spread over it and her heart bare */
const FELLED: Partial<Pose> = {
  up: -0.2, sweep: 0.42, beat: 0.07, curl: 0.24, lean: 0.95, high: -1.02, tail: -0.75, bow: 0.25, open: 1, light: -0.1,
};

/** `pose` taken `share` of the way to `to`. */
function towards(pose: Pose, share: number, to: Partial<Pose>): void {
  if (share <= 0) return;
  for (const key of Object.keys(to) as (keyof Pose)[]) pose[key] += (to[key]! - pose[key]) * share;
}

/** The pose action `name` asks for, `t` of the way through it. */
function acting(pose: Pose, name: string, t: number, phase: number): void {
  /** `share` of a pose from `on` s, eased in over `rise` s and out over `fall` s from `off` s */
  const held = (time: number, on: number, rise: number, off: number, fall: number): number =>
    ease((time - on) / rise) * (1 - ease((time - off) / fall));
  if (name === 'eyes') {
    const time = t * eyesTime(phase);
    for (let i = 0; i < staresOf(phase); i++) {
      const since = time - i * EYES.every, flash = EYES.warn;
      // reared upright, all four wings spread flat at him and held dead still as the eyes on them open...
      towards(pose, held(since, 0, 0.5, flash + 0.16, 0.35),
        { up: 0.3, sweep: 0.06, beat: 0, curl: 0.1, lean: -1.05, high: 0.6, back: 0.5, reach: 0.4, tail: 0.5, light: 0.7 });
      towards(pose, held(since, 0.4, flash - 0.55, flash + 0.2, 0.3), { eyes: 1 });
      // ...then thrown wider still as they flash
      towards(pose, held(since, flash - 0.08, 0.1, flash + 0.14, 0.3), { up: 0.44, sweep: -0.2, high: 0.8, back: 0.1, light: 3 });
    }
  } else if (name === 'ring') {
    const time = t * RING_TIME;
    // off sideways on quick wings, round with her whole body laid into the turn, then upright, beating the dust in
    towards(pose, held(time, 0, 0.25, RING.come, 0.2), { up: 0.35, sweep: 0.3, beat: 0.8, lean: 0.6, high: 0.35, tuck: 0.7, light: 0.3 });
    towards(pose, held(time, RING.come, 0.2, RING_AT.whole - 0.05, 0.25),
      { up: 0.25, sweep: 0.35, beat: 0.45, curl: 0.15, lean: 1.0, high: 0.25, tuck: 1, tail: -0.4, roll: -0.35, light: 0.7 });
    towards(pose, held(time, RING_AT.whole, 0.25, RING_AT.shut, 0.3),
      { up: 0.25, sweep: -0.35, beat: 1.35, lean: -0.15, high: 0.15, reach: 0.4, tail: 0.3, light: 0.4 });
  } else if (name === 'cocoon') {
    const time = t * COCOON_TIME, husk = wound(time);
    towards(pose, husk, { up: -0.7, sweep: 1.1, beat: 0, curl: 0.4, lean: 0.12, high: -0.48, tail: 0.5, bow: 0.5, tuck: 1, husk: 1 });
    pose.shake = 0.12 * husk + 1.1 * stirring(time);
    towards(pose, held(time, COCOON_AT.bursts, 0.08, COCOON_AT.bursts + 0.3, COCOON.spread - 0.3),
      { up: 0.7, sweep: -0.3, beat: 0, lean: -0.7, high: 0.9, reach: 1, tail: 0.5, light: 2 });
  } else if (name === 'torn') {
    towards(pose, held(t * COCOON.torn, 0, 0.3, COCOON.torn - 0.6, 0.6), FELLED);
  } else if (name === 'moonfall') {
    const { crouch, climb, dive, stuck } = fallPose(t * FALL_TIME);
    towards(pose, crouch, { up: 0.95, sweep: 0.3, beat: 0, curl: 0.2, lean: 0.55, high: -0.62, tuck: 1, tail: 0.6, light: 0.5 });
    towards(pose, climb, { up: 0.12, sweep: 0.1, beat: 1.35, lean: -0.1, tuck: 0.7, tail: -0.35, light: 0.9 });
    towards(pose, dive, { up: 0.5, sweep: 1.3, beat: 0, curl: 0.3, lean: 1.5, tuck: 1, tail: -0.35, bow: -0.3, light: 1.4 });
    towards(pose, stuck, FELLED);
  }
}

export function buildLunaveil(): Model {
  const rig = mothRig();
  const { root, body, head, tail, tailEnd, heart, cocoon, sides } = rig;
  const kit = createKit(0x9ffcf0);
  const shell = kit.std({ vertexColors: true, roughness: 0.42, metalness: 0.25 });
  const down = kit.rim({ vertexColors: true, roughness: 1 }, 0xb9a8f0, 0.22);
  const { map, normalMap, normalScale } = pbrMaterialMaps(moonWing(), 1, 0.8);
  const silk = kit.std({
    map, normalMap, normalScale, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.16, roughness: 0.55, side: DoubleSide,
  });
  const gem = kit.std({ vertexColors: true, roughness: 0.16, metalness: 0.1, emissive: 0x18b6a4, emissiveIntensity: 0.1 });
  const ember = kit.std({ color: 0xffbc54, metalness: 0.26, roughness: 0.2, emissive: 0xff8539 });
  const sculpt = new Sculpt('lunaveil').glow(ember);
  built(sculptSteps(sculpt, 'lunaveil', rig, { shell, down, silk, gem, ember }));

  const pose = rest();
  let stroke = 0, bank = 0, turned = 0, facing: number | null = null, sky = 0, glow = 0;
  let doing = '', begun = 0, cast = 0;

  function animate({ t, dt, boss, action, dead, hit, move }: AnimState): void {
    const fall = ease(dead), phase = boss?.phase ? 1 : 0;
    const want = rest();
    want.lean += 0.22 * move;
    want.sweep += 0.12 * move;
    // (an attack keeps the count it was begun with, though she wakes to her second phase in the middle of it)
    if (action && (action.name !== doing || action.t < begun)) cast = phase;
    doing = action?.name ?? '';
    begun = action?.t ?? 0;
    if (action) acting(want, action.name, action.t, cast);
    if (action?.name !== 'moonfall' && action?.name !== 'torn' && action?.name !== 'cocoon') {
      towards(want, ease((boss?.weak ?? 0) / 0.25), { up: -0.38, sweep: 0.62, beat: 0.1, lean: 0.2, high: -0.45, tail: 0.6, bow: 0.4, open: 1 });
    }
    towards(want, fall, { up: -0.35, sweep: 0.55, beat: 0, curl: 0.5, lean: 1.25, tail: 0.7, bow: 0.5, tuck: 1, light: -0.2 });
    const quick = 1 - Math.exp(-EASE * dt);
    for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] += (want[key] - pose[key]) * quick;
    // (torn or burst, it's off her at once; and she turns inside the silk as it's wound on)
    if (!want.husk) pose.husk = 0;
    const winding = action?.name === 'cocoon' ? TURNS * ease(action.t * COCOON_TIME / COCOON.wrap) : 0;

    // her height in Moonfall is the clock's own; broken off up there, she glides down
    const flight = action?.name === 'moonfall' ? fallPose(action.t * FALL_TIME) : null;
    sky = flight ? flight.high : Math.max(0, sky - SETTLE * dt);

    // she leans into a turn, as what she hangs from turns
    const now = root.parent?.rotation.y ?? 0;
    const swung = facing === null || dt <= 0 ? 0 : Math.atan2(Math.sin(now - facing), Math.cos(now - facing)) / dt;
    facing = now;
    turned += (Math.max(-4, Math.min(4, swung)) - turned) * (1 - Math.exp(-6 * dt));
    bank += (Math.max(-BANK.most, Math.min(BANK.most, -turned * BANK.per)) - bank) * (1 - Math.exp(-7 * dt));

    stroke += dt * (flight && flight.climb > 0 ? BEAT.climb : BEAT.idle) * (1 - 0.8 * fall);
    // (the downstroke quicker than the way back up)
    const beat = stroke + 0.35 * Math.sin(stroke), shiver = pose.shake * Math.sin(t * 46);
    const full = pose.beat, sway = Math.sin(t * 1.7);
    // the wings press down hardest half way through their stroke: she's lowest there and rises out of it
    const heave = -0.15 * Math.sin(beat - 0.2) * full;
    body.position.y = (HOVER + heave + pose.high) * (1 - 0.8 * fall) + sky;
    body.position.z = -0.05 * Math.cos(beat) * full - pose.back;
    body.rotation.set(pose.lean + 0.05 * Math.cos(beat - 0.6) * full - 0.24 * hit, 0.05 * sway * full + winding,
      bank + pose.roll + 0.04 * sway * full + 0.3 * fall + 0.05 * shiver);
    head.rotation.set(0.72 * -pose.lean + 0.14 + pose.bow - 0.05 * Math.cos(beat - 0.9) * full, -0.1 * sway, 0.06 * sway - 0.5 * bank);
    tail.rotation.set(0.1 * Math.cos(beat - 1) * full + 0.5 * pose.tail, 0.1 * sway, -0.35 * bank);
    tailEnd.rotation.set(0.14 * Math.cos(beat - 1.7) * full + 0.7 * pose.tail - 0.1, 0.12 * Math.sin(t * 1.7 - 0.7), -0.3 * bank);

    heart.scale.setScalar(0.6 + 0.04 * Math.sin(t * 5) + pose.open * 0.75);
    heart.rotation.y = t * 1.5;
    ember.emissiveIntensity = 0.6 + pose.open * 2 + Math.max(0, pose.light) * 0.5 + pose.eyes * 1.4;
    const swell = Math.max(NO_SIZE, pose.husk);
    cocoon.scale.set(swell, swell * (0.4 + 0.6 * swell), swell);
    cocoon.position.y = body.position.y;
    cocoon.rotation.set(0.05 * shiver, -winding, 0.07 * shiver + 0.02 * sway);
    glow += (phase - glow) * (1 - Math.exp(-1.6 * dt));
    // (awake in her second phase, her wings carry their own moonlight, breathing slowly)
    silk.emissiveIntensity = Math.max(0.02, 0.16 + glow * (0.42 + 0.06 * Math.sin(t * 2.2)) + 0.3 * pose.light) * (1 - 0.85 * fall);
    gem.emissiveIntensity = (0.09 + 0.4 * glow + 0.25 * Math.max(0, pose.light)) * (1 - fall);

    const folded = 1 - 0.84 * pose.husk, lid = Math.max(NO_SIZE, ease(pose.eyes));
    for (const { foreEye, hindEye, upper, upperTip, lower, lowerTip, trail, trailEnd, plate, feeler, claws, legs, s } of sides) {
      const fore = 0.62 * full, hind = 0.46 * full;
      const press = Math.sin(beat - 0.35);
      upper.rotation.set(0.16 * press * full, s * (pose.sweep + 0.1 * Math.sin(beat) * full),
        s * (pose.up + fore * Math.cos(beat) + 0.13 * shiver) - 0.3 * bank);
      upper.scale.setScalar(folded);
      lower.scale.setScalar(folded);
      feeler.scale.setScalar(folded);
      // (opened as an eye is, from a slit)
      foreEye.scale.set(pose.eyes > 0.01 ? 1 : NO_SIZE, lid, pose.eyes > 0.01 ? 1 : NO_SIZE);
      hindEye.scale.copy(foreEye.scale);
      upperTip.rotation.set(0, 0, s * (pose.curl + 0.4 * press * full - 0.16 * shiver));
      lower.rotation.set(0.12 * Math.sin(beat - 0.8) * full, s * (0.8 * pose.sweep + 0.08 * Math.sin(beat - 0.4) * full),
        s * (0.75 * pose.up + hind * Math.cos(beat - 0.45) + 0.1 * shiver) - 0.3 * bank);
      lowerTip.rotation.set(0, 0, s * (0.7 * pose.curl + 0.3 * Math.sin(beat - 0.9) * full));
      // (a ribbon in her wake: each part of it a little later than the one before)
      const wake = 0.35 + 0.65 * full;
      trail.rotation.set(0.24 * Math.sin(beat - 1.5) * wake + 0.14 * move, s * 0.12 * Math.sin(t * 1.9 + s), s * 0.1 * Math.cos(beat - 1.6) * wake);
      trailEnd.rotation.set(0.34 * Math.sin(beat - 2.4) * wake + 0.1 * move, s * 0.2 * Math.sin(t * 1.9 - 0.9 + s), s * 0.14 * Math.cos(beat - 2.5) * wake);
      plate.rotation.set(0, s * 1.15 * pose.open, s * 0.25 * pose.open);
      feeler.rotation.set(0.07 * Math.cos(beat - 0.8) * full + 0.35 * pose.lean - 0.1 + 0.3 * pose.bow, 0,
        s * (0.05 * sway - 0.2 * pose.open));
      claws.rotation.set(-0.75 * pose.reach + 0.35 * pose.tuck + 0.06 * Math.sin(beat - 1) * full, s * -0.2 * pose.tuck, s * 0.25 * pose.reach);
      legs.rotation.set(0.5 * pose.tuck - 0.3 * pose.reach + 0.12 * Math.sin(beat - 1.3) * full + 0.2 * move, 0, s * (0.18 * pose.reach - 0.12 * pose.tuck));
    }
  }
  return { root, kit, height: 3.68, head, animate, dispose() { kit.dispose(); } };
}
