// `lab bowarm`: the ranger's arms through the eyes, read every frame through each of his moves: which side each
// forearm comes in from, the bow wrist's bend, the elbow's moves and whether the shoulder stays out of the frame.
import { Vec3, type Node } from './sceneApi.ts';
import { G } from '../../../src/state';
import { recall, remembered } from '../../../src/entities/models/armIK';
import type { Armour, Frame, Lab, Pictured, Report } from './lab';
import { photoLayersOnly } from '../../../src/ui/photoSheet';
import { viewBy } from './villageHallCull';
import { standAt } from './villageShots';
import { DrawReach } from './drawReach.ts';

/** `lab bowarm`'s options. */
export interface BowArmOptions {
  /** the armour he wears (as the boot rolled it by default) */
  wear?: Armour[];
  /** where he stands (x, z) and the way he faces (rad), the yard by default: a picture from a player's own spot */
  at?: [number, number];
  facing?: number;
  pictures: boolean;
  /** film a round of his moves in place of measuring them */
  film: boolean;
  canary: boolean;
}

/** where he stands in the yard (x, z), the way he faces, and the hour */
const STAND: [number, number] = [3, 9];
const HOUR = 12;
/** how far back from the wrist the forearm's side is read (m) */
const BACK = 0.06;
/** the most the bow wrist may bend (degrees) and its elbow move in a frame (m) */
const BEND_MOST = 45;
const MOVE_MOST = 0.07;
/** frames an arm caught on its inner side is given to come back to the left */
const FREED = 60;
/** where the canary holds the elbow: towards his chest */
const INNER = [1, -0.5, 0];
/** the film's round: each move's frames and what is held through them, a picture every `FILM_EVERY` frames */
const FILM: [number, Frame][] = [
  [40, {}],
  [70, { keys: ['w'] }],
  [30, {}],
  [50, { m0: true }],
  [70, {}],
  [50, { m2: true }],
  [70, {}],
];
const FILM_EVERY = 2;
const SKILLS: [string, Frame][] = [
  ['Nockshot', { m0: true }],
  ['Briarflight', { m2: true }],
  ['skill 1', { keys: ['1'] }],
  ['skill 2', { keys: ['2'] }],
  ['skill 3', { keys: ['3'] }],
  ['skill 4', { keys: ['4'] }],
  ['the draught', { keys: ['q'] }],
];

/** One arm as the eyes see it. */
interface ArmSeen {
  elbow: Vec3;
  wrist: Vec3;
  /** its hand is inside the frame */
  shown: boolean;
  /** how far right of the wrist its forearm runs on the screen (left: negative) */
  side: number;
  /** its shoulder is inside the frame */
  shoulderShown: boolean;
}

/** A move's worst readings. */
interface MoveRead {
  name: string;
  frames: number;
  wrongBow: number;
  wrongDraw: number;
  shoulder: number;
  bend: number;
  move: number;
}

/** A joint's place in the camera's space (m). */
const inView = (joint: Node): Vec3 => G.camera.worldToLocal(joint.getWorldPosition(new Vec3()));

/** Whether a point of the camera's space is inside the frame. */
function inFrame(point: Vec3): boolean {
  if (point.z > -G.camera.near * 0.1) return false;
  const up = Math.tan((G.camera.fov * Math.PI) / 360) * -point.z;
  return Math.abs(point.y) < up && Math.abs(point.x) < up * G.camera.aspect;
}

/** An arm as the eyes see it now. */
function armSeen(shoulder: Node, elbow: Node, hand: Node): ArmSeen {
  const at = inView(elbow);
  const wrist = inView(hand);
  const back = at.clone().sub(wrist).setLength(BACK).add(wrist);
  return {
    elbow: at,
    wrist,
    shown: inFrame(wrist),
    side: back.x / -back.z - wrist.x / -wrist.z,
    shoulderShown: inFrame(inView(shoulder)),
  };
}

/** Follow the arms through the ranger's moves. */
export async function measureBowArm(lab: Lab, options: BowArmOptions): Promise<Report> {
  if (lab.player.cls.id !== 'ranger') throw new Error('lab: bowarm needs the ranger');
  const facing = options.facing ?? 0;
  await standAt(lab, ...(options.at ?? STAND), facing, HOUR);
  if (options.wear) lab.dress(options.wear);
  const joints = lab.player.model.joints!;
  const tuned = options.canary ? ['elbow', 'elbowShot'].map((way) => window.__tuned!(`rangerFpArm.${way}`)) : [];
  if (options.canary) for (const way of ['elbow', 'elbowShot']) window.__tune!(`rangerFpArm.${way}`, INNER);
  const moves: MoveRead[] = [];
  const moments: Pictured[] = [];
  let before: Vec3 | null = null;
  let previousDraw: ArmSeen | undefined;
  const reach = new DrawReach(options.canary);

  /** `frames` of `name` played with `input`, both arms read after each */
  const play = async (name: string, frames: number, input: (f: number) => Frame = () => ({})): Promise<void> => {
    const read: MoveRead = { name, frames, wrongBow: 0, wrongDraw: 0, shoulder: 0, bend: 0, move: 0 };
    for (let f = 0; f < frames; f++) {
      await lab.step(1, () => input(f));
      G.camera.updateMatrixWorld(true);
      lab.player.model.root.updateMatrixWorld(true);
      const bow = armSeen(joints.shoulderL, joints.elbowL, joints.handL);
      const draw = armSeen(joints.shoulderR, joints.elbowR, joints.handR);
      const cast = lab.player.casting;
      if (previousDraw && cast?.skill.impl.anim === 'bow' && !cast.skill.impl.channel) {
        const phase = cast.fired ? 'reload' : cast.t < (cast.nockT ?? 0) ? 'fetch' : null;
        if (phase) {
          const hand = draw.wrist.distanceTo(previousDraw.wrist);
          const elbow = draw.elbow.distanceTo(previousDraw.elbow);
          reach.step(phase, cast.skill.def.missiles ?? 1, hand, elbow, name, f + 1);
        }
      }
      previousDraw = draw;
      if (bow.side >= 0) read.wrongBow++;
      if (draw.shown && draw.side <= 0) read.wrongDraw++;
      if (bow.shoulderShown) read.shoulder++;
      const alongFore = new Vec3(0, 1, 0).applyQuaternion(joints.handL.quaternion).y;
      read.bend = Math.max(read.bend, (Math.acos(Math.min(1, alongFore)) * 180) / Math.PI);
      if (before) read.move = Math.max(read.move, bow.elbow.distanceTo(before));
      before = bow.elbow;
    }
    moves.push(read);
  };
  const pictureNow = (label: string): void => {
    // (the skill bar and the health's globe lie over the arm)
    document.body.classList.add('photo');
    photoLayersOnly(true);
    moments.push(lab.picture(label, ['eyes']));
    document.body.classList.remove('photo');
    photoLayersOnly(false);
  };
  const picture = (label: string): void => {
    if (options.pictures) pictureNow(label);
  };
  /** a point 12 m off, turned `yaw` from ahead and raised `pitch` (rad) */
  const toward = (yaw: number, pitch: number): Vec3 => lab.player.pos.clone().add(new Vec3(
    Math.sin(facing + yaw) * Math.cos(pitch) * 12, 1.5 + Math.sin(pitch) * 12, Math.cos(facing + yaw) * Math.cos(pitch) * 12,
  ));
  const ahead = (): Frame => ({ aim: toward(0, 0), sight: toward(0, 0) });

  await viewBy(lab, 'first');
  await lab.step(FREED);
  if (options.film) {
    let filmed = 0;
    for (const [frames, held] of FILM) {
      for (let f = 0; f < frames; f++) {
        await lab.step(1, () => ({ ...ahead(), ...held }));
        if (filmed++ % FILM_EVERY === 0) pictureNow(`bowarm-${filmed}`);
      }
    }
    return { text: '', problems: [], moments };
  }
  await play('rest', 20, ahead);
  picture('at rest');
  for (const pitch of [-0.6, 0.6]) {
    const name = pitch < 0 ? 'looking down' : 'looking up';
    await play(name, 40, () => ({ sight: toward(0, pitch) }));
    picture(name);
  }
  await play('turning', 80, (f) => ({ sight: toward(f * 0.08, 0) }));
  for (const key of ['w', 's', 'a', 'd']) {
    await play(`walking ${key}`, 40, () => ({ ...ahead(), keys: [key] }));
    if (key === 'w') picture('walking');
  }
  for (const [name, input] of SKILLS) {
    await play(name, 50, () => ({ ...ahead(), ...input }));
    if (name === 'Nockshot' || name === 'Briarflight') picture(`${name} drawn`);
    await play(`after ${name}`, 6, ahead);
    if (name === 'Nockshot') picture('Nockshot loosed');
    await play(`back from ${name}`, 90, ahead);
  }
  await play('quick shots', 120, (f) => ({ ...ahead(), m0: f % 40 < 10 }));
  for (const view of ['third', 'top'] as const) {
    await viewBy(lab, view);
    await lab.step(30, () => ({ keys: ['w'] }));
    await viewBy(lab, 'first');
    before = null;
    previousDraw = undefined;
    await play(`back from ${view}`, 40, ahead);
  }
  await lab.step(150, ahead);
  const memory = remembered(joints.shoulderL);
  for (const inward of [-0.25, -0.35]) {
    const elbow = memory.elbow!.clone();
    elbow.x += inward;
    recall(joints.shoulderL, { ...memory, elbow, roll: 0.6 });
    await lab.step(FREED, ahead);
    before = null;
    previousDraw = undefined;
    await play(`freed from ${-inward * 100} cm in`, 20, ahead);
  }
  picture('freed from the inner side');
  if (options.canary) ['elbow', 'elbowShot'].forEach((way, i) => window.__tune!(`rangerFpArm.${way}`, tuned[i]));

  const lines = moves.map((m) => `  ${m.name.padEnd(24)} bow arm from the left ${m.frames - m.wrongBow} of ${m.frames}`
    + `, wrist bent ${m.bend.toFixed(0)} deg at most, elbow ${(m.move * 100).toFixed(1)} cm a frame at most`
    + `${m.wrongDraw ? `, drawing arm from the left in ${m.wrongDraw}` : ''}`
    + `${m.shoulder ? `, the shoulder in the frame in ${m.shoulder}` : ''}`);
  const problems: string[] = [];
  lines.push(reach.summary());
  problems.push(...reach.problems());
  const wrong = moves.reduce((sum, m) => sum + m.wrongBow, 0);
  if (options.canary) {
    lines.push(`  canary, the elbow held at the chest: ${wrong ? 'caught' : 'missed'} (${wrong} frames)`);
    if (!wrong) problems.push('the canary\'s arm from the chest went unseen');
    return { text: lines.join('\n'), problems, moments };
  }
  for (const m of moves) {
    if (m.wrongBow) problems.push(`${m.name}: the bow arm came in from the right in ${m.wrongBow} of ${m.frames} frames`);
    if (m.wrongDraw) problems.push(`${m.name}: the drawing arm came in from the left in ${m.wrongDraw} frames`);
    if (m.shoulder) problems.push(`${m.name}: the bow arm's shoulder was in the frame in ${m.shoulder} frames`);
    if (m.bend > BEND_MOST) problems.push(`${m.name}: the bow wrist bent ${m.bend.toFixed(0)} deg`);
    if (m.move > MOVE_MOST) problems.push(`${m.name}: the elbow moved ${(m.move * 100).toFixed(1)} cm in a frame`);
  }
  return { text: lines.join('\n'), problems, moments };
}
