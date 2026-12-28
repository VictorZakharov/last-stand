// A round shield is strapped to the forearm that carries it: the arm lies along its back and never goes through it.
// The pose turns the hand (and the shield on it) for itself, and holds it steady in the world as the body leans
// (`LegIK.holdArms`), while the forearm goes with the body: leaning into a curve his arm came 13 cm out through the
// shield's face, and 2.5 running straight on (from the owner: "warrior arm clipping through shield when he's running").
// So once the arm is final, the shield gives way to it: it turns about the wrist, by no more than clears the arm
// (`strapShield`), and the hand goes on from the forearm to the grip on its back (`shieldGrip.ts`). Turned with the
// shield, the wrist went 11 deg past its range at a walk. And the arm is held out from a knee that comes up beside the
// shield (`ShieldOffLeg`).
import { type Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { damp, lerp } from '../../util.ts';

/** A place along the arm from the wrist up (m of the rig's), and how thick the arm is there, off its bones. */
type Round = readonly [along: number, thick: number];
/** The dressed arm as drawn, towards the shield: the forearm in its sleeve, and in its bracer with the fur at its elbow,
 *  from the wrist; the upper arm in its sleeve, and under a pauldron, from the elbow. */
const SLEEVE: readonly Round[] = [[0.03, 0.045], [0.09, 0.056], [0.18, 0.058], [0.25, 0.062]];
const BRACER: readonly Round[] = [[0.03, 0.078], [0.09, 0.082], [0.15, 0.084], [0.2, 0.08], [0.245, 0.098]];
const UPPER: readonly Round[] = [[0.02, 0.07], [0.1, 0.076], [0.2, 0.085]];
const PAULDRON: readonly Round[] = [[0.02, 0.07], [0.1, 0.076], [0.19, 0.12]];

/** The shield's back behind its middle and its round (its own units); how much further off the hand it is held over a
 *  bracer, which is thicker than the room behind it (the rig's units); over how much of an angle it begins to give (rad: at
 *  once, the shield's turning broke as the arm met it); and how far it slides off the hand for each radian it gives (turned
 *  alone, its far edge came 3 cm into his knee as he struck on the run). */
export const STRAP = { back: 0.015, round: 0.345, off: 0.023, eases: 0.12, slides: 0.05 };
/** The most the shield gives (rad). */
const GIVES_MOST = 1;

const _wrist = new Vec3(), _along = new Vec3(), _face = new Vec3(), _middle = new Vec3(), _axis = new Vec3();
const _elbow = new Vec3(), _upper = new Vec3(), _inPlane = new Vec3(), _at = new Vec3();
const _turn = new Quat(), _world = new Quat();

/** How thick the arm that carries it is off its bones, at its thickest where it lies along the shield (m of the rig's). */
export const thickest = ({ bracer }: Dressed): number => Math.max(...(bracer ? BRACER : SLEEVE).map(([, thick]) => thick));

/** How far something gives for what is `over` its room by so much: none well within it, all of it once past. */
export function strapGives(over: number, eases: number): number {
  if (over <= -eases) return 0;
  return over >= eases ? over : (over + eases) ** 2 / (4 * eases);
}

/** How thick a round of `thick` is where it meets a disc's plane, its middle `past` the disc's edge: less and less past
 *  it, and none once it misses it. */
export const overEdge = (thick: number, past: number): number =>
  (past <= 0 ? thick : past >= thick ? -Infinity : Math.sqrt(thick * thick - past * past));

/** What he wears on the arm that carries it: its bracer and glove, its pauldron. */
export interface Dressed { bracer: boolean; pauldron: boolean }

/** Turns the shield about `hand`'s wrist and slides it off a little (its place on the hand set anew each frame), so the
 *  arm from `shoulder` by `elbow`, as he is `dressed`, lies behind its back; `weight` 0..1 of it. */
export function strapShield(
  hand: Node, elbow: Node, shoulder: Node, shield: Node, dressed: Dressed, weight: number,
): void {
  if (weight <= 0) return;
  shield.updateWorldMatrix(true, false);
  hand.getWorldPosition(_wrist);
  const scale = _middle.setFromMatrixScale(hand.matrixWorld).x;
  _along.copy(elbow.getWorldPosition(_elbow)).sub(_wrist).normalize();
  _upper.copy(shoulder.getWorldPosition(_upper)).sub(_elbow).normalize();
  _face.set(0, 0, 1).transformDirection(shield.matrixWorld);
  _axis.crossVectors(_along, _face);
  if (_axis.lengthSq() < 1e-6) return;
  _axis.normalize();
  _inPlane.crossVectors(_face, _axis);
  _middle.setFromMatrixPosition(shield.matrixWorld).sub(_wrist).divideScalar(scale);
  const size = shield.scale.x;
  const room = _middle.dot(_face) - STRAP.back * size;
  let past = -Infinity;
  const fits = ([along, thick]: Round, from: Vec3 | null, way: Vec3): void => {
    _at.copy(way).multiplyScalar(along);
    if (from) _at.add(from);
    const out = _at.dot(_face), up = _at.dot(_inPlane);
    const edge = Math.hypot(up - _middle.dot(_inPlane), _at.dot(_axis) - _middle.dot(_axis)) - STRAP.round * size;
    const reach = overEdge(thick, edge);
    if (reach > -Infinity) past = Math.max(past, turnFor(out, up, room, reach, way.dot(_face), way.dot(_inPlane)));
  };
  for (const round of dressed.bracer ? BRACER : SLEEVE) fits(round, null, _along);
  _elbow.sub(_wrist).divideScalar(scale);
  for (const round of dressed.pauldron ? PAULDRON : UPPER) fits(round, _elbow, _upper);
  const give = Math.min(GIVES_MOST, strapGives(past, STRAP.eases)) * weight;
  if (give <= 0) return;
  // (about the axis as the hand has it: the shield hangs from the hand)
  _axis.applyQuaternion(hand.getWorldQuaternion(_world).invert());
  _turn.setFromAxisAngle(_axis, give);
  shield.position.applyQuaternion(_turn);
  shield.quaternion.premultiply(_turn);
  shield.translateZ(STRAP.slides * give);
  shield.updateWorldMatrix(false, true);
}

/** How far the shield turns (rad, less than 0 with room to spare) for a round of the arm `thick` across, `out` towards the
 *  shield and `up` along it from the wrist, to be no further out than `room`, the shield sliding out as it turns.
 *  `leads` and `runs`: how much of the arm's own way there is towards the shield, and along it: an arm that points at the
 *  shield, as he holds it up before him, meets it with its end, not its thickness. */
function turnFor(out: number, up: number, room: number, thick: number, leads: number, runs: number): number {
  const past = (turn: number, cos = Math.cos(turn), sin = Math.sin(turn)): number =>
    out * cos - up * sin + thick * Math.sqrt(Math.max(0, 1 - (leads * cos - runs * sin) ** 2)) - room - STRAP.slides * turn;
  const clear = past(0);
  // (what is behind the shield already is so by about this much of a turn; sought any closer, a round far behind it,
  // which no turn brings there, had it turn anywhere)
  if (clear <= 0) return clear / Math.max(0.05, up + STRAP.slides);
  let turn = 0;
  for (let pass = 0; pass < 4; pass++) {
    const falls = Math.max(0.05, out * Math.sin(turn) + up * Math.cos(turn) + STRAP.slides);
    turn = Math.max(0, Math.min(GIVES_MOST, turn + past(turn) / falls));
  }
  return turn;
}

/** His leg beside the shield as drawn, from the hip and from the knee down (a share of each bone, how thick it is there,
 *  m of the rig's: the cuff of his boot below the knee stands out furthest): what a knee that comes up as he strikes on
 *  the run meets it with. */
const THIGH: readonly Round[] = [[0.35, 0.115], [0.6, 0.105], [0.8, 0.098], [1, 0.095]];
const SHIN: readonly Round[] = [[0.1, 0.1], [0.25, 0.133], [0.38, 0.095], [0.55, 0.09], [0.7, 0.088], [0.9, 0.077]];
/** How many steps of the leg are read from one of those to the next: read at those alone, a buckler's rim went 2 cm into
 *  his shin between two. */
const BETWEEN = 4;
/** The arm held out from it: from how far off the leg it begins to (m), how far it is then
 *  kept off those rounds (m: a cuff, a strap stand out of them), how long it stays out (s: longer than two of his
 *  steps, so it is held out as he runs on and doesn't flap at each), how fast it then comes back in (a second), and the
 *  most it goes out (rad). */
const OFF_LEG = { eases: 0.05, clear: 0.01, stays: 0.9, back: 3, most: 0.35 };

const _hip = new Vec3(), _knee = new Vec3(), _shoulder = new Vec3(), _deepest = new Vec3();

/** How far his leg from `hip` by `knee` to `ankle` is through the shield's back (m of the rig's; less than 0, clear of
 *  it by so much, and -Infinity where the shield isn't over it), and where it is deepest in it (`at`, world). */
export function legInShield(shield: Node, hip: Node, knee: Node, ankle: Node, at = _deepest): number {
  shield.updateWorldMatrix(true, false);
  const size = shield.scale.x;
  const scale = _middle.setFromMatrixScale(shield.matrixWorld).x / size;
  _middle.setFromMatrixPosition(shield.matrixWorld);
  _face.set(0, 0, 1).transformDirection(shield.matrixWorld);
  let into = -Infinity;
  const read = (from: Vec3, to: Vec3, rounds: readonly Round[]): void => {
    for (let place = 0; place <= (rounds.length - 1) * BETWEEN; place++) {
      const below = Math.min(rounds.length - 2, Math.floor(place / BETWEEN)), by = place / BETWEEN - below;
      const [[share, thick], [nextShare, nextThick]] = [rounds[below], rounds[below + 1]];
      _at.copy(from).lerp(to, lerp(share, nextShare, by)).sub(_middle).divideScalar(scale);
      const out = _at.dot(_face);
      const edge = Math.sqrt(Math.max(0, _at.lengthSq() - out * out)) - STRAP.round * size;
      const deep = out + STRAP.back * size + overEdge(lerp(thick, nextThick, by), edge);
      if (deep <= into) continue;
      into = deep;
      at.copy(_at).multiplyScalar(scale).add(_middle);
    }
  };
  read(hip.getWorldPosition(_hip), knee.getWorldPosition(_knee), THIGH);
  read(_knee, ankle.getWorldPosition(_hip), SHIN);
  return into;
}

/** The arm that carries the shield held out from his leg as he moves: the whole of it turned at the shoulder, so the
 *  shield stays on it as it was strapped. */
export class ShieldOffLeg {
  private out = 0;
  private stays = 0;

  /** Turns `shoulder` the way the shield on its arm faces till that is clear of his leg from `hip` by `knee` to
   *  `ankle`; `weight` 0..1 of it. */
  hold(shoulder: Node, shield: Node, leg: readonly [Node, Node, Node], weight: number, dt: number): void {
    let wants = 0;
    // (and once more where that has it: held out from one place of his leg, its rim met another)
    for (let pass = 0; pass < 2 && weight > 0; pass++) {
      const deep = legInShield(shield, ...leg);
      const into = pass ? Math.max(0, deep + OFF_LEG.clear) : strapGives(deep, OFF_LEG.eases);
      if (into <= 0) break;
      const by = Math.min(OFF_LEG.most - wants, into / this.goesOut(shoulder, shield));
      wants += by;
      this.turn(shoulder, shield, by * weight);
    }
    if (wants > 0.7 * this.out) this.stays = OFF_LEG.stays;
    this.stays -= dt;
    this.out = Math.max(wants, this.stays > 0 ? this.out : damp(this.out, 0, OFF_LEG.back, dt));
    this.turn(shoulder, shield, (this.out - wants) * weight);
  }

  /** How far the shield goes out where his leg is deepest in it (`legInShield`'s), for each radian `shoulder` turns
   *  (m of the rig's). */
  private goesOut(shoulder: Node, shield: Node): number {
    this.turnsAbout(shoulder, shield);
    const goes = _at.crossVectors(_axis, _deepest.sub(_shoulder)).dot(_face) / _middle.setFromMatrixScale(shoulder.matrixWorld).x;
    return Math.max(0.25, goes);
  }

  private turn(shoulder: Node, shield: Node, by: number): void {
    if (by < 1e-4) return;
    this.turnsAbout(shoulder, shield);
    _turn.setFromAxisAngle(_axis, by);
    shoulder.getWorldQuaternion(_world).premultiply(_turn);
    shoulder.quaternion.copy(shoulder.parent!.getWorldQuaternion(_turn).invert().multiply(_world));
    shoulder.updateWorldMatrix(false, true);
  }

  /** The axis through his shoulder that takes the shield's middle the way it faces, in `_axis`. */
  private turnsAbout(shoulder: Node, shield: Node): void {
    shoulder.getWorldPosition(_shoulder);
    _face.set(0, 0, 1).transformDirection(shield.matrixWorld);
    _axis.setFromMatrixPosition(shield.matrixWorld).sub(_shoulder).cross(_face).normalize();
  }

  reset(): void { this.out = this.stays = 0; }
}
