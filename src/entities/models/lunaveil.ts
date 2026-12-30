// Lunaveil, queen of the Thornwood's moths, sculpted whole (sculpts/bosses/lunaveil/). Here are her materials and how
// she moves. Her wings carry her: each downstroke lifts her and she sinks as they come up, each wing's tip and its
// streamer trailing the beat, and she leans into her turns. Every attack is a pose the wings are eased into and out of,
// so one broken off half way never snaps, and Moonfall's whole flight is her body's height over her root.
import { DoubleSide } from '../../engine/api/index.ts';
import type { AnimState, Model } from '../../types';
import { createKit } from '../../core/materials';
import { moonWing, pbrMaterialMaps } from '../../core/textures';
import { DUST, GUST, SWOOP } from '../../data/foes/lunaveil';
import { DUST_TIME } from '../lunaPowder';
import { fallPose, FALL_TIME } from '../lunaSky';
import { gustsOf, gustTime, RUN, swoopsOf, swoopTime } from '../lunaWind';
import { sculptSteps } from './form/lay';
import { Sculpt } from './shapes';
import { built } from './steps';
import { HOVER, mothRig } from './sculpts/bosses/lunaveil/rig';

/** her wingbeat (rad/s: a little over one a second) and how much faster she beats as she climbs */
const BEAT = { idle: 7, climb: 17 };
/** how fast a pose is eased into (1/s), her lean into a turn (rad for a rad/s, and its most) */
const EASE = 15, BANK = { per: 0.16, most: 0.42 };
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
  /** drawn back from where she stands (m), her wings and body shaken (0 to 1) */
  back: 0, shake: 0,
  /** the ribs before her heart open, her legs gathered in, reaching */
  open: 0, tuck: 0, reach: 0,
  /** her light over her resting light */
  light: 0,
});
type Pose = ReturnType<typeof rest>;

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
  if (name === 'gust') {
    const time = t * gustTime(phase);
    for (let i = 0; i < gustsOf(phase); i++) {
      const since = time - i * GUST.every, blow = GUST.warn;
      // reared upright, both wings spread wide at him with their eyes showing, then swept forward as one
      towards(pose, held(since, 0, 0.5, blow - 0.1, 0.12),
        { up: 0.34, sweep: 0.12, beat: 0, curl: 0.16, lean: -1.12, high: 0.6, back: 0.6, reach: 0.5, tail: 0.5, light: 0.5 });
      towards(pose, held(since, blow - 0.1, 0.12, blow + 0.1, 0.32),
        { up: -0.18, sweep: -1.1, beat: 0, curl: -0.5, lean: 0.75, high: 0.05, back: -0.5, tail: -0.5, light: 0.6 });
    }
  } else if (name === 'swoop') {
    const time = t * swoopTime(phase);
    for (let i = 0; i < swoopsOf(phase); i++) {
      const since = time - i * RUN, goes = SWOOP.warn, ends = goes + SWOOP.fly;
      // gathered back on quick wings, then flat along the lane, gliding with her claws out, and flared to stop
      towards(pose, held(since, 0, 0.35, goes - 0.06, 0.1),
        { up: 0.6, sweep: 0.55, beat: 0.4, lean: -0.05, high: 0.5, back: 1.1, tuck: 1, tail: 0.5, bow: 0.15, light: 0.35 });
      towards(pose, held(since, goes - 0.06, 0.14, ends - 0.16, 0.16),
        { up: 0.12, sweep: 0.5, beat: 0.16, curl: 0.22, lean: 1.22, high: -0.55, reach: 0.9, tail: -0.45, light: 0.8 });
      towards(pose, held(since, ends - 0.16, 0.14, ends + 0.1, 0.3),
        { up: 0.55, sweep: -0.25, beat: 0.3, lean: -0.5, high: 0.3, reach: 0.6, tail: 0.4 });
    }
  } else if (name === 'dust') {
    const time = t * DUST_TIME, over = DUST_TIME - DUST.recover;
    // shivered loose, clapped off, then fanned over to him on short quick beats
    towards(pose, held(time, 0, 0.2, DUST.gather, 0.12),
      { up: 0.8, sweep: 0.1, beat: 0, curl: 0.25, lean: -0.05, high: 0.4, tuck: 0.7, tail: 0.6, shake: 1, light: 0.3 });
    towards(pose, held(time, DUST.gather, 0.12, DUST.gather + 0.16, 0.3),
      { up: -0.1, sweep: -0.8, beat: 0, curl: -0.35, lean: 0.6, high: 0.3, tail: -0.4 });
    towards(pose, held(time, DUST.gather + 0.2, 0.3, over, 0.4), { up: 0.2, sweep: -0.35, beat: 0.7, lean: 0.05, high: 0.45 });
  } else if (name === 'moonfall') {
    const { crouch, climb, dive, stuck } = fallPose(t * FALL_TIME);
    towards(pose, crouch, { up: 0.95, sweep: 0.3, beat: 0, curl: 0.2, lean: 0.55, high: -0.62, tuck: 1, tail: 0.6, light: 0.5 });
    towards(pose, climb, { up: 0.12, sweep: 0.1, beat: 1.35, lean: -0.1, tuck: 0.7, tail: -0.35, light: 0.9 });
    towards(pose, dive, { up: 0.5, sweep: 1.3, beat: 0, curl: 0.3, lean: 1.5, tuck: 1, tail: -0.35, bow: -0.3, light: 1.4 });
    towards(pose, stuck, {
      up: -0.2, sweep: 0.42, beat: 0.07, curl: 0.24, lean: 0.95, high: -1.02, tail: -0.75, bow: 0.25, open: 1, light: -0.1,
    });
  }
}

export function buildLunaveil(): Model {
  const rig = mothRig();
  const { root, body, head, tail, tailEnd, heart, sides } = rig;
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
    if (action?.name !== 'moonfall') {
      towards(want, ease((boss?.weak ?? 0) / 0.25), { up: -0.38, sweep: 0.62, beat: 0.1, lean: 0.2, high: -0.45, tail: 0.6, bow: 0.4, open: 1 });
    }
    towards(want, fall, { up: -0.35, sweep: 0.55, beat: 0, curl: 0.5, lean: 1.25, tail: 0.7, bow: 0.5, tuck: 1, light: -0.2 });
    const quick = 1 - Math.exp(-EASE * dt);
    for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] += (want[key] - pose[key]) * quick;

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
    body.rotation.set(pose.lean + 0.05 * Math.cos(beat - 0.6) * full - 0.24 * hit, 0.05 * sway * full,
      bank + 0.04 * sway * full + 0.3 * fall + 0.05 * shiver);
    head.rotation.set(0.72 * -pose.lean + 0.14 + pose.bow - 0.05 * Math.cos(beat - 0.9) * full, -0.1 * sway, 0.06 * sway - 0.5 * bank);
    tail.rotation.set(0.1 * Math.cos(beat - 1) * full + 0.5 * pose.tail, 0.1 * sway, -0.35 * bank);
    tailEnd.rotation.set(0.14 * Math.cos(beat - 1.7) * full + 0.7 * pose.tail - 0.1, 0.12 * Math.sin(t * 1.7 - 0.7), -0.3 * bank);

    heart.scale.setScalar(0.6 + 0.04 * Math.sin(t * 5) + pose.open * 0.75);
    heart.rotation.y = t * 1.5;
    ember.emissiveIntensity = 0.6 + pose.open * 2 + Math.max(0, pose.light) * 0.5;
    glow += (phase - glow) * (1 - Math.exp(-1.6 * dt));
    // (awake in her second phase, her wings carry their own moonlight, breathing slowly)
    silk.emissiveIntensity = Math.max(0.02, 0.16 + glow * (0.42 + 0.06 * Math.sin(t * 2.2)) + 0.3 * pose.light) * (1 - 0.85 * fall);
    gem.emissiveIntensity = (0.09 + 0.4 * glow + 0.25 * Math.max(0, pose.light)) * (1 - fall);

    for (const { upper, upperTip, lower, lowerTip, trail, trailEnd, plate, feeler, claws, legs, s } of sides) {
      const fore = 0.62 * full, hind = 0.46 * full;
      const press = Math.sin(beat - 0.35);
      upper.rotation.set(0.16 * press * full, s * (pose.sweep + 0.1 * Math.sin(beat) * full),
        s * (pose.up + fore * Math.cos(beat) + 0.13 * shiver) - 0.3 * bank);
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
