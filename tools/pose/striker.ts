// The warrior's strikes played with no game: each press, its raise, its hold and its release, a tapped chain
// (chainer.ts) and his shield raised, handed to his model on the clock the game keeps (`combat/skills/cleave.ts`), with
// what the player's eyes would find wrong read off every step.
import { PerspectiveCamera, Quat, Vec3, type Node } from '../../src/engine/api/index.ts';
import { chainLink, cleaveBeat, type CleaveMove, type Style } from '../../src/combat/cleaveMotion.ts';
import {
  BRACE, STRIKES, bracing, heldPower, lowStrike, paceOf, settling, type Brace, type Strike,
} from '../../src/combat/heldStrikes.ts';
import { powerSweep, sweepsRound } from '../../src/combat/powerSweep.ts';
import { SwordStroke } from '../../src/combat/swordStroke.ts';
import { FANGS, RAMPAGE } from '../../src/data/balance.ts';
import { viewArms } from '../../src/entities/viewModel.ts';
import { ROM, drawnHand, measureBody, wristAngles } from '../../src/entities/models/anatomy.ts';
import { buildModel } from '../../src/entities/models/index.ts';
import type { ActionState, Gear, Model } from '../../src/types.ts';
import { COVERS, FLASHES, PASSES, sleeveShare } from '../lab/page/sleeveShare.ts';
import { roundFaults, type Tip } from '../lab/page/powerRound.ts';
import { Chainer, checkedInBody } from './chainer.ts';
import { AxeGrip, driveFrom, recoveryOf, stepInto } from './strikeBody';
import type { Motion } from './motion.ts';
import { arcFault, arcOf } from './arc.ts';
import { driveFault, powerFaults, powerLine, powerOf, rollOf, type CutStep } from './power.ts';
import { ShieldPassed, ShieldSeen } from './shieldFaults.ts';
import { facingFault, ForearmTurn, HeadFlow, TrunkFlow, TrunkTurn, turnedFrom, WeaponWay, wristFault,
  type Point3 } from './strikeFaults.ts';

const STEP = 1 / 60;
const RAD = Math.PI / 180;
/** how long he stands before the first press (s) */
const SETTLES = 1.5;
/** when in a hold the mouse has been pulled far enough to pick its strike (s) */
const PULLED = 0.12;
/** a quick cut of a pair: its blow and its end (s), which a press begins as until it's told for a hold */
const TAP = { wind: 0.165, end: 0.3 };
/** how far off the foe a cut is measured from (m), as the chain's are */
const GAP = 1.26;
/** the world's lens, and how high he looks for an overhead and how fast (degrees, and a second) */
const LENS = 66;
const LOOKS_UP = 14;
const LOOK_SPEED = 90;
/** how far up a weapon its jumps are read (m) */
const ALONG = 0.6;

/** how long his shield takes to come up (s), its round (m), and how many points of its rim are read */
const RAISES = 0.14;
const SHIELD_ROUND = 0.34;
const RIM = 24;

/** how long Steel Tempest takes to come up to its speed (s) */
const SPINS_UP = 0.2;

type Hand = 'right' | 'left';
const HANDS: readonly Hand[] = ['right', 'left'];

/** One strike under way. */
interface Cast {
  strike: Strike;
  hold: number;
  pulled: number;
  /** since the press, and since it was let go (s; none: still held) */
  t: number;
  let?: number;
  brace?: Brace;
}

/** What is wrong with a strike, and at which beat. */
export interface Fault { at: number; said: string }

/** A hero posed through one strike with nothing else loaded. */
export class Striker {
  readonly model: Model;
  readonly faults: Fault[] = [];
  readonly camera: PerspectiveCamera;
  private readonly style: Style;
  private readonly grips: Record<Hand, Node | null | undefined>;
  private readonly ways: Record<Hand, WeaponWay> = { right: new WeaponWay(), left: new WeaponWay() };
  private cast: Cast | null = null;
  private clock = 1;
  private pitch = 0;
  /** his chest's turn as last drawn, and how it has turned */
  private chest?: Quat;
  private readonly trunk = new TrunkTurn();
  private readonly flow = new TrunkFlow();
  private readonly headFlow = new HeadFlow();
  private readonly axeGrip?: AxeGrip;
  /** how far on the strike let go is (1 its blow), 0 before */
  private beat = 0;
  overhead = false;
  private readonly chain?: Chainer;
  /** the steps of the blow under way, which it is, and what is said of each blow */
  private blow: CutStep[] = [];
  private blowOf?: string;
  readonly power: string[] = [];
  /** each blow's steps, for its keys to be timed by (`retimed`) */
  readonly blows: { name: string; steps: CutStep[] }[] = [];
  private readonly forearms = { right: new ForearmTurn(), left: new ForearmTurn() };
  private turnedIn?: string;
  /** how many steps each sleeve has stood across his eyes */
  private readonly sleeved = { right: 0, left: 0 };
  private readonly passed = new ShieldPassed();
  private readonly covers = new ShieldSeen();
  /** how much of his shield is up (0 to 1) */
  private raised = 0;

  constructor(readonly motion: Motion, readonly eyes: boolean, aspect: number) {
    this.model = buildModel('warrior');
    this.model.root.scale.setScalar(1);
    this.model.setGear?.(gearOf(motion));
    if (!eyes && motion.strikeBody?.fromChest) driveFrom(this.model.joints!);
    this.camera = new PerspectiveCamera(LENS, aspect, 0.02, 60);
    this.style = styleOf(motion);
    if (motion.taps) {
      this.chain = new Chainer(gearOf(motion), this.style, motion.taps[1], !motion.misses, motion.drawn,
        recoveryOf(motion.strikeBody), motion.strikeBody?.pace);
    }
    for (let t = 0; t < SETTLES; t += STEP) this.animate(null);
    this.grips = { right: this.model.tip?.parent, left: this.model.offTip?.parent };
    if (!eyes && this.grips.right) this.axeGrip = AxeGrip.forGrip(this.grips.right, motion.weapon);
  }

  /** The strikes from the start to `until` (s), `each` called after every `every`th step. */
  async play(until: number, every: number, each: (t: number) => Promise<void>): Promise<void> {
    const steps = Math.round(until / STEP);
    for (let k = 0; k <= steps; k++) {
      this.step(k * STEP);
      if (k % every === 0) await each(k * STEP);
    }
    this.blowRead(until);
    const roll = this.axeGrip?.roll;
    if (roll && this.blows.length) {
      const drawn = rollOf(this.blows.flatMap(({ steps }) => steps));
      const keyed = roll.reduce((sum, [, degrees], i) => i ? sum + Math.abs(degrees - roll[i - 1][1]) : 0, 0);
      this.power.push(`axe rolled ${drawn.toFixed(0)}° about the haft (${keyed.toFixed(0)}° keyed)`);
      // Allow a few degrees for the curve rounding its keys.
      if (drawn > keyed + 5) this.find(until, `extra blade roll of ${(drawn - keyed).toFixed(0)}°`);
    }
    this.forearmsRead();
    this.faults.push(...this.covers.faults());
  }

  /** How far on the blow under way is (1 it lands), 0 with none. */
  get strikeBeat(): number { return this.beat; }

  /** Where the weapon in his `side` hand is, at each of `shares` of the way up to its head. */
  along(side: Hand, shares: readonly number[]): Vec3[] {
    const grip = this.grips[side];
    if (!grip) return [];
    return shares.map((share) => grip.localToWorld(new Vec3(0, this.reach * share, 0)));
  }

  /** The camera his arms are drawn with: the eyes' own, through his arms' narrower lens. */
  armsCamera(): PerspectiveCamera {
    const arms = this.camera.clone() as PerspectiveCamera;
    arms.fov = this.model.armsFov?.() ?? LENS;
    arms.updateProjectionMatrix();
    arms.updateMatrixWorld(true);
    return arms;
  }

  /** Whether a two-hander's head faces the foe as the strike held is about to be let go. */
  private readFacing(t: number): void {
    const { cast } = this;
    // (the weapon as drawn: it is rolled in the palm to follow each blow)
    const drawn = this.grips.right?.children.find(({ name }) => name === this.motion.weapon);
    if (!this.motion.twoHanded || !drawn || !cast || cast.strike === 'poke') return;
    if (cast.let !== undefined || Math.abs(cast.t - (cast.hold - STEP)) > STEP / 2) return;
    const way = (x: number, y: number, z: number): Point3 => {
      const { x: right, y: up, z: ahead } = new Vec3(x, y, z).transformDirection(drawn.matrixWorld);
      return [right, up, ahead];
    };
    // (a weapon runs along its Y and strikes along its X)
    const turned = turnedFrom(way(0, 1, 0), way(1, 0, 0), [0, 0, 1]);
    this.power.push(`${cast.strike}: held with its head ${turned.toFixed(0)}° from the foe`);
    const said = facingFault(cast.strike, turned);
    if (said) this.faults.push({ at: t, said });
  }

  private step(t: number): void {
    if (this.motion.strikeBody?.travel) this.model.root.position.set(0, 0, 0);
    const due = this.motion.strikes?.find(([at]) => Math.abs(at - t) < STEP / 2);
    if (due) this.cast = { strike: this.madeOf(due[1]), hold: due[2], pulled: due[3] ?? PULLED, t: 0 };
    const held = this.cast && this.actionOf(this.cast);
    if (!held) this.cast = null;
    const tapped = this.chain?.at(t - this.motion.taps![0]);
    const fangs = this.fangsAt(t) ?? this.spinAt(t) ?? this.rampageAt(t);
    const [start, duration] = this.motion.punch ?? [0, 0];
    const action: ActionState | null = t >= start && t < start + duration
      ? { name: 'punch', hand: -1, t: (t - start) / duration }
      : fangs?.action ?? held ?? tapped?.action ?? this.blocking(t);
    const up = this.cast?.strike === 'overhead' ? LOOKS_UP : 0;
    this.pitch += Math.max(-LOOK_SPEED * STEP, Math.min(LOOK_SPEED * STEP, up - this.pitch));
    this.animate(action);
    this.overhead = action?.cleave?.move.cut === 'overhead';
    stepInto(this.model.joints!, t, this.motion.strikeBody);
    this.axeGrip?.pose(tapped ? 2 * tapped.cut + tapped.beat : undefined);
    this.beat = fangs ? fangs.beat
      : tapped ? tapped.beat : this.cast?.let === undefined ? 0 : action?.cleave?.stroke?.beat ?? 2;
    if (this.eyes) this.read(t);
    else this.readTrunk(t);
    this.readShield(t);
    this.readFacing(t);
    const struck = tapped ? `cut ${tapped.cut + 1}` : this.cast?.let === undefined ? undefined : this.cast.strike;
    // (a thrust goes along its own line: how far it is wound up and carried on isn't an angle round him)
    if (this.eyes) this.readForearms(t, struck);
    if (!this.eyes && struck !== 'poke') this.readPower(t, struck);
  }

  /** Steel Tempest held: sped up into over its first fifth of a second, as the skill does. */
  private spinAt(t: number): { action: ActionState; beat: number } | null {
    const [from, to, speed] = this.motion.spin ?? [0, 0, 0];
    if (t < from || t >= to) return null;
    const since = t - from;
    const turn = speed * (since < SPINS_UP ? since * since / (2 * SPINS_UP) : since - SPINS_UP / 2);
    // (each half turn is a blow of its own)
    return { action: { name: 'spin', t: 1, turn }, beat: 0.5 + (turn / Math.PI) % 1 };
  }

  /** Rampage held: a blow every `RAMPAGE.pace`, each landing halfway through its own. */
  private rampageAt(t: number): { action: ActionState; beat: number } | null {
    const [from, to] = this.motion.rampage ?? [0, 0];
    if (t < from || t >= to) return null;
    const blows = (t - from) / RAMPAGE.pace;
    return { action: { name: 'rampage', t: 1, beat: blows }, beat: 0.5 + (blows % 1) };
  }

  /** Twin Fangs under way: how his model is told of it, and its beat, over again for the second blow. */
  private fangsAt(t: number): { action: ActionState; beat: number } | null {
    const all = FANGS.lunge + FANGS.hold;
    const from = this.motion.fangs?.find((at) => t >= at && t < at + all);
    if (from === undefined) return null;
    const since = t - from;
    const second = FANGS.first + FANGS.apart;
    const beat = since < FANGS.first + FANGS.apart / 2 ? since / FANGS.first : 1 + (since - second) / FANGS.first;
    return { action: { name: 'flurry', t: since / all }, beat };
  }

  /** His shield raised, eased up and down as the game does; none once it's down. */
  private blocking(t: number): ActionState | null {
    const up = this.motion.block?.some(([from, to]) => t >= from && t < to);
    this.raised = Math.max(0, Math.min(1, this.raised + (up ? STEP : -STEP) / RAISES));
    return up ? { name: 'block', t: this.raised } : null;
  }

  /** Each forearm's turn, its most said as its blow ends. */
  private readForearms(t: number, struck?: string): void {
    if (struck !== this.turnedIn) this.forearmsRead();
    this.turnedIn = struck;
    if (!struck) return;
    const joints = this.model.joints!;
    const angles = measureBody(joints, { L: drawnHand(joints.handL), R: drawnHand(joints.handR) });
    for (const hand of HANDS) {
      const turn = angles[hand === 'right' ? 'forearmR.pronation' : 'forearmL.pronation'];
      const holds = !!this.grips[hand] || (hand === 'left' && !!this.motion.twoHanded);
      if (holds) this.forearms[hand].step(t, turn, ROM['forearm.pronation'], this.beat);
    }
  }

  private forearmsRead(): void {
    for (const hand of HANDS) {
      const found = this.forearms[hand].take();
      if (found) this.faults.push({ at: found.at, said: `${this.turnedIn}: ${hand} ${found.said}` });
    }
  }

  /** The step kept with its blow's, the last blow read as the next begins. */
  private readPower(t: number, struck?: string): void {
    if (struck !== this.blowOf) this.blowRead(t);
    this.blowOf = struck;
    if (!struck) return;
    const { hips, chest, ankleL, ankleR } = this.model.joints!;
    const middle = chest.getWorldPosition(new Vec3());
    const world = this.grips.right!.localToWorld(new Vec3(0, this.reach, 0));
    if (this.motion.strikeBody?.weapon) this.find(t, this.headFlow.step([world.x, world.y, world.z], this.beat));
    const head = world.clone().sub(middle);
    const facing = new Vec3(0, 0, 1).applyQuaternion(hips.getWorldQuaternion(new Quat()));
    const turned = Math.atan2(facing.x, facing.z) / RAD;
    const forward = new Vec3(0, 0, 1).applyQuaternion(chest.getWorldQuaternion(new Quat()));
    const toe = (ankle: Node) => ankle.localToWorld(new Vec3(0, -0.081, 0.16)).toArray();
    const walking = this.motion.strikeBody?.boots;
    const butt = this.grips.right!.localToWorld(new Vec3()).sub(middle);
    const drawn = this.axeGrip?.axe;
    const edge = drawn && new Vec3(1, 0, 0).transformDirection(drawn.matrixWorld);
    this.blow.push({
      at: t, beat: this.beat, head: [head.x, head.y, head.z], world: [world.x, world.y, world.z],
      grip: [butt.x, butt.y, butt.z], hips: turned, round: this.roundNow(world),
      chest: [Math.atan2(forward.x, forward.z) / RAD, Math.atan2(-forward.y, Math.hypot(forward.x, forward.z)) / RAD],
      pelvis: walking ? hips.getWorldPosition(new Vec3()).toArray() : undefined,
      feet: walking ? [toe(ankleL), toe(ankleR)] : undefined,
      edge: edge && [edge.x, edge.y, edge.z],
    });
  }

  /** Where the head is on its way round him, in a Power Strike from the side. */
  private roundNow(head: Vec3): Tip | undefined {
    const { cast } = this;
    if (!cast?.brace || cast.brace.held < BRACE.peak || !sweepsRound(cast.strike)) return undefined;
    const hand = this.style === 'dual' && cast.strike === 'left' ? this.along('left', [1])[0] : head;
    return { beat: this.beat, round: Math.atan2(hand.x, hand.z) / RAD, out: Math.hypot(hand.x, hand.z), high: hand.y };
  }

  private blowRead(t: number): void {
    const steps = this.blow;
    const power = powerOf(steps);
    this.blow = [];
    if (!power) return;
    this.blows.push({ name: this.blowOf!, steps });
    if (steps.every(({ round }) => round)) {
      const tips = steps.map(({ round, beat }) =>
        `${beat.toFixed(2)}: ${round!.round.toFixed(0)}° ${round!.out.toFixed(1)} m h${round!.high.toFixed(1)}`);
      this.power.push(`${this.blowOf}: its tip ${tips.join(' | ')}`);
      for (const fault of roundFaults(steps.map(({ round }) => round!)))
        this.find(t, `the ${this.blowOf} cut: ${fault}`);
      return;
    }
    const arc = arcOf(steps);
    if (this.motion.strikeBody?.fromChest && arc) {
      const stepAcross = !!this.motion.strikeBody.boots && this.blows.length === 2;
      this.find(t, driveFault(steps, arc.tilt < 55, stepAcross), `${this.blowOf} `);
    }
    const flown = arc ? `, its arc bent ${arc.bent.toFixed(0)}°, tilted ${arc.tilt.toFixed(0)}°` : '';
    this.power.push(`${this.blowOf}: ${powerLine(power)}${flown}`);
    if (this.motion.twoHanded && arc) this.find(t, arcFault(arc) ?? undefined, `${this.blowOf} `);
    if (this.motion.twoHanded) for (const fault of powerFaults(power)) this.find(t, fault, `${this.blowOf} `);
  }

  /** How far up its haft the weapon's striking part is (m). */
  private get reach(): number {
    const { tip } = this.model;
    return tip ? tip.position.length() + (this.axeGrip?.axe.position.y ?? 0) : ALONG;
  }

  /** The weapon through his own shield, and the shield over what he looks at. */
  private readShield(t: number): void {
    if (!this.motion.shield || !this.grips.right) return;
    const shield = this.model.root.getObjectByName('shield')!;
    const [butt, point] =
      [0, this.reach].map((up) => shield.worldToLocal(this.grips.right!.localToWorld(new Vec3(0, up, 0))));
    this.find(t, this.passed.step(butt.toArray(), point.toArray()));
    if (!this.eyes || this.cast || this.beat) return;
    const lens = this.armsCamera();
    const rim = Array.from({ length: RIM }, (_, k) => {
      const round = (k / RIM) * 2 * Math.PI;
      const at = shield.localToWorld(new Vec3(Math.cos(round) * SHIELD_ROUND, Math.sin(round) * SHIELD_ROUND, 0));
      const { x, y, z } = at.project(lens);
      return [x, y, z] as [number, number, number];
    });
    this.covers.step(t, rim, this.raised > 0.95 ? 'raised' : this.raised === 0 ? 'idle' : undefined);
  }

  /** The strike a file's word means with what he holds: `low` a thrust for swords, an upswing for the rest. */
  private madeOf(said: string): Strike {
    const { weapon, offWeapon } = this.motion;
    return said === 'low' ? lowStrike(weapon ?? null, offWeapon ?? null) : said as Strike;
  }

  /** What his model is handed as `cast` moves on a step, none once it's over. */
  private actionOf(cast: Cast): ActionState | null {
    cast.t += STEP;
    const { strike } = cast;
    const pace = paceOf(this.motion.weapon ?? null);
    if (cast.let !== undefined) {
      cast.let += STEP;
      const { wind, out } = STRIKES[strike];
      return cast.let > (wind + out) * pace ? null : this.struck(cast, pace);
    }
    const from = STRIKES.right.takes * TAP.wind;
    if (cast.t < from) return this.pressed(cast.t);
    cast.brace ??= bracing('right', pace);
    const { brace } = cast;
    brace.held += STEP;
    brace.since += STEP;
    const wanted = this.wanted(cast, brace);
    if (wanted) {
      brace.chosen = true;
      brace.pulled = brace.held >= cast.pulled ? strike : undefined;
      if (brace.strike !== wanted) Object.assign(brace, { strike: wanted, since: 0, changed: true });
    }
    if (cast.t >= cast.hold && brace.strike === strike && brace.chosen && brace.since >= settling(brace)) {
      // (from the beat he waited at, as `Player.letStrike` has it)
      cast.let = STRIKES[strike].beat * STRIKES[strike].wind * pace;
      return this.struck(cast, pace);
    }
    if (brace.held < BRACE.tap) return this.pressed(from);
    brace.shown = true;
    return this.shown({ style: this.style, cut: 'hew', side: 1 }, from, TAP.wind, TAP.end, brace);
  }

  /** The strike his hold is for so far: the one pulled for, the low one once he has waited long enough for a pull. */
  private wanted({ strike, pulled }: Cast, brace: Brace): Strike | undefined {
    const low = this.madeOf('low');
    if (strike !== low && brace.held >= pulled) return strike;
    return brace.held >= BRACE.unasked ? low : undefined;
  }

  /** A press that may still turn out a tap: a pair's shows nothing through his eyes. */
  private pressed(t: number): ActionState {
    const move: CleaveMove = { style: this.style, cut: 'hew', side: 1 };
    if (this.style !== 'dual' || !this.eyes) return this.shown(move, t, TAP.wind, TAP.end);
    return { name: 'swing', t: t / TAP.wind / 2, cutBeat: t / TAP.wind, hand: 1, undecided: true };
  }

  private struck({ strike, brace, let: since }: Cast, pace: number): ActionState {
    const { wind, out } = STRIKES[strike];
    const move: CleaveMove = {
      style: this.style, cut: strike === 'overhead' ? 'overhead' : 'hew', side: strike === 'left' ? -1 : 1,
      strike, power: heldPower(brace!.held),
    };
    const fireAt = wind * pace;
    const dur = (wind + out) * pace;
    const action = this.shown(move, since!, fireAt, dur);
    // (held till it is a Power Strike, one from the side goes round through them all)
    if (brace!.held >= BRACE.peak && sweepsRound(strike)) {
      move.peak = true;
      action.cleave!.across = powerSweep(strike, since! - fireAt, fireAt * (1 - STRIKES[strike].beat), pace);
      return action;
    }
    if (this.style !== 'dual' && this.motion.foes?.length !== 0 && since! >= fireAt) {
      const clock = { t: since!, dur, fireAt };
      checkedInBody(action.cleave!, clock, gearOf(this.motion), { run: 0, chop: strike === 'overhead' });
    }
    return action;
  }

  private shown(move: CleaveMove, t: number, wind: number, end: number, brace?: Brace): ActionState {
    const cleave = cleaveBeat(move, t, wind, end, 0, 0);
    cleave.stroke = new SwordStroke(wind, end - wind, GAP).at(t, false, chainLink(move));
    cleave.chained = true;
    cleave.brace = brace;
    cleave.bodies = [];
    cleave.room = 1;
    return { name: 'swing', t: cleave.beat / 2, cleave, hand: move.side };
  }

  private animate(action: ActionState | null): void {
    this.clock += STEP;
    this.camera.position.set(0, 1.75, 0);
    this.camera.rotation.set(this.pitch * RAD, Math.PI, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);
    const { guard } = this.motion;
    // (a strike let go is stepped into in play: his hips are his legs' then)
    const move = this.cast?.let === undefined ? 0 : this.motion.steps ?? 0;
    this.model.animate({ t: this.clock, dt: STEP, phase: 0, move, action, hit: 0, dead: -1, swordDraw: 1, guard });
    this.model.finishPose?.();
    this.model.root.updateMatrixWorld(true);
    viewArms(this.model, this.eyes, this.camera, false, 0);
    this.model.root.updateMatrixWorld(true);
  }

  /** What's wrong with this step as his eyes have it. */
  private read(t: number): void {
    const lens = this.armsCamera();
    for (const hand of ['right', 'left'] as const) {
      this.readJump(hand, lens, t);
      this.readWrist(hand, lens, t);
      this.readSleeve(hand, lens, t);
    }
  }

  private find(at: number, fault: string | undefined, whose = ''): void {
    if (fault) this.faults.push({ at, said: whose + fault });
  }

  private readTrunk(t: number): void {
    const turn = this.model.joints!.chest.getWorldQuaternion(new Quat());
    if (this.chest) {
      const by = this.chest.angleTo(turn) / RAD;
      this.find(t, this.trunk.step(by, this.beat));
      this.find(t, this.flow.step(by, this.beat));
    }
    this.chest = turn;
  }

  private readJump(hand: Hand, lens: PerspectiveCamera, t: number): void {
    const grip = this.grips[hand];
    if (!grip) return;
    const { x, y } = grip.localToWorld(new Vec3(0, ALONG, 0)).project(lens);
    this.find(t, this.ways[hand].step([x, y], this.beat), `${hand} `);
  }

  /** An upper arm seen across the view, said as it comes there. */
  private readSleeve(hand: Hand, lens: PerspectiveCamera, t: number): void {
    const { shoulderR, elbowR, shoulderL, elbowL } = this.model.joints!;
    const [shoulder, elbow] = (hand === 'right' ? [shoulderR, elbowR] : [shoulderL, elbowL])
      .map((joint) => joint.getWorldPosition(new Vec3()).applyMatrix4(lens.matrixWorldInverse));
    const share = this.cast ?? this.chain ? sleeveShare(shoulder, elbow, lens) : 0;
    const across = share > COVERS;
    if (share > FLASHES) this.find(t, `${hand} sleeve flashes across his eyes (${share.toFixed(1)} of the view)`);
    this.sleeved[hand] = across ? this.sleeved[hand] + 1 : 0;
    if (this.sleeved[hand] === PASSES + 1) this.find(t, `${hand} sleeve across his eyes`);
  }

  private readWrist(hand: Hand, lens: PerspectiveCamera, t: number): void {
    const joint = this.model.joints![hand === 'right' ? 'handR' : 'handL'];
    const seen = joint.getWorldPosition(new Vec3()).project(lens).y > -1;
    if (!(this.cast ?? this.chain) || !seen) return;
    const drawn = drawnHand(joint);
    const turn = joint.quaternion.clone();
    if (drawn !== joint) turn.multiply(drawn.quaternion);
    const { flexion, radial } = wristAngles(turn, hand === 'left');
    this.find(t, wristFault(flexion, radial, this.beat), `${hand} `);
  }
}

function styleOf({ weapon, offWeapon, shield, twoHanded }: Motion): Style {
  if (twoHanded) return weapon!.toLowerCase() as Style;
  if (offWeapon) return 'dual';
  return shield ? 'shield' : 'single';
}

function gearOf({ weapon, offWeapon, shield, twoHanded }: Motion): Gear {
  return {
    weapon: weapon ?? null, twoHanded: !!twoHanded, shield: !!shield, offWeapon: offWeapon ?? null,
    helm: false, chest: true, hands: true, rarity: {},
  };
}
