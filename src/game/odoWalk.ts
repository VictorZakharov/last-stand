// Odo out of his shop: a figure of his own for the walk to the Hall and the climb after it (his shop's rig stays at the
// counter, put out of sight while he's off: chess/villagers.ts `setAway`). He leads the way at his own pace, looks
// back, stops and waits for a hero who lags, and goes up the hall's ladder by the hero's own climb (game/ladderClimb.ts).
import { rest } from '../audio/hollis/poses';
import type { Mood } from '../data/moods';
import { Vec3, type Node } from '../engine/api/index.ts';
import { buildHorn, onHorn } from '../world/memory/horn';
import { graspHandle } from './handAction';
import type { Climber, Ladder } from '../entities/climbPose';
import { climbLimbs } from '../entities/climbPose';
import { wristTurn } from '../entities/models/anatomy';
import { FolkGait } from '../entities/models/folkGait';
import { poseHand } from '../entities/models/hands';
import { odoFigure } from '../entities/models/merchant';
import { grownHead } from '../entities/models/person/growing';
import { disposeGeometries, reachArm, resetPose, updateJoints } from '../entities/models/rig';
import { builtInSlices } from '../entities/models/steps';
import type { Model } from '../types';
import { clamp, damp, smooth } from '../util';
import { painted } from '../world/arena';
import { groundHeight } from '../world/ground';
import { walkPath } from '../world/walkPath';
import { LadderRun } from './ladderClimb';

/** His paces (m/s): strolling, and hurrying to stay ahead of a hero at his heels; how he comes to them (1/s); how fast
 *  he turns (rad/s); how far a hero may fall behind before he stops for them, and come up before he goes on (m). */
export const ODO_PACE = { stroll: 1.35, hurry: 2.35, ease: 2.4, turn: 3.4, waitsAt: 7.5, goesAt: 4.2, body: 0.3 };

/** What his arms do as he walks or stands: hanging, waving someone on, pointing up. */
export type OdoGesture = 'rest' | 'beckon' | 'pointUp';
/** A hand of his put to something (world): where, the way it runs through his fist, its radius (m), and how much of the
 *  reach and of the grip there is (0 to 1). */
export interface OdoGrip { at: Vec3; axis: Vec3; radius: number; reach: number; curl: number }
/** The horn in his hands: low before him, and at his lips (his root's frame, m). */
const HORN_LOW = new Vec3(-0.11, 1.0, 0.27);

type Speech = ReturnType<Awaited<ReturnType<typeof dressed>>['worn']['scene']>;
/** The face's own pose for a moment of a recorded line (audio/odo/poses.ts). */
type FacePose = Parameters<Speech['pose']>[0];

async function dressed() {
  const [grown, rig] = await Promise.all([grownHead('odo'), builtInSlices(odoFigure(), painted, 4)]);
  if (!grown) {
    disposeGeometries(rig.j.root);
    throw new Error('Odo\'s head was never made');
  }
  await rig.worn.wear(grown);
  return rig;
}

const _to = new Vec3(), _eye = new Vec3(), _tmp = new Vec3(), _at = new Vec3(), _pole = new Vec3();

export class OdoAbroad {
  readonly root: Node;
  /** between his eyes, in the world */
  readonly head = new Vec3();
  /** what he looks at (world), none: his way */
  gaze: Vec3 | null = null;
  mood: Mood = 'warm';
  /** his face's pose as he speaks a recorded line, none: at rest */
  saying: FacePose | null = null;
  gesture: OdoGesture = 'rest';
  /** each hand put to something in a scene, none: as his gesture has it */
  readonly grips: { L: OdoGrip | null; R: OdoGrip | null } = { L: null, R: null };
  /** the horn in his hands, 0 held low before him to 1 at his lips; none: he hasn't it */
  bears: number | null = null;
  private horn: Node | null = null;
  /** the way left to walk (world, x and z), and how he's to stand at its end (rad) */
  private way: [number, number][] = [];
  private endFacing: number | null = null;
  private speed = 0;
  private yaw = 0;
  private dip = 0;
  private lifted = 0;
  private waiting = false;
  private t = 0;
  private readonly gait: FolkGait;
  private readonly face: Speech;
  private climbRun: LadderRun | null = null;
  private readonly climber: Climber;

  private constructor(private readonly rig: Awaited<ReturnType<typeof dressed>>) {
    const { j, feet, worn, handL, handR } = rig;
    this.root = j.root;
    this.gait = new FolkGait(j, feet);
    this.face = worn.scene();
    j.neck.rotation.order = j.head.rotation.order = 'YXZ';
    const hands = { L: handL, R: handR } as unknown as NonNullable<Model['hands']>;
    this.climber = { hero: { model: { joints: j, hands, root: j.root } }, arms: { L: {}, R: {} }, hidden: new Set(),
      dt: 0, elbow: 4, up: 0, weight: 0, ladder: null as unknown as Ladder };
  }

  static async make(): Promise<OdoAbroad> { return new OdoAbroad(await dressed()); }

  dispose(): void {
    this.face.stop();
    this.root.removeFromParent();
    disposeGeometries(this.root);
  }

  /** Whether he has come to the end of his way, and whether he's on the ladder. */
  get arrived(): boolean { return !this.way.length && this.speed < 0.05; }
  get onLadder(): boolean { return !!this.climbRun; }
  /** how far up the ladder he is (m), none off it */
  get climbedTo(): number | null { return this.climbRun ? this.climber.up : null; }
  /** whether he has stopped for a hero who fell behind */
  get waits(): boolean { return this.waiting; }

  /** Stood at (x, z) facing `facing` at once (a scene that just came up, never one in sight). */
  put(x: number, z: number, facing: number): void {
    this.way = [];
    this.endFacing = facing;
    this.speed = 0;
    this.climbRun = null;
    this.root.position.set(x, groundHeight(x, z), z);
    this.root.rotation.set(0, facing, 0);
    this.gait.place();
  }

  /** Sent to (x, z), round whatever stands between, to stand there facing `facing`. */
  goTo(x: number, z: number, facing: number | null = null): void {
    const { position } = this.root;
    this.way = walkPath(position.x, position.z, x, z, ODO_PACE.body);
    if (!this.way.length) this.way = [[x, z]];
    this.endFacing = facing;
  }

  /** Up (1) or down (-1) `ladder` from where he stands. */
  climb(ladder: Ladder, way: 1 | -1): void {
    this.climber.ladder = ladder;
    this.way = [];
    this.climbRun = new LadderRun(this.climber, way, this.root.position);
  }
  /** The scene under him changed while he climbed. */
  climbOnto(ladder: Ladder): void { this.climbRun?.onto(ladder); }

  /** A frame of him: `hero` whom he leads (world), none: he walks for himself. */
  step(dt: number, hero: Vec3 | null = null): void {
    const { root, gait } = this, { j, worn, bodyY } = this.rig;
    this.t += dt;
    const breath = Math.sin(this.t * 1.6);
    resetPose(j);
    if (this.climbRun) this.stepClimb(dt);
    else this.stepWalk(dt, hero);
    gait.advance(dt, this.climbRun ? 0 : this.speed);
    j.body.position.y = bodyY;
    j.spine.rotation.x = 0.04 + 0.007 * breath;
    j.chest.rotation.x = 0.02 - 0.012 * breath;
    gait.cycle();
    this.looks(dt);
    this.arms(dt);
    if (!this.climbRun) {
      gait.standOrWalk(this.speed < 0.1);
      const f = root.rotation.y;
      gait.plant(dt, { x: Math.sin(f) * this.speed, z: Math.cos(f) * this.speed });
    }
    updateJoints(root);
    if (this.climbRun) {
      this.climber.dt = dt;
      climbLimbs(this.climber);
    }
    else this.hold(dt);
    const [a, b] = this.rig.spot.eyes;
    a.getWorldPosition(this.head).add(b.getWorldPosition(_tmp)).multiplyScalar(0.5);
    this.face.pose(this.saying ?? rest, this.mood);
    worn.frame(dt);
  }

  /** His hands put to what a scene has them hold: the horn, or a place each. */
  private hold(dt: number): void {
    const { root, climber, grips } = this, facing = root.rotation.y;
    climber.dt = dt;
    if (this.bears === null) {
      if (this.horn) this.horn.visible = false;
      for (const side of ['L', 'R'] as const) {
        const g = grips[side];
        if (g && g.reach > 0) graspHandle(climber, side === 'L', g.at, g.axis, g.radius, facing, g.reach, g.curl);
      }
      return;
    }
    if (!this.horn) root.add(this.horn = buildHorn(true));
    const { horn } = this, k = smooth(clamp(this.bears, 0, 1)), [a, b] = this.rig.spot.eyes;
    horn.visible = true;
    // (his lips: a hand's breadth under his eyes, and a little before them)
    a.getWorldPosition(_eye).add(b.getWorldPosition(_tmp)).multiplyScalar(0.5);
    root.worldToLocal(_eye);
    _eye.y -= 0.082;
    _eye.z += 0.036;
    horn.position.lerpVectors(HORN_LOW, _eye, k);
    // (rolled out to his right as it comes up: curving straight up, the hand under its bell was before his face)
    horn.rotation.set(0.85 * k, -0.3 + (0.3 - Math.PI / 2) * k, -0.1 + 0.32 * k, 'YXZ');
    horn.updateWorldMatrix(true, false);
    for (const [left, u, r] of [[false, 0.2, 0.02], [true, 0.6, 0.038]] as const) {
      onHorn(u, 0, 0, _at).applyMatrix4(horn.matrixWorld);
      onHorn(u + 0.06, 0, 0, _to).applyMatrix4(horn.matrixWorld).sub(_at).normalize();
      graspHandle(climber, left, _at, _to, r, facing, 1, 1);
    }
  }

  private stepClimb(dt: number): void {
    const run = this.climbRun!, { root } = this, { ladder } = this.climber;
    run.step(dt);
    root.position.copy(run.spot);
    const turn = Math.atan2(Math.sin(ladder.facing - root.rotation.y), Math.cos(ladder.facing - root.rotation.y));
    root.rotation.y += clamp(turn, -ODO_PACE.turn * dt, ODO_PACE.turn * dt);
    if (run.stage !== 'done') return;
    this.climbRun = null;
    this.speed = 0;
    this.endFacing = ladder.facing;
    this.gait.place();
  }

  private stepWalk(dt: number, hero: Vec3 | null): void {
    const { root } = this, p = root.position;
    // (a hero who falls behind is waited for, and one at his heels hurries him on)
    const behind = hero ? Math.hypot(hero.x - p.x, hero.z - p.z) : 0;
    this.waiting = !!hero && this.way.length > 0 && (behind > ODO_PACE.waitsAt || (this.waiting && behind > ODO_PACE.goesAt));
    let left = 0, [fx, fz] = [p.x, p.z];
    for (const [x, z] of this.way) { left += Math.hypot(x - fx, z - fz); [fx, fz] = [x, z]; }
    const near = hero ? smooth(clamp((ODO_PACE.goesAt - behind) / 2.4, 0, 1)) : 0;
    const most = ODO_PACE.stroll + (ODO_PACE.hurry - ODO_PACE.stroll) * near;
    let want = this.way.length && !this.waiting ? Math.min(most, 0.25 + left * 1.6) : 0;
    let facing = this.waiting && hero ? Math.atan2(hero.x - p.x, hero.z - p.z) : this.endFacing;
    if (this.way.length && !this.waiting) {
      const [x, z] = this.way[0];
      facing = Math.atan2(x - p.x, z - p.z);
    }
    if (facing !== null) {
      const turn = Math.atan2(Math.sin(facing - root.rotation.y), Math.cos(facing - root.rotation.y));
      root.rotation.y += clamp(turn, -ODO_PACE.turn * dt, ODO_PACE.turn * dt);
      // (turned to his way before he sets off along it)
      if (Math.abs(turn) > 0.5) want *= clamp(1.5 - Math.abs(turn), 0.12, 1);
    }
    this.speed = damp(this.speed, want, ODO_PACE.ease * (want < this.speed ? 2 : 1), dt);
    let go = this.speed * dt;
    while (go > 0 && this.way.length) {
      const [x, z] = this.way[0], d = Math.hypot(x - p.x, z - p.z);
      if (d <= Math.max(go, 0.02)) {
        p.x = x;
        p.z = z;
        go -= d;
        this.way.shift();
      } else {
        p.x += ((x - p.x) / d) * go;
        p.z += ((z - p.z) / d) * go;
        go = 0;
      }
    }
    if (!this.way.length && want === 0 && this.speed < 0.03) this.speed = 0;
    p.y = damp(p.y, groundHeight(p.x, p.z), 14, dt);
  }

  /** His eyes lead, his head and shoulders after them. */
  private looks(dt: number): void {
    const { root } = this, { j, spot } = this.rig;
    let aim = 0, down = 0.04;
    if (this.gaze) {
      _eye.copy(root.position);
      _eye.y += 1.52;
      _to.copy(this.gaze).sub(_eye);
      aim = Math.atan2(_to.x, _to.z) - root.rotation.y;
      aim = Math.atan2(Math.sin(aim), Math.cos(aim));
      down = -Math.atan2(_to.y, Math.hypot(_to.x, _to.z));
      // (someone behind him is glanced at over a shoulder, no further than a neck goes)
      aim = clamp(aim, -1.25, 1.25);
    }
    this.yaw = damp(this.yaw, aim, 5, dt);
    this.dip = damp(this.dip, clamp(down, -0.9, 0.55), 6, dt);
    j.chest.rotation.y += this.yaw * 0.24;
    j.neck.rotation.set(this.dip * 0.4, this.yaw * 0.26, 0);
    j.head.rotation.set(this.dip * 0.55, this.yaw * 0.42, 0);
    for (const eye of spot.eyes) {
      eye.rotation.set(clamp(down - this.dip * 0.95, -0.2, 0.24), clamp(aim - this.yaw * 0.92, -0.3, 0.3), 0);
    }
  }

  /** His arms: swung as he walks, his right one lifted to wave someone on or point up at a hatch. */
  private arms(dt: number): void {
    const { j, handL, handR } = this.rig, { P } = j;
    this.lifted = damp(this.lifted, this.gesture === 'rest' ? 0 : 1, 5, dt);
    const swing = Math.sin(j.thighL.rotation.x) * 0.5;
    for (const [s, shoulder, elbow, hand, digits] of [
      [1, j.shoulderL, j.elbowL, j.handL, handL], [-1, j.shoulderR, j.elbowR, j.handR, handR],
    ] as const) {
      const w = s < 0 ? smooth(this.lifted) : 0;
      _at.set(s * 0.31, -0.37, 0.05 - s * swing * -0.32);
      if (this.gesture === 'pointUp') _at.lerp(_tmp.set(-0.27, 0.5, 0.33), w);
      else _at.lerp(_tmp.set(-0.2 + 0.09 * Math.sin(this.t * 7), 0.12, 0.37), w);
      _pole.set(s * 0.5, -0.6 * w, -1 + 0.4 * w);
      reachArm(shoulder, elbow, P.upperL, P.foreL, _at, _pole, 1, 0.08);
      wristTurn(14 - 60 * w, 6 - 20 * w, -12, s > 0, hand.quaternion);
      poseHand(digits, 0.26 - 0.14 * w, 0.14 + 0.1 * w, this.gesture === 'pointUp' ? w : 0);
    }
  }
}
