// Tide at Dusk. The instrument, the hands and the score use the same clock and local coordinates.
import { cameraStaged, stageCamera, viewMode } from '../core/renderer';
import { cueMusic, musicClock, musicReady, type MusicWanted } from '../core/music';
import { TRACKS, type TrackId } from '../data/music';
import { Quat, Vec3, type Node } from '../engine/api/index.ts';
import { solveArm } from '../entities/models/armIK';
import { poseHand } from '../entities/models/hands';
import type { Player } from '../entities/player';
import { G } from '../state';
import { furnitureNode } from '../world/furniture';

const piece = 'tide-at-dusk';
const fade = { in: .15, out: .52 };
const end = TRACKS[piece].loop[1];
// Onset in seconds, white key measured from the bass end (middle C = 14), articulation, finger.
type Note = [number, number, number, number];
const bass: Note[] = [
  [.94, 15, 1.38, 1], [2.8, 12, .71, 3], [4.7, 12, 1.46, 2], [6.56, 12, .84, 1],
  [8.44, 15, 1.68, 0], [10.32, 12, .96, 2], [12.2, 12, 1.83, 2], [14.06, 15, .75, 0],
  [15.94, 12, .78, 1], [17.34, 14, .75, 0], [19.7, 12, 1.32, 2], [21.56, 12, .89, 1],
  [23.46, 15, 2.44, 0],
];
const treble: Note[] = [
  [1.42, 17, .44, 0], [1.89, 19, .41, 1], [2.36, 22, .68, 3], [3.26, 19, .42, 0],
  [4.69, 24, .42, 2], [5.18, 23, .42, 1], [5.65, 22, .36, 0], [6.11, 19, .74, 1],
  [8.92, 17, .42, 0], [9.39, 19, .4, 1], [9.87, 19, .48, 1], [10.35, 22, .51, 3],
  [12.19, 26, .44, 3], [12.67, 25, .41, 2], [13.14, 24, .39, 1], [13.6, 19, .47, 0],
  [15.94, 21, .4, 2], [16.4, 17, .4, 0], [16.87, 21, .37, 2], [17.34, 18, .37, 0], [17.8, 17, .52, 0],
  [19.69, 24, .43, 3], [20.18, 23, .42, 2], [20.65, 22, .4, 1], [21.12, 19, .65, 0],
  [23.46, 17, 2.31, 0],
];
const smooth = (x: number) => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
const keyX = (n: number) => (n - 17) * .0325;
/** The lab film advances game frames faster or slower than the audio device. */
export const recitalClock = { simulated: false, elapsed: -1 };
let cued = false, time = -1, waiting = 0;
let instrument: Node | undefined;
const keys = new Map<number, Node>();
const away = new Set<Node>();
const wrist = new Vec3(), pole = new Vec3(), turn = new Quat(), bend = new Quat();
const old = [new Quat(), new Quat(), new Quat()];

// A side view from the player's current side of the keys. Reject a wall or a tall
// piece between the lens and the bench, and leave first-person control alone.
let shot = false;
function framePerformance(active: boolean) {
  if (!active || viewMode() === 'first') {
    if (shot) stageCamera(null, false, .91);
    shot = false;
    return;
  }
  if (shot || cameraStaged()) return;
  const board = furnitureNode('spinet');
  const look = board.localToWorld(new Vec3(0, .868, .507));
  const side = board.worldToLocal(G.camera.position.clone()).x >= 0 ? 1 : -1;
  for (const reach of [2.22, 1.49, .91]) for (const sign of [side, -side]) {
    const pos = board.localToWorld(new Vec3(sign * reach, reach > 2 ? 1.88 : 2.015, reach > 2 ? 1.48 : 1.229));
    const free = [1, .75, .5].every(t => {
      const p = look.clone().lerp(pos, t);
      return G.arena.wall.roomOut(p.x, p.z, .22) > 0 && !G.arena.obstacles.some(o =>
        !!o.aloft === !!board.userData.aloft && (o.h ?? 0) > p.y - G.player.pos.y - .2
        && Math.hypot(o.x - p.x, o.z - p.z) < o.r + .18);
    });
    if (!free) continue;
    stageCamera({ pos, look, fov: reach > 2 ? 43 : reach > 1 ? 48 : 56, ease: 1.26, leave: .93,
      arc: { out: .08, outMost: .32, up: .06, upMost: .24 } });
    shot = true;
    return;
  }
}

export function recitalMusic(lobby: TrackId): MusicWanted | undefined {
  const sit = G.player?.sitting;
  framePerformance(!!sit?.pianist);
  if (!sit?.pianist) { cued = false; time = -1; waiting = 0; return; }
  const ready = [lobby, piece] as TrackId[];
  if (!sit.performing || !cued) return { track: lobby, fade, ready };
  return { track: piece, fade, ready };
}

export const puttingAway = (player: Player) => player.sitting.pianist;

function playHand(p: Player, left: boolean, notes: Note[], weight: number) {
  const j = p.model.joints!, hands = p.model.hands!, h = left ? hands.L : hands.R;
  const sign = left ? -1 : 1;
  let i = 0;
  while (i + 1 < notes.length && notes[i + 1][0] <= time + .25) i++;
  const [at, key, duration, finger] = notes[i];
  const [before, prior, sustain, lastFinger] = notes[Math.max(0, i - 1)];
  const travel = smooth((time - at + .29) / .23);
  const strike = (start: number, length: number) =>
    smooth((time - start + .084) / .09) * smooth((start + length - time) / .144);
  const tap = strike(at, duration), release = strike(before, sustain);
  const press = Math.max(tap, release);
  const centre = (k: number, f: number) => keyX(k) - sign * (f - 1.5) * .026;
  const x = centre(prior, lastFinger) * (1 - travel) + centre(key, finger) * travel;
  const rise = Math.sin(Math.PI * travel);
  const elbow = left ? j.elbowL : j.elbowR, arm = left ? j.shoulderL : j.shoulderR, hand = left ? j.handL : j.handR;
  old[0].copy(arm.quaternion);
  old[1].copy(elbow.quaternion);
  old[2].copy(hand.quaternion);
  poseHand(h, .22, .24);
  for (let d = 0; d < 4; d++) {
    const w = Math.max(d === finger ? tap : 0, d === lastFinger ? release : 0);
    h.f[d].j[0].rotation.x += .29 * w - .08 + .044 * Math.sin(time * 4 + d);
  }
  const board = instrument!;
  board.localToWorld(wrist.set(x, .853 - .018 * press + .029 * rise + .005 * Math.cos(time * 4), .501 + .013 * rise));
  board.getWorldQuaternion(turn);
  pole.set(sign * .49, -1, .19).applyQuaternion(turn);
  turn.multiply(bend.setFromAxisAngle(axis, Math.PI / 2 + .004 - .037 * press)).multiply(palmDown);
  solveArm(j, left, { wrist, pole, hand: turn, free: true, remember: false, keep: 18 });
  if (weight < 1) [arm, elbow, hand].forEach((n, k) => n.quaternion.copy(old[k].slerp(n.quaternion, weight)));
  for (const [start, k, len] of notes) {
    const key = keys.get(k);
    if (key) key.rotation.x = Math.max(key.rotation.x, .082 * strike(start, len) * weight);
  }
}
const axis = new Vec3(1, 0, 0);
const palmDown = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), Math.PI);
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
    for (const n of p.model.carried ?? []) if (n.visible && !n.userData.strapped) {
      away.add(n);
      n.visible = false;
    }
    if (!w) return;
    const j = p.model.joints!;
    j.chest.rotation.x += w * (.124 + .031 * Math.cos(3.35 * time));
    j.chest.rotation.z += w * .037 * Math.sin(1.675 * time);
    j.neck.rotation.x += w * (.16 + .085 * Math.cos(1.68 * time));
    j.neck.rotation.y += w * .12 * Math.sin(2.11 * time);
    j.root.updateMatrixWorld(true);
    playHand(p, true, bass, w);
    playHand(p, false, treble, w);
  };
}
