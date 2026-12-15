// Tide at Dusk. The instrument, the hands and the score use the same clock and local coordinates.
import { cueMusic, musicClock, musicReady, type MusicWanted } from '../core/music';
import { TRACKS, type TrackId } from '../data/music';
import { Quat, Vec3, type Node } from '../engine/api/index.ts';
import { clampWrist } from '../entities/models/anatomy';
import { solveArm } from '../entities/models/armIK';
import { poseHand } from '../entities/models/hands';
import type { Player } from '../entities/player';
import { G } from '../state';
import { furnitureNode } from '../world/furniture';

const piece = 'tide-at-dusk';
const fade = { in: .15, out: .52 };
const end = TRACKS[piece].loop[1];
// Recorded attacks in seconds (including the opening rest), white key (C4 = 14),
// hold before release, digit from index to little, optional second digit for a chord.
// The recording has a soft repeated D under the melody and a delayed final chord.
type Note = readonly [number, number, number, number, number?];
const bass: Note[] = [
  [.954, 15, .96, 0], [2.836, 15, .64, 2], [4.709, 19, .65, 0], [6.109, 19, .73, 0],
  [8.457, 15, 1.12, 0], [10.33, 15, .78, 2], [12.21, 22, .55, 0, 3], [13.14, 22, .21, 0],
  [13.61, 19, .53, 0], [15.96, 12, .21, 3], [16.414, 17, .54, 0], [17.37, 14, .86, 2],
  [19.71, 19, .65, 0], [21.11, 19, .71, 0], [23.62, 15, 2.48, 0],
];
const treble: Note[] = [
  [1.428, 17, .24, 0], [1.895, 19, .22, 1], [2.358, 22, .41, 3], [3.77, 22, .26, 3],
  [4.709, 24, .22, 3], [5.175, 23, .23, 2], [5.644, 22, .24, 1], [6.109, 22, .22, 1],
  [6.58, 22, .26, 1], [7.52, 22, .27, 1],
  [8.927, 17, .19, 0], [9.397, 22, .19, 3], [9.86, 19, .2, 0], [10.33, 22, .37, 3],
  [11.27, 22, .24, 1], [12.21, 26, .21, 2], [12.68, 25, .2, 1], [13.14, 24, .22, 0],
  [13.61, 24, .2, 0], [14.08, 22, .26, 0], [15.02, 22, .25, 0],
  [15.96, 23, .21, 2], [16.414, 22, .22, 1], [16.89, 21, .19, 0], [17.37, 25, .21, 3],
  [17.83, 22, .28, 0], [18.77, 22, .28, 0], [19.71, 24, .22, 3, 1], [20.175, 23, .22, 2],
  [20.644, 22, .48, 1], [21.58, 22, .29, 1], [22.52, 22, .25, 1], [23.612, 17, 2.39, 0],
];
export const spinetScore = { bass, treble };
const smooth = (x: number) => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
/** The lab film advances game frames faster or slower than the audio device. */
export const recitalClock = { simulated: false, elapsed: -1 };
let cued = false, time = -1, waiting = 0;
let instrument: Node | undefined;
const keys = new Map<number, Node>();
const away = new Set<Node>();
const wrist = new Vec3(), pole = new Vec3(), turn = new Quat(), bend = new Quat();
const old = [new Quat(), new Quat(), new Quat()];

export function recitalMusic(lobby: TrackId): MusicWanted | undefined {
  const sit = G.player?.sitting;
  if (!sit?.pianist) { cued = false; time = -1; waiting = 0; return; }
  const ready = [lobby, piece] as TrackId[];
  if (!sit.performing || !cued) return { track: lobby, fade, ready };
  return { track: piece, fade, ready };
}

export const puttingAway = (player: Player) => player.sitting.pianist;

// Move only after the previous key has risen. Long rests give the hands time
// to settle over the next group, short intervals use adjacent fingers.
function phrase(notes: Note[]) {
  let i = 0;
  while (i + 1 < notes.length && time >= notes[i + 1][0] - .38) i++;
  const note = notes[i], previous = notes[Math.max(0, i - 1)];
  const [at] = note;
  const start = Math.max(at - .38, previous[0] + previous[2] + .102);
  const travel = i ? smooth((time - start) / (at - .068 - start)) : 1;
  const current = time < start ? previous : note;
  const t = time - current[0];
  const press = smooth((t + .042) / .042) * smooth((current[2] + .068 - t) / .068);
  const touch = smooth((t + .12) / .078) * smooth((current[2] + .102 - t) / .068);
  const centre = previous[1] + (note[1] - previous[1]) * travel;
  return { current, travel, previous, note, touch, press, centre };
}

const pitch = .0325;
const ivoryTop = .041; // cap above the hinge
const fan = (digit: number) => (digit - 1.5) * pitch;
const keyX = (k: number) => keys.get(k)!.position.x;
const rise = new Vec3(), focus = new Vec3(), facing = new Quat();
const handDown = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), Math.PI / 2)
  .multiply(new Quat().setFromAxisAngle(new Vec3(0, 1, 0), Math.PI));

function playHand(p: Player, left: boolean, part: ReturnType<typeof phrase>, weight: number) {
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
  h.thumb.j[0].rotation.z += h.s * (.204 + .034 * press + 1.34 * (h.build.reach - 1));
  const hinge = keys.get(current[1])!.position;
  // Roll in towards the fallboard for the shorter little finger. With a
  // fixed wrist depth its pad missed the front lip even at full extension.
  const short = (n: Note) => n[3] === 3 || n[4] === 3 ? 1 : 0;
  const pinky = short(previous) + (short(note) - short(previous)) * travel;
  const y = hinge.y + ivoryTop + (.061 - pinky * .007) * scale + lift - .009 * press;
  const z = .326 + (.164 - pinky * .022) * scale;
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
    const playing = d === current[3] || d === current[4];
    const aim = playing ? touch : 0;
    const angle = playing ? .063 * press * weight : 0;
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
      + ((z - hinge.z) / scale + base.position.y) * Math.tan(angle) - (ivoryTop / scale + radius) / Math.cos(angle);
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
    board.traverse(n => { if (n.name.startsWith('Ivory ')) keys.set(Number(n.name.slice(6)), n); });
  }
  for (const key of keys.values()) key.rotation.x = 0;
  bench = Math.max(0, Math.min(1, bench + (sit.pianist ? 1 : -1) * dt * 2.4));
  const stool = board.getObjectByName('Piano bench');
  if (stool) stool.position.z = .245 + .74 * smooth(bench);
  if (!sit.pianist || !p.model.joints || !p.model.hands) return;
  if (sit.performing) {
    waiting += dt;
    if (!cued && (recitalClock.simulated || musicReady(piece) || waiting > 2)) {
      cueMusic(piece);
      cued = true;
      time = 0;
    }
    if (cued) time = recitalClock.simulated ? time + dt : musicClock(piece) ?? time + dt;
    recitalClock.elapsed = time;
    if (time >= end - .04) sit.finishPiece();
  }
  const w = smooth(((sit.pose?.w ?? 0) - .44) / .56) * smooth((27.8 - time) / 1.65);
  return () => {
    for (const n of p.model.carried ?? []) if (n.visible) {
      away.add(n);
      n.visible = false;
    }
    if (!w) return;
    const j = p.model.joints!;
    const left = phrase(bass), right = phrase(treble);
    const x = (left.centre * .28 + right.centre * .72 - 17) * pitch;
    j.chest.rotation.x += w * (.158 + .036 * (left.press + right.press));
    // Bring the shoulder over the left-hand chord before opening the
    // fingers. A short arm otherwise falls just shy of both keys.
    const reach = smooth((left.centre - 18) / 4);
    j.spine.rotation.x += w * .085 * reach;
    j.spine.rotation.z += w * (.44 * x + .072 * reach);
    j.chest.rotation.z += w * .18 * x;
    j.root.updateMatrixWorld(true);
    watchKeys(p, x, w);
    playHand(p, true, left, w);
    playHand(p, false, right, w);
  };
}
