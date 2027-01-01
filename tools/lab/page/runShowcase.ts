// A run filmed as the player sees it, over the shoulder: from standing, straight on, a bend, a square turn, a reversal
// and a stop. `gait`, `form` and `stops` judge the feet and the joints; this shows the whole body in the player's view,
// and says how the body carries itself through each part.
import { cameraYaw, settleCamera, turnBy } from '../../../src/core/renderer';
import { CleaveInputs } from './cleaveInputs';
import { capture } from './cleaveShowcase';
import type { Lab, Pictured, Report } from './lab';
import { clearLane, waysOf } from './lanes';
import { Vec3 } from './sceneApi';
import { runKit } from './runGear';
import { undrawn } from './unposed';

/** One part of the run: the keys held and for how many frames (60 a second). */
interface Part {
  name: string;
  keys: string[];
  frames: number;
}

const PARTS: Part[] = [
  { name: 'standing', keys: [], frames: 16 },
  { name: 'off and running', keys: ['w'], frames: 64 },
  { name: 'a bend', keys: ['w', 'd'], frames: 28 },
  { name: 'square to the right', keys: ['d'], frames: 46 },
  { name: 'back the other way', keys: ['a'], frames: 110 },
  { name: 'let go', keys: [], frames: 50 },
];

/** The keys of a course seen from his right: the same ways over the ground, the camera a quarter round. */
const FROM_THE_SIDE: Record<string, string> = { w: 'd', d: 's', a: 'w' };

/** A take of him running. */
export interface RunTake {
  sample?: boolean;
  views?: boolean;
  approach?: boolean;
  corners?: boolean;
  stairs?: boolean;
  taps?: boolean;
  trace?: boolean;
  stops?: boolean;
  measure?: boolean;
  weapon: 'Sword' | 'none';
  /** seen from his side as he sets off, where his lean shows, and not from behind */
  side?: boolean;
  /** the game's tunable values, set before he runs */
  tune?: Record<string, number[]>;
}

const DEGREES = 180 / Math.PI;

/** how often a part's speed and lean are said (frames) */
const COURSE_EVERY = 4;

/** an elbow or a hand going further than this against his chest in a frame, and twice its frames' either side, popped
 * (m:
 *  those seen on film, round the scabbard's hilt, were 11 to 20 cm; 8 to 10 read as swinging) */
const POPS = 0.105;

/** An angle brought within a half turn either way (rad). */
const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** How the body went through a part: its speed, its fastest turn, and its trunk's most lean ahead and aside. */
class Carriage {
  private readonly speeds: number[] = [];
  private readonly turns: number[] = [];
  private readonly leans: number[] = [];
  private ahead = 0;
  private back = Infinity;
  private aside = 0;
  private bankSpeed = 0;
  private slowBank = 0;
  private slowAhead = 0;
  private readonly was = new Vec3();
  private facing: number;

  constructor(private readonly lab: Lab) {
    this.was.copy(lab.player.pos);
    this.facing = lab.player.facing;
  }

  read(): void {
    const hero = this.lab.player;
    this.speeds.push(Math.hypot(hero.pos.x - this.was.x, hero.pos.z - this.was.z) * 60);
    this.turns.push(Math.abs(wrap(hero.facing - this.facing)) * 60 * DEGREES);
    this.was.copy(hero.pos);
    this.facing = hero.facing;
    const joints = hero.model.joints!;
    const hips = joints.hips.getWorldPosition(new Vec3());
    const trunk = joints.neck.getWorldPosition(new Vec3()).sub(hips);
    const { forward, left } = waysOf(hero.facing);
    const ahead = Math.atan2(trunk.dot(forward), trunk.y) * DEGREES;
    const aside = Math.atan2(trunk.dot(left), trunk.y) * DEGREES;
    this.leans.push(ahead);
    this.ahead = Math.max(this.ahead, ahead);
    this.back = Math.min(this.back, ahead);
    const speed = this.speeds.at(-1)!;
    if (Math.abs(aside) > Math.abs(this.aside)) {
      this.aside = aside;
      this.bankSpeed = speed;
    }
    if (speed < 3) {
      this.slowBank = Math.max(this.slowBank, Math.abs(aside));
      this.slowAhead = Math.max(this.slowAhead, ahead);
    }
  }

  /** Check the slow part of an actual reversal. The old full-speed bank
   * reached 20 degrees at 2.1 m/s, with 9 back and then 37 forward. */
  checkPivot(problems: string[]): void {
    if (Math.min(...this.speeds) > 1 || Math.max(...this.turns) < 90 || this.speeds.at(-1)! < 4) {
      problems.push('missed the running reversal');
    }
    if (this.back < 0 || this.slowBank > 9 || this.slowAhead > 24 || this.ahead > 27) {
      problems.push('excessive lean in the pivot');
    }
  }

  line(name: string): string {
    const last = this.speeds.at(-1) ?? 0;
    const settled = this.speeds.findIndex((speed) => Math.abs(speed - last) < 0.3) + 1;
    return `${name}: ${this.speeds[0].toFixed(1)} to ${last.toFixed(1)} m/s, there in ${settled} frames; `
      + `turning up to ${Math.max(...this.turns).toFixed(0)} deg/s; the trunk leant up to `
      + `${this.ahead.toFixed(0)} deg ahead (${this.back.toFixed(0)} at the least), ${this.aside.toFixed(0)} to his `
      + `left at ${this.bankSpeed.toFixed(1)} m/s. Below 3 m/s: ${this.slowBank.toFixed(1)} sideways, `
      + `${this.slowAhead.toFixed(1)} forward`;
  }

  /** His speed (m/s) and his trunk's lean ahead (degrees), every few frames. */
  course(): string {
    const every = this.speeds.map((_, frame) => frame).filter((frame) => frame % COURSE_EVERY === 0);
    return `  speed/lean every ${COURSE_EVERY} frames: `
      + every.map((frame) => `${this.speeds[frame].toFixed(1)}/${this.leans[frame].toFixed(0)}`).join(' ');
  }
}

/** An arm's elbow and hand against his chest, a frame to the next: one that goes over in a frame is a pop. */
class ArmJumps {
  private readonly was = new Map<string, Vec3>();
  private readonly jumps: { part: string; frame: number; by: number }[] = [];

  constructor(private readonly lab: Lab) {}

  read(frame: number): void {
    const joints = this.lab.player.model.joints!;
    const parts = { 'left elbow': joints.elbowL, 'left hand': joints.handL, 'right elbow': joints.elbowR,
      'right hand': joints.handR };
    for (const [part, joint] of Object.entries(parts)) {
      const at = joints.chest.worldToLocal(joint.getWorldPosition(new Vec3()));
      const last = this.was.get(part);
      // (his first frame is the one he was stood there in)
      if (last && frame > 1) this.jumps.push({ part, frame, by: at.distanceTo(last) });
      this.was.set(part, at);
    }
  }

  /** The frames an arm jumped on: far more than on the frames either side of it. */
  popped(): string[] {
    const byOf = (part: string, frame: number): number =>
      this.jumps.find((jump) => jump.part === part && jump.frame === frame)?.by ?? 0;
    return this.jumps
      .filter(({ part, frame, by }) => by > POPS && by > 2 * Math.max(byOf(part, frame - 1), byOf(part, frame + 1)))
      .map(({ part, frame, by }) => `his ${part} went ${(by * 100).toFixed(0)} cm in frame ${frame}`);
  }
}

/** `lab runfilm`: the run filmed at 60 frames a second, a line for each part. */
export async function runShowcase(lab: Lab, take: RunTake): Promise<Report> {
  // Run the open-ground checks before a course which ends in the village.
  // Each sets up its own equipment and start. No extra game boots for them.
  const courses = (['taps', 'corners', 'views', 'approach', 'stairs'] as const).filter(k => take[k]);
  if (take.measure && courses.length > 1) {
    const reports: Report[] = [];
    for (const key of courses) {
      const one = { ...take, taps: false, corners: false, views: false, approach: false, stairs: false, [key]: true };
      reports.push(await runShowcase(lab, one));
    }
    return { text: reports.map(r => r.text).join('\n'), problems: reports.flatMap(r => r.problems) };
  }
  // These courses read the animated joints every tick. They need no GPU
  // draws between measurements. Room loads and camera transitions do.
  if (take.measure && (take.corners || take.taps)) {
    const run = take.taps ? (await import('./runTaps')).runTaps : (await import('./runCorners')).runCorners;
    return undrawn(() => run(lab, take));
  }
  if (take.views) return (await import('./runApproach')).runViews(lab, take);
  if (take.approach) return (await import('./runApproach')).runApproach(lab, take);
  if (take.corners) return (await import('./runCorners')).runCorners(lab, take);
  if (take.stairs) return (await import('./stairs')).walkStairs(lab, {
    pictures: false, canary: false, script: false, film: !take.measure,
  });
  if (take.taps) return (await import('./runTaps')).runTaps(lab, take);
  if (take.stops) return releases(lab, take);
  await lab.showOn({ width: 1280, height: 720, ratio: 1 });
  const worn = { wear: ['chest', 'hands'], rarity: 'legendary', view: 'third' } as const;
  const warrior = lab.player.cls.id === 'warrior';
  const kit = warrior ? { gear: 'oneHanded', weapon: 'Sword' } as const : runKit(lab);
  await lab.setup({ ...kit, ...worn, wear: [...worn.wear], tune: take.tune });
  const lane = clearLane([-14, 14], 0, { long: 15, wide: 6 });
  const { forward } = waysOf(lane.facing);
  const hero = lab.player;
  hero.place(new Vec3(lane.at[0], 0, lane.at[1]), lane.facing);
  turnBy(lane.facing - Math.PI - cameraYaw() + (take.side ? Math.PI / 2 : 0));
  settleCamera(hero.pos);
  const controls = new CleaveInputs(`Running  /  ${warrior ? take.weapon : kit.weapon}`, false, true);
  const moments: Pictured[] = [];
  const lines: string[] = [];
  const problems: string[] = [];
  const arms = new ArmJumps(lab);
  let tick = 0;
  // (a Sword drawn: a tap well before he sets off, the film begun once it's out)
  if (take.weapon === 'Sword') {
    await lab.step(70, (frame) => ({ keys: [], m0: frame < 5, aim: ahead(hero.pos, forward) }));
  }
  for (const part of PARTS) {
    const carriage = new Carriage(lab);
    for (let frame = 0; frame < part.frames; frame++, tick++) {
      const keys = take.side ? part.keys.map((key) => FROM_THE_SIDE[key]) : part.keys;
      const input = { keys, m0: false, aim: ahead(hero.pos, forward) };
      await lab.step(1, () => input);
      carriage.read();
      arms.read(tick);
      controls.read(tick, input, lab, false);
      if (!take.measure) moments.push(capture(lab, moments.length, controls, true, 0.9));
    }
    lines.push(carriage.line(part.name), carriage.course());
    if (take.weapon !== 'Sword' && part.name === 'back the other way') carriage.checkPivot(problems);
    if (part.name === 'off and running' && carriage.line(part.name).includes('to 0.0 m/s')) {
      problems.push('he never ran: the keys reached nothing');
    }
  }
  problems.push(...arms.popped());
  return { text: lines.join('\n'), moments, problems };
}

/** A spot well ahead of him, for the aim. */
function ahead(from: Vec3, forward: Vec3): Vec3 {
  return from.clone().addScaledVector(forward, 8);
}

// A short uninterrupted run into a key release. Use real gear and controller input. The opening
// take matches the unarmoured mace and round shield seen from the Warrior's right in the village.
const RELEASES = [
  ['shield', 'Mace', true], ['shield', 'Mace', false], ['bare', undefined, true],
  ['twoHanded', 'Greataxe', true], ['oneHanded', 'Sword', false], ['dual', 'Axe', true],
  ['oneHanded', 'Mace', true], ['twoHanded', 'Maul', false], ['twoHanded', 'Greatsword', true],
] as const;

async function releases(lab: Lab, take: RunTake): Promise<Report> {
  await lab.showOn({ width: 960, height: 540, ratio: 1 });
  await lab.setup({ view: 'third', tune: take.tune, gear: 'shield', weapon: 'Mace', wear: [] });
  const moments: Pictured[] = [], lines: string[] = [], problems: string[] = [];
  const lane = clearLane([-14, 14], 0, { long: 15, wide: 6 });
  const { forward } = waysOf(lane.facing);
  const hero = lab.player;
  for (const [gear, weapon, side] of RELEASES) {
    lab.wield({ gear, weapon, wear: [] });
    const name = (weapon ?? 'Bare hands') + (gear === 'shield' ? ' + shield' : gear === 'dual' ? ' pair' : '');
    if (hero.gear.weapon !== (weapon ?? null) || hero.gear.shield !== (gear === 'shield')) {
      throw new Error(`missed equipment for ${name}`);
    }
    hero.place(new Vec3(lane.at[0], 0, lane.at[1]), lane.facing);
    turnBy(lane.facing - Math.PI - cameraYaw() + (side ? Math.PI / 2 : 0));
    settleCamera(hero.pos);
    const controls = new CleaveInputs(weapon === 'Sword' ? 'Sheathed sword' : name, false, true);
    const arms = new ArmJumps(lab);
    let braking: Carriage | undefined;
    const release = side ? 90 : 107;
    const start = release - 36;
    let least = Infinity, speed = 0, retreat = 0, last = 0, final = 0, peak = 0;
    for (let tick = 0; tick < release + 96; tick++) {
      const input = { keys: tick < release ? [side ? 'd' : 'w'] : [], m0: false, aim: ahead(hero.pos, forward) };
      const before = hero.pos.clone();
      await lab.step(1, () => input);
      if (tick < start) continue;
      controls.read(tick - start, input, lab, false);
      arms.read(tick - start);
      const joints = hero.model.joints!;
      const neck = joints.neck.getWorldPosition(new Vec3());
      const hip = joints.hips.getWorldPosition(new Vec3());
      const axis = waysOf(hero.facing).forward;
      const offset = neck.clone().sub(hero.pos).dot(axis);
      if (tick === release - 1) {
        speed = hero.pos.distanceTo(before) * 60;
        braking = new Carriage(lab);
      }
      if (tick >= release) {
        const angle = Math.atan2(neck.sub(hip).dot(axis), neck.y) * DEGREES;
        least = Math.min(least, angle);
        if (last - offset > retreat) peak = tick - release;
        retreat = Math.max(retreat, last - offset);
        final = hero.pos.distanceTo(before) * 60;
        braking!.read();
      }
      last = offset;
      // The motion is measured at 60 Hz, the film at 30 fps.
      if (!take.measure && (tick - start) % 2 === 0) moments.push(capture(lab, moments.length, controls, true, 0.87));
    }
    lines.push(`${name} ${side ? 'side' : 'third'}: ${speed.toFixed(1)} to ${final.toFixed(1)} m/s, `
      + `least lean ${least.toFixed(1)} deg, peak recoil ${(100 * retreat).toFixed(1)} cm/tick at +${peak}`,
      braking!.course());
    if (speed < 3 || final > 0.15) problems.push(`${name}: did not run to a stop`);
    if (least < 0 || retreat > 0.055) problems.push(`${name}: backward lurch during release`);
    problems.push(...arms.popped().map(line => `${name}: ${line}`));
  }
  return { text: lines.join('\n'), moments, problems };
}
