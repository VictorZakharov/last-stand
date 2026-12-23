// The instrument, the hands and the score use the same clock and local coordinates.
import type { MusicWanted } from '../../core/music';
import { startSpinet } from './spinet';
import { ELISE, RELEASE } from '../data/elise';
import type { TrackId } from '../../data/music';
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { clampWrist } from '../../entities/models/anatomy';
import { solveArm } from '../../entities/models/armIK';
import { poseHand } from '../../entities/models/hands';
import type { Player } from '../../entities/player';
import { G } from '../../state';
import { furnitureNode } from '../world/furniture';

const fade = { in: .15, out: .52 };
let solo: ReturnType<typeof startSpinet>;
// C4 = 14. A half-step between white keys names its own shorter, raised key.
// Follow the outer voices of chords with the hands. All voices sound.
type Note = [at: number, key: number, hold: number, digit: number];
const bass: Note[] = [], treble: Note[] = [];
const steps = [0, .5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6];
function strike(notes: Note[], ms: number, midi: number) {
  const key = (Math.floor(midi / 12) - 3) * 7 + steps[midi % 12];
  const digit = notes === bass ? (key <= 5 ? 3 : key < 10 ? 2 : 0)
    : key <= 20 ? 0 : key <= 21.5 ? 1 : key <= 22.5 ? 2 : 3;
  const previous = notes[notes.length - 1];
  if (previous) previous[2] = Math.min(.48, (ms / 1000 - previous[0]) * .36);
  notes.push([ms / 1000, key, .89, digit]);
}
for (const [ms, , ...chord] of ELISE) {
  if (chord[0] < 60) strike(bass, ms, chord[0] === 33 ? 45 : chord[0]);
  const high = chord[chord.length - 1];
  if (high >= 60) strike(treble, ms, high);
}
export const spinetScore = { bass, treble };
const smooth = (x: number) => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
/** The lab film advances game frames faster or slower than the audio device. */
export const recitalClock = { simulated: false, elapsed: -1 };
let cued = false, time = -1;
function release() {
  solo?.stop();
  solo = undefined;
  cued = false;
  time = -1;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { solo?.stop(); solo = undefined; }
});
let instrument: Node | undefined;
const keys = new Map<number, Node>();
const away = new Set<Node>();
const wrist = new Vec3(), pole = new Vec3(), turn = new Quat(), bend = new Quat();
const old = [new Quat(), new Quat(), new Quat()];

export function recitalMusic(lobby: TrackId): MusicWanted | undefined {
  const sit = G.player?.sitting;
  if (!sit?.performing || G.mode !== 'menu') {
    if (cued) release();
    return;
  }
  return { track: null, fade, ready: [lobby] };
}

export const puttingAway = (player: Player) => player.sitting.pianist;

// Move only after the previous key has risen. Long rests give the hands time
// to settle over the next group, short intervals use adjacent fingers.
function phrase(notes: Note[]) {
  let lo = 0, hi = notes.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (notes[mid][0] < time) lo = mid + 1;
    else hi = mid;
  }
  const note = notes[lo], previous = notes[Math.max(0, lo - 1)];
  const gap = note[0] - previous[0];
  const start = Math.max(note[0] - .36, previous[0] + previous[2]);
  const travel = lo ? smooth((time - start) / (note[0] - Math.min(.04, gap * .2) - start)) : 1;
  const current = travel < .5 ? previous : note;
  const t = time - current[0];
  const press = smooth((t + .028) / .028) * smooth((current[2] + .03 - t) / .03);
  const touch = smooth((t + .05) / .03) * smooth((current[2] + .04 - t) / .04);
  const centre = previous[1] + (note[1] - previous[1]) * travel;
  return { current, travel, previous, note, touch, press, centre };
}

const pitch = .0254;
const fan = (digit: number) => (digit - 1.5) * pitch;
const keyX = (k: number) => keys.get(k)!.position.x;
const rise = new Vec3(), focus = new Vec3(), facing = new Quat();
const handDown = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), Math.PI / 2)
  .multiply(new Quat().setFromAxisAngle(new Vec3(0, 1, 0), Math.PI));

function playHand(p: Player, left: boolean, part: ReturnType<typeof phrase>, weight: number, close: number) {
  const j = p.model.joints!, hands = p.model.hands!, h = left ? hands.L : hands.R;
  const sign = left ? -1 : 1;
  const { previous, note, travel, current, press, touch } = part;
  const anchor = (n: Note) => keyX(n[1]) - sign * fan(n[3]);
  const dx = anchor(note) - anchor(previous);
  const lift = Math.sin(Math.PI * travel) * Math.min(.029, .006 + Math.abs(dx) * .14);
  const board = instrument!;
  const scale = h.vis.getWorldScale(rise).x / board.getWorldScale(focus).x;
  const elbow = left ? j.elbowL : j.elbowR, arm = left ? j.shoulderL : j.shoulderR, hand = left ? j.handL : j.handR;
  old[0].copy(arm.quaternion);
  old[1].copy(elbow.quaternion);
  old[2].copy(hand.quaternion);
  poseHand(h, .19, .23);
  const hinge = keys.get(current[1])!.position;
  // Roll in towards the fallboard for the shorter little finger. With a
  // fixed wrist depth its pad missed the front lip even at full extension.
  const short = (n: Note) => n[3] === 3 ? 1 : 0;
  const pinky = short(previous) + (short(note) - short(previous)) * travel;
  const sharp = (n: Note) => Number(!Number.isInteger(n[1]));
  const black = sharp(previous) + (sharp(note) - sharp(previous)) * travel;
  // Open the thumb beside the index before rolling its pad inwards. As the
  // hands meet, narrow the span and float the treble thumb above the bass.
  const [thumb, knuckle, tip] = h.thumb.j;
  const spread = (.61 + .045 * black - .026 * press - .16 * close) / h.build.reach;
  thumb.rotation.set(.24 + .035 * press - (left ? 0 : .49 * close), 0, -h.s * spread);
  thumb.rotateY(-1.3 * h.s);
  knuckle.rotation.x = .14 + .03 * press;
  tip.rotation.x = .09;
  const top = .041 + .0265 * black;
  const y = hinge.y + top + (.061 - pinky * .007) * scale + lift - .009 * press;
  const z = .326 - .08 * black + (.164 - pinky * .022) * scale;
  const x = anchor(previous) + dx * travel;
  // Lead a cross-body reach with the forearm. Pivot about the pads so
  // turning the hand inwards doesn't swing the fingers onto the next key.
  const yaw = left ? -.19 * smooth((x + .068) / .18) : .172 * smooth((.192 - x) / .144);
  wrist.set(x + .153 * scale * Math.sin(yaw), y, z);

  // In the palm's frame the keys run along -Y, with +Z out of the back of
  // the hand. Fan the fingers by the actual key spacing. Bend each knuckle
  // to put its rounded pad on the tilted cap, including both notes of a chord.
  for (let d = 0; d < 4; d++) {
    const f = h.f[d], [base, middle, tip] = f.j;
    const playing = d === current[3];
    const aim = playing ? touch : 0;
    const angle = playing ? (.063 + .031 * black) * press * weight : 0;
    if (playing) keys.get(current[1] + sign * (d - current[3]))!.rotation.x = angle;
    const radius = f.r * .865;
    const a = .52 + .09 * aim, b = .31 + .065 * aim;
    const length = f.len[2] - radius;
    const along = f.len[0] + f.len[1] * Math.cos(a) + length * Math.cos(a + b);
    const down = f.len[1] * Math.sin(a) + length * Math.sin(a + b);
    const across = (-sign * fan(d) / scale - base.position.x) * (.77 + .23 * aim);
    const run = Math.sqrt(along * along - across * across);
    const span = Math.hypot(run, down);
    // A lifted finger follows the wrist with a looser curl. At contact solve
    // the height in the key's unrotated frame, accounting for the pad radius.
    const height = (y - hinge.y) / scale + base.position.z
      + ((z - hinge.z) / scale + base.position.y) * Math.tan(angle) - (top / scale + radius) / Math.cos(angle);
    const curl = Math.asin(Math.min(.999, height * Math.cos(angle) / span)) - Math.atan2(down, run) - angle;
    const rest = .126 + d * .024 + .052 * press - .075 * lift / .029;
    base.rotation.set(rest + (curl - rest) * aim, 0, Math.asin(across / along));
    middle.rotation.x = a;
    tip.rotation.x = b;
  }
  board.localToWorld(wrist);
  board.getWorldQuaternion(turn);
  pole.set(sign * .26, -1, .19).applyQuaternion(turn);
  turn.multiply(bend.setFromAxisAngle(rise.set(0, 1, 0), yaw)).multiply(handDown);
  solveArm(j, left, { wrist, pole, hand: turn, free: true, remember: false, keep: 7, wristW: .19 });
  if (weight < 1) {
    [arm, elbow, hand].forEach((n, k) => n.quaternion.copy(old[k].slerp(n.quaternion, weight)));
    clampWrist(hand.quaternion, left, hand.quaternion);
  }
}

// Direct the face down the keyboard in the chest's frame, replacing the
// seated idle look. Follow the lead hand, with the bass hand in view too.
function watchKeys(p: Player, x: number, weight: number) {
  const j = p.model.joints!;
  instrument!.localToWorld(focus.set(x, .785, .325));
  j.chest.worldToLocal(focus).sub(j.neck.position);
  const yaw = Math.atan2(focus.x, focus.z);
  const pitch = Math.atan2(.11 - focus.y, Math.hypot(focus.x, focus.z));
  facing.setFromAxisAngle(rise.set(0, 1, 0), yaw);
  facing.multiply(bend.setFromAxisAngle(rise.set(1, 0, 0), pitch));
  j.neck.quaternion.slerp(facing, weight);
  j.head.quaternion.slerp(bend.identity(), weight);
}
let bench = 0;

export function recitalPose(p: Player, dt: number): (() => void) | undefined {
  for (const node of away) node.visible = true;
  away.clear();
  const sit = p.sitting;
  if (!sit.pianist && !bench) return;
  const board = furnitureNode('spinet');
  if (!board) return;
  if (instrument !== board) {
    instrument = board;
    keys.clear();
    board.traverse(n => {
      if (n.name.startsWith('Ivory ')) keys.set(Number(n.name.slice(6)), n);
      if (n.name.startsWith('Ebony ')) keys.set(Number(n.name.slice(6)) + .5, n);
    });
  }
  for (const key of keys.values()) key.rotation.x = 0;
  bench = Math.max(0, Math.min(1, bench + (sit.pianist ? 1 : -1) * dt * 2.4));
  const stool = board.getObjectByName('Piano bench');
  if (stool) stool.position.z = .245 + .74 * smooth(bench);
  if (!sit.pianist || !p.model.joints || !p.model.hands) return;
  if (sit.performing) {
    if (!cued) {
      cued = true;
      time = recitalClock.elapsed = 0;
    }
    if (recitalClock.simulated) time = recitalClock.elapsed + dt;
    else {
      if (!solo && !document.hidden) solo = startSpinet(time);
      time = solo?.advance() ?? time + dt;
    }
    recitalClock.elapsed = time;
    if (time >= RELEASE) sit.finishPiece();
  }
  const w = smooth(((sit.pose?.w ?? 0) - .44) / .56) * smooth((RELEASE - time) / 1.65);
  return () => {
    for (const n of p.model.carried ?? []) if (n.visible) {
      away.add(n);
      n.visible = false;
    }
    if (!w) return;
    const j = p.model.joints!;
    const left = phrase(bass), right = phrase(treble);
    const x = (left.centre * .28 + right.centre * .72 - 17) * pitch;
    // Square his shoulders to the keyboard, out of his stance's turn and the idle
    // glance's (models/glance.ts): glancing away, the far shoulder drew back up to
    // 0.35 rad and its straight arm stopped short of the keys at the hands' crossing.
    j.spine.rotation.y *= 1 - w;
    j.chest.rotation.y *= 1 - w;
    j.chest.rotation.x += w * (.158 + .036 * (left.press + right.press));
    // Bring the shoulder over the left-hand chord before opening the
    // fingers. A short arm otherwise falls just shy of both keys.
    const reach = smooth((left.centre - 18) / 4);
    j.spine.rotation.x += w * .085 * reach;
    j.spine.rotation.z += w * (.44 * x + .072 * reach);
    j.chest.rotation.z += w * .18 * x;
    j.root.updateMatrixWorld(true);
    watchKeys(p, x, w);
    const close = smooth((5 - (right.centre - left.centre)) / 3);
    playHand(p, true, left, w, close);
    playHand(p, false, right, w, close);
  };
}
