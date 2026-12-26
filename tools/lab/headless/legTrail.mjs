// How each beat of a folk figure's round moves its joints (`BeatJumps`, `lab scholarday --legs`), and the frames round
// each jump of its legs (`lab scholarday --trail`): its knees and hips, where its root
// is, what its feet do and how much of the sat pose it's in, so a snap is read by what changed the frame it came.

import { CoatCover } from '../page/coatCover.ts';
import { CoatHang } from './coatHang.mjs';
import { HandRests } from './handRests.mjs';

/** a knee's or a hip's turn in a frame past which it's a jump (deg), and how fast his hips' speed may change
 *  (m/s a second) */
const JUMP = 12;
const HIPS_JUMP = 20;
/** how far a foot of his slides along the floor in one go before it's said (m) */
const SLIDE_SAID = 0.1;
/** how deep a shoe of his stands in the floor before it's said (m) */
const SUNK_SAID = 0.015;
/** how far apart his feet are before it's said (m) */
const APART_SAID = 0.55;
/** how far a boot or a shoe of his comes out through his coat before it's said (m): what's judged of it */
const OUT_SAID = 0.004;
/** how far down he is (`act.sit`) as his coat takes its sat shape */
const NEARLY_SAT = 0.85;
/** a frame (s) */
const FRAME_S = 1 / 60;
/** the frames said before a jump and after it */
const BEFORE = 4;
const AFTER = 3;
/** how high over the floor his ankle is with his shoe on it, at most (m: 8 cm flat) */
const ON_FLOOR = 0.088;
/** how fast a foot of his goes at the most as he sits down or gets up (m/s): his steps on even frames go at 2.1 */
const FOOT_FASTEST = 2.6;
/** the most jumps said a beat of a round (said a round, uneven frames' first beat took them all) */
const JUMPS_SAID = 3;

const degrees = (radians) => (radians * 180) / Math.PI;

/** How far each of his feet has slid along the floor since it came down. */
class FloorSlides {
  constructor(scholar) {
    this.root = scholar.root;
    this.feet = ['ankleL', 'ankleR'].map((name) => {
      const joint = scholar.root.getObjectByName(`scholar ${name}`);
      return { joint, at: null, slid: 0 };
    });
  }

  /** Read afresh from here. */
  start() {
    for (const foot of this.feet) Object.assign(foot, { at: null, slid: 0 });
  }

  /** The frame just stepped: each foot's slide so far (m), what its ankle went along the floor while low over it. */
  read() {
    const floor = this.root.getWorldPosition(this.root.position.clone()).y;
    return this.feet.map((foot) => {
      const at = foot.joint.getWorldPosition(this.root.position.clone());
      const down = at.y - floor < ON_FLOOR;
      foot.slid = down && foot.at ? foot.slid + Math.hypot(at.x - foot.at.x, at.z - foot.at.z) : 0;
      foot.at = down ? at : null;
      return foot.slid;
    });
  }
}

/** How deep each of his shoes stands in the floor, read by its own vertices, and how far apart his ankles are. */
export class FeetOnFloor {
  constructor(scholar) {
    this.root = scholar.root;
    this.ankles = ['ankleL', 'ankleR'].map((name) => scholar.root.getObjectByName(`scholar ${name}`));
    scholar.root.updateMatrixWorld(true);
    this.shoes = this.ankles.map((ankle) => soleOf(ankle));
    if (scholar.act.sit < 1) throw new Error('his feet are read against where they stand as he sits: sit him first');
    this.act = scholar.act;
    this.sat = this.placesInRoot();
  }

  /** Where each ankle is in his root's frame. */
  placesInRoot() {
    return this.ankles.map((ankle) => this.root.worldToLocal(ankle.getWorldPosition(this.root.position.clone())));
  }

  /** How far each foot is over the floor from where his sat pose has it, sat or nearly (m; 0 on his feet): his coat
   *  covers his boots there, and one left behind came out of its back. */
  offSat() {
    if (this.act.sit < NEARLY_SAT) return [0, 0];
    return this.placesInRoot().map((at, i) => Math.hypot(at.x - this.sat[i].x, at.z - this.sat[i].z));
  }

  /** The frame just stepped: each shoe's lowest point under the floor (m, 0 over it). */
  sunk() {
    const floor = this.root.getWorldPosition(this.root.position.clone()).y;
    return this.ankles.map((ankle, i) => {
      let lowest = Infinity;
      for (const point of this.shoes[i]) lowest = Math.min(lowest, ankle.localToWorld(point.clone()).y);
      return Math.max(0, floor - lowest);
    });
  }

  /** How far apart his ankles are over the floor (m). */
  apart() {
    const [left, right] = this.ankles.map((ankle) => ankle.getWorldPosition(this.root.position.clone()));
    return Math.hypot(left.x - right.x, left.z - right.z);
  }
}

/** How fast each of his feet goes past him between his feet and his seat, sitting down or getting up. */
class FeetSpeed {
  constructor(scholar, floor) {
    this.act = scholar.act;
    this.floor = floor;
    this.start();
  }

  /** Read afresh from here. */
  start() {
    this.was = null;
  }

  /** The frame just stepped, `dt` long (s): each foot's speed (m/s), 0 sat or on his feet. */
  read(dt) {
    const { was } = this;
    this.was = this.floor.placesInRoot();
    const between = this.act.sit > 0 && this.act.sit < 1;
    return this.was.map((at, i) => (was && between ? at.distanceTo(was[i]) / dt : 0));
  }
}

/** the most a shoe of his may stand in the floor, and slide along it in one go as it stands on it, the most a boot of
 *  his may stand out through his coat and the coat's cord lie off its hem (m), the fastest that hem may go, and a
 *  foot of his as he sits down or gets up (m/s), and the farthest the coat may stand out to a side of his hips past his
 *  waist, on his feet (m) */
const FEET_MOST = { sunk: 0.01, slid: 0.08, out: 0.004, speed: 3, off: 0.012, step: FOOT_FASTEST, flare: 0.04 };

/** His feet, his coat and his hands through a followed round: the deepest a shoe went in the floor, the farthest one
 *  was dragged, the farthest a boot came out through his coat, how the coat hung, and what his hands bore on as he sat
 *  and rose. */
export class FeetWatch {
  constructor(scholar, rounds) {
    this.scholar = scholar;
    this.rounds = rounds;
    this.floor = new FeetOnFloor(scholar);
    this.slides = new FloorSlides(scholar);
    this.speeds = new FeetSpeed(scholar, this.floor);
    this.coat = new CoatCover(scholar);
    this.hang = new CoatHang(scholar);
    this.hands = new HandRests(scholar, rounds);
    this.start();
  }

  /** Read afresh from here. */
  start() {
    this.worst = Object.fromEntries(Object.keys(FEET_MOST).map((kind) => [kind, { value: 0, at: '' }]));
    this.slides.start();
    this.speeds.start();
    this.hang.start();
    this.hands.start();
  }

  /** The frame just stepped, `dt` long (s). */
  read(dt) {
    this.note('sunk', this.floor.sunk());
    this.note('slid', this.slides.read());
    this.note('step', this.speeds.read(dt));
    this.note('out', this.coat.out());
    const { speed, off, flare, at } = this.hang.read(dt);
    this.keep('speed', speed, `his coat, ${at}`);
    this.keep('off', off, 'his coat');
    this.keep('flare', flare, 'his coat');
    this.hands.read(dt);
  }

  note(kind, [left, right]) {
    this.keep(kind, Math.max(left, right), `his ${left > right ? 'left' : 'right'} shoe`);
  }

  /** `value` of `what`, kept if it's the worst of its kind. */
  keep(kind, value, what) {
    if (value <= this.worst[kind].value) return;
    this.worst[kind] = { value, at: `${what}, ${this.rounds.doing} (sit ${this.scholar.act.sit.toFixed(2)})` };
  }

  /** The round in four lines. */
  line() {
    const kinds = ['sunk', 'slid', 'out', 'off', 'flare'];
    const [sunk, slid, out, off, flare] = kinds.map((kind) => (this.worst[kind].value * 100).toFixed(1));
    return `  his shoes ${sunk} cm in the floor at most, dragged ${slid} cm, his boots ${out} cm out of his coat\n`
      + `  a foot at ${this.worst.step.value.toFixed(1)} m/s at most as he sits down or gets up\n`
      + `  his coat's hem at ${this.worst.speed.value.toFixed(1)} m/s at most, its cord ${off} cm off it, `
      + `${flare} cm wider aside at his hips than his waist\n`
      + this.hands.line();
  }

  /** What's wrong with them in the round `name`. */
  problems(name) {
    const over = [
      ['sunk', 'cm in the floor', 100],
      ['slid', 'cm along the floor in one go, standing on it', 100],
      ['out', 'cm out through his coat', 100],
      ['off', 'cm between its hem and the cord', 100],
      ['flare', 'cm out round his hips past his waist', 100],
      ['speed', 'm/s at its hem', 1],
      ['step', 'm/s as it steps', 1],
    ].filter(([kind]) => this.worst[kind].value > FEET_MOST[kind]);
    const said = over.map(([kind, what, times]) => {
      const { value, at } = this.worst[kind];
      return `${name}: ${at} ${(value * times).toFixed(1)} ${what} (at most ${+(FEET_MOST[kind] * times).toFixed(1)})`;
    });
    return [...said, ...this.hands.problems(name)];
  }
}

/** The points of the shoe on `ankle` that can be its lowest as it tips (the ankle's frame): its lowest vertex seen
 *  from each of a fan of ways, tipped up to 60 degrees each way. */
function soleOf(ankle) {
  const points = [];
  ankle.traverse((part) => {
    const at = part.geometry?.attributes.position;
    if (!at) return;
    for (let i = 0; i < at.count; i++) {
      const point = ankle.position.clone().set(at.getX(i), at.getY(i), at.getZ(i));
      points.push(ankle.worldToLocal(part.localToWorld(point)));
    }
  });
  if (!points.length) throw new Error(`no shoe is on ${ankle.name}`);
  const ways = [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60].map((tip) => (tip * Math.PI) / 180);
  const lowest = (height) => points.reduce((low, point) => (height(point) < height(low) ? point : low));
  return new Set(ways.flatMap((tip) => [
    lowest((point) => point.y * Math.cos(tip) + point.z * Math.sin(tip)),
    lowest((point) => point.y * Math.cos(tip) + point.x * Math.sin(tip)),
  ]));
}

/** The worst of each beat of a round: the most a joint of his turned in a frame and changed its turning, and the most
 *  his hips' speed changed, as `lab scholar` reads them, how far a foot of his slid along the floor in one go and how
 *  deep it stood in it, and how far apart his feet came. */
export class BeatJumps {
  constructor(scholar, rounds, joints) {
    this.rounds = rounds;
    this.joints = joints;
    this.hips = scholar.root.getObjectByName('scholar hips');
    this.act = scholar.act;
    this.beats = new Map();
    this.was = null;
    this.slides = new FloorSlides(scholar);
    this.floor = new FeetOnFloor(scholar);
    this.coat = new CoatCover(scholar);
    this.hang = new CoatHang(scholar);
  }

  /** The frame just stepped, `dt` long (s). */
  read(dt) {
    const { was, joints } = this;
    const turns = joints.map((joint) => joint.quaternion.clone());
    const at = this.hips.getWorldPosition(this.hips.position.clone());
    const now = { turns, at, dt, speed: null, spins: null };
    if (was) {
      now.speed = at.clone().sub(was.at).divideScalar(dt);
      now.spins = turns.map((turn, i) => this.spin(was.turns[i], turn, dt));
      this.note('slid', this.slides.read());
      this.note('sunk', this.floor.sunk());
      this.note('apart', [this.floor.apart()]);
      this.note('off', this.floor.offSat());
      this.note('out', this.coat.out());
      const hung = this.hang.read(dt);
      this.hemAt = hung.at;
      this.note('hem', [hung.speed]);
      this.note('turn', turns.map((turn, i) => degrees(was.turns[i].angleTo(turn))));
    }
    if (was?.speed) {
      const between = (dt + was.dt) / 2;
      this.note('hips', [now.speed.distanceTo(was.speed) / between]);
      this.note('turning', now.spins.map((spin, i) => degrees(spin.distanceTo(was.spins[i]) / between)));
    }
    this.was = now;
  }

  /** How a joint turned from `from` to `to` in `dt` (rad/s about each axis). */
  spin(from, to, dt) {
    const turn = from.clone().invert().multiply(to);
    const sign = turn.w < 0 ? -1 : 1;
    const angle = 2 * Math.acos(Math.min(1, turn.w * sign));
    const sin = Math.sqrt(Math.max(0, 1 - turn.w * turn.w));
    const share = sin > 1e-6 ? (sign * angle) / sin / dt : 0;
    return this.hips.position.clone().set(turn.x, turn.y, turn.z).multiplyScalar(share);
  }

  /** `kind`'s readings this frame, the worst of the beat's kept. */
  note(kind, readings) {
    const { doing } = this.rounds;
    if (!this.beats.has(doing)) this.beats.set(doing, {});
    const beat = this.beats.get(doing);
    const doingIt = `sit ${this.act.sit.toFixed(2)} walk ${this.act.walk.toFixed(2)}`;
    readings.forEach((value, i) => {
      if (value <= (beat[kind]?.value ?? 0)) return;
      beat[kind] = { value, at: `${this.partOf(kind, i)}${doingIt}` };
    });
  }

  /** What the `i`th reading of `kind` is of. */
  partOf(kind, i) {
    if (kind === 'hips' || kind === 'apart') return '';
    if (kind === 'hem') return `its ${this.hemAt} `;
    if (kind === 'out') return `${['left', 'right'][i]} foot, ${this.coat.at[i]}, `;
    if (['slid', 'sunk', 'off'].includes(kind)) return `${['left', 'right'][i]} foot `;
    return `${this.joints[i].name.replace('scholar ', '')} `;
  }

  /** The beats read since the last taking, a line each. */
  take() {
    const said = ({ value, at } = { value: 0, at: '' }, digits = 1, times = 1) => {
      return `${(value * times).toFixed(digits)} (${at})`;
    };
    const lines = [...this.beats].map(([doing, beat]) => [
      `  ${doing}: ${said(beat.turn)} deg a frame, turning by ${said(beat.turning, 0)} deg/s a second,`,
      `hips by ${said(beat.hips)} m/s a second, a foot sliding ${said(beat.slid, 1, 100)} cm,`,
      `${said(beat.sunk, 1, 100)} cm in the floor, his feet ${said(beat.apart, 0, 100)} cm apart,`,
      `${said(beat.off, 0, 100)} cm off his sat pose,`,
      `a boot ${said(beat.out, 1, 100)} cm out of his coat, his hem at ${said(beat.hem)} m/s`,
    ].join(' '));
    this.beats.clear();
    return lines;
  }
}

/** Reads `scholar`'s legs each frame, and keeps what stood round each jump. */
export class LegTrail {
  constructor(scholar, rounds) {
    this.scholar = scholar;
    this.rounds = rounds;
    this.joints = ['thighL', 'kneeL', 'thighR', 'kneeR'].map((name) => scholar.root.getObjectByName(`scholar ${name}`));
    this.hips = scholar.root.getObjectByName('scholar hips');
    this.slides = new FloorSlides(scholar);
    this.floor = new FeetOnFloor(scholar);
    this.coat = new CoatCover(scholar);
    this.frame = 0;
    this.kept = [];
    this.lines = [];
    this.after = 0;
    /** how many were said of each beat */
    this.jumps = new Map();
  }

  /** The frame just stepped, `dt` long (s). */
  read(dt = FRAME_S) {
    const { joints, scholar, rounds, kept } = this;
    this.frame++;
    const now = joints.map((joint) => joint.quaternion.clone());
    const turned = this.was ? Math.max(...now.map((turn, i) => degrees(turn.angleTo(this.was[i])))) : 0;
    this.was = now;
    const hips = this.hipsJump(dt);
    const slid = Math.max(...this.slides.read());
    const sunk = Math.max(...this.floor.sunk());
    const apart = this.floor.apart();
    const outs = this.coat.out();
    const out = Math.max(...outs);
    const feet = [slid, sunk, apart, out].map((far) => (far * 100).toFixed(1));
    const where = out > 0 ? ` (${['left', 'right'][outs.indexOf(out)]}, ${this.coat.at[outs.indexOf(out)]})` : '';
    kept.push(`${this.said(rounds.doing, scholar)}; slid ${feet[0]} cm, ${feet[1]} in the floor, ${feet[2]} apart,`
      + ` ${feet[3]} out of his coat${where}; ${(dt * 1000).toFixed(0)} ms`);
    if (kept.length > BEFORE + 1) kept.shift();
    if (this.after > 0) {
      this.lines.push(kept[kept.length - 1]);
      this.after--;
    } else if ((this.jumps.get(rounds.doing) ?? 0) < JUMPS_SAID && (turned > (JUMP * dt) / FRAME_S || hips > HIPS_JUMP
      || slid > SLIDE_SAID || sunk > SUNK_SAID || apart > APART_SAID || out > OUT_SAID)) {
      const jump = `  a jump of ${turned.toFixed(0)} deg, his hips' speed by ${hips.toFixed(0)} m/s a second:`;
      this.lines.push(jump, ...kept);
      this.after = AFTER;
      this.jumps.set(rounds.doing, (this.jumps.get(rounds.doing) ?? 0) + 1);
    }
  }

  /** How fast his hips' speed changed this frame (m/s a second). */
  hipsJump(dt) {
    const at = this.hips.getWorldPosition(this.hips.position.clone());
    const speed = this.hipsAt ? at.clone().sub(this.hipsAt).divideScalar(dt) : null;
    const change = speed && this.speed ? speed.distanceTo(this.speed) / ((dt + this.dt) / 2) : 0;
    this.dt = dt;
    this.hipsAt = at;
    this.speed = speed;
    return change;
  }

  /** The frame in a line. */
  said(doing, { act, root, gait }) {
    const bends = this.joints.map((joint) => degrees(joint.rotation.x).toFixed(0).padStart(4)).join(' ');
    const at = [root.position.x, root.position.z, root.rotation.y].map((value) => value.toFixed(3)).join(', ');
    const high = (this.hipsAt.y * 100).toFixed(1);
    const feet = gait.legs.feet.map((foot) => this.footSaid(foot, root)).join(' | ');
    return `  ${this.frame} ${doing.slice(0, 18)} sit ${act.sit.toFixed(3)} walk ${act.walk.toFixed(2)}`
      + ` speed ${gait.speed.toFixed(2)}`
      + ` thigh, knee L R ${bends}; hips ${high} cm; at ${at}; feet ${feet}`;
  }

  /** What a foot does, and where it is from its root (cm: to its left, up, ahead). */
  footSaid(foot, root) {
    const away = root.worldToLocal(foot.P.clone());
    return `${foot.state} ${[away.x, away.y, away.z].map((far) => (far * 100).toFixed(0)).join(', ')}`;
  }

  /** What was kept since the last taking. */
  take() {
    this.jumps.clear();
    return this.lines.splice(0);
  }
}
