// The spinet played through (`uiStates/furnitureRecital*.ts`): sat at by E, the score struck key by key by the pad
// of the finger it names, the wrists, thumbs and head held to a pianist's, the camera free to orbit, and the
// keys let go as he stands. Its opening and its end filmed (`film`) and its hands close (`close`) for review.
import { ELISE, RELEASE } from '../../../../src/furniture/data/elise';
import { wristAngles } from '../../../../src/entities/models/anatomy';
import { recitalClock, spinetScore } from '../../../../src/furniture/game/recital';
import { writeHome } from '../../../../src/game/rooms';
import { cameraStaged, orbitBy, stageCamera } from '../../../../src/core/renderer';
import { G } from '../../../../src/state';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import type { Seat } from '../../../../src/world/seats';
import { Vec3, type Node, type SkinnedMesh } from '../../../../src/engine/api/index.ts';
import { standAt } from '../decorStand';
import type { Lab } from '../lab';
import { everyFrame, pictures, type PartCanary } from './uiFurnitureKit';

/** where the spinet stands */
const AT = { x: 1.25, z: 7.25 };
/** the score's playing time (s) over which the hands, head and gear are held to a pianist's */
const PLAYING = RELEASE - 2;

/** A key's pad as struck: the skinned fingertip's lowest point in the key's hinged frame. */
function padOn(cap: Node, mesh: SkinnedMesh, digit: number): Vec3 {
  const skin = mesh.geometry.attributes.skinIndex;
  const pad = new Vec3(0, Infinity, 0);
  const point = new Vec3();
  for (let k = 0; k < skin.count; k++) {
    if (skin.getX(k) !== 3 + digit * 3) continue;
    cap.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(k, point)));
    if (point.y < pad.y) pad.copy(point);
  }
  return pad;
}

/** How far one arm is drawn out: its shoulder to its wrist, a share of the arm laid straight. */
function armDrawnOut(left: boolean): number {
  const joints = G.player.model.joints!;
  const [shoulder, elbow, wrist] = (left
    ? [joints.shoulderL, joints.elbowL, joints.handL]
    : [joints.shoulderR, joints.elbowR, joints.handR]).map((joint) => joint.getWorldPosition(new Vec3()));
  return shoulder.distanceTo(wrist) / (shoulder.distanceTo(elbow) + elbow.distanceTo(wrist));
}

/** The keys the score strikes now, each read under the finger it names (`seen`, once a strike), misses noted. */
function strikes(root: Node, seen: Set<string>, misses: string[]): void {
  const { hands } = G.player.model;
  const t = recitalClock.elapsed;
  for (const left of [true, false]) {
    const hand = left ? hands!.L : hands!.R;
    const mesh = hand.bareSkin?.visible ? hand.bareSkin : hand.skin;
    for (const [at, id, , digit] of left ? spinetScore.bass : spinetScore.treble) {
      if (t < at || t > at + .052) continue;
      const label = `${at}/${id}`;
      if (seen.has(label)) continue;
      seen.add(label);
      const black = !Number.isInteger(id);
      const cap = root.getObjectByName(black ? `Ebony ${id - .5}` : `Ivory ${id}`)!;
      const top = black ? .0675 : .041;
      const pad = padOn(cap, mesh, digit);
      if (cap.rotation.x < .055 || Math.abs(pad.x) > .01 || Math.abs(pad.y - top) > .003
        || (black ? pad.z < .022 || pad.z > .125 : pad.z < .14 || pad.z > .222)) {
        const off = [pad.x, pad.y - top, pad.z].map((value) => Math.round(value * 1000));
        const drawnOut = (armDrawnOut(left) * 100).toFixed(1);
        misses.push(`${label} x/gap/z mm ${off} (${left ? 'left' : 'right'} arm ${drawnOut}% out, `
          + `finger ${digit}, the key ${cap.rotation.x.toFixed(3)} down)`);
      }
    }
  }
}

/** The wrists, the gear put away, the thumbs apart and the head looking down at the keys, while he plays. */
function posture(misses: string[]): void {
  const { hands, joints } = G.player.model;
  const t = recitalClock.elapsed;
  if (!(t > 0 && t < PLAYING)) return;
  for (const left of [true, false]) {
    const joint = left ? joints!.handL : joints!.handR;
    const { radial, pronation } = wristAngles(joint.quaternion, left);
    if ((radial < -31 || radial > 21 || Math.abs(pronation) > 91) && misses.length < 8) {
      misses.push(`${left ? 'L' : 'R'} wrist ${[radial, pronation].map(Math.round)} at ${t.toFixed(2)}`);
    }
  }
  if (G.player.model.carried?.some((node) => node.visible)) throw new Error('Gear at the keyboard');
  const thumbs = [hands!.L, hands!.R].map((hand) => {
    const pad = hand.thumb.j[2].localToWorld(new Vec3(0, -hand.thumb.len[2] * .66, 0));
    // Two thumbs tucked under their own index fingers can still be far apart.
    const local = hand.vis.worldToLocal(pad.clone());
    const spread = hand.s * (hand.f[0].j[0].position.x - local.x);
    if (spread < .02 && misses.length < 8) {
      misses.push(`${hand.s > 0 ? 'L' : 'R'} thumb spread at ${t.toFixed(2)} = ${Math.round(1000 * spread)} mm`);
    }
    return pad;
  });
  const apart = thumbs[0].distanceTo(thumbs[1]);
  if (apart < .027 && misses.length < 8) {
    misses.push(`Thumb clearance at ${t.toFixed(2)} = ${Math.round(1000 * apart)} mm`);
  }
  const head = joints!.head;
  const face = head.localToWorld(new Vec3(0, 0, 1)).sub(head.getWorldPosition(new Vec3()));
  if (face.y > -.28) throw new Error(`Pianist looking above the keys ${t} ${face.y}`);
}

/** How the recital is played: its keys and hands checked, its opening and end filmed for review, or its hands filmed
 *  close. */
export type RecitalMode = 'check' | 'film' | 'close';

/** the shot over his shoulder onto his hands, eased into while filmed */
const HANDS = {
  pos: new Vec3(AT.x + .846, 1.92, AT.z + 1.418), look: new Vec3(AT.x + .05, .802, AT.z + .34), fov: 33,
};

/** A camera cut placed off the spinet: `pos` and `look` as offsets from where it stands. */
function cut(pos: [number, number, number], look: [number, number, number], fov: number): void {
  const at = (offset: [number, number, number]) => new Vec3(AT.x + offset[0], offset[1], AT.z + offset[2]);
  stageCamera({ pos: at(pos), look: at(look), fov }, true);
}

/** the film's opening (frames of the game's), then its last seconds of music and those he stands up in: whole, the
 *  piece is near three minutes, 2,700 pictures, and no PC took them within a state's four */
const FILM_OPENING = 1080;
const FILM_ENDING_S = 3;
const FILM_STANDS_S = 6;
const FILM_FRAMES = FILM_OPENING + (FILM_ENDING_S + FILM_STANDS_S) * 60;

/** The camera at `frame` of the recital: the film's four shots, or the checked run's review angles. */
function cameraAt(frame: number, film: boolean): void {
  if (film) {
    if (frame === 216) stageCamera({ ...HANDS, ease: 1.12 });
    if (frame === 588) cut([-2.34, 1.35, .48], [0, .89, .46], 43);
    if (frame === 928) stageCamera({ ...HANDS, pos: new Vec3(AT.x - .88, 1.89, AT.z + 1.41), fov: 36, ease: 1.46 });
    if (frame === FILM_OPENING) cut([2.73, 1.67, 1.65], [0, .832, .47], 39);
    return;
  }
  if (frame === 240) cut([1.38, 1.31, .195], [0, 1.07, .64], 41);
  if (frame === 450) cut([.328, 1.54, .417], [.085, .806, .354], 42);
  if (frame === 1170) cut([-.49, 1.184, .59], [.049, .814, .356], 40);
  if (frame === 1410) cut([.093, 1.495, .446], [.02, .8, .37], 41);
}

/** the checked run's frames pictured for review */
const REVIEWED = [195, 306, 456, 651, 849, 1080, 1305, 1356, 1545];

/** What a recital read: frames played, a key seen down, the right hand's reach, each strike and each miss. */
interface Played {
  played: number;
  down: number;
  reach: number;
  seen: Set<string>;
  misses: string[];
}

/** He sits at the spinet by E: its prompt must show as he looks at the keys. */
async function sitDown(lab: Lab): Promise<void> {
  const player = G.player;
  writeHome({
    war: { x: 3.3, z: 4.5, turn: 0 }, red: { x: 0, z: 0, turn: 0, stored: true }, spinet: { ...AT, turn: 0 },
  });
  await standAt(lab, AT.x, AT.z + 1.49, Math.PI);
  const seat = G.arena.seats.find((s) => s.piano);
  const aim = new Vec3(AT.x, .78, AT.z + .32);
  await lab.step(12, () => ({ aim }));
  if (!seat || !player.sitting.pianoHint || !player.sitting.pointed) throw new Error('Missing piano prompt');
  await lab.step(1, () => ({ aim, keys: ['e'] }));
}

/** The most frames of the game's a recital takes as `mode` plays it. */
function framesOf(mode: RecitalMode): number {
  if (mode === 'check') return 3300;
  return mode === 'film' ? FILM_FRAMES : Math.ceil((RELEASE + 6) * 60);
}

/** The recital's frames stepped, read and pictured as `mode` asks. */
async function play(lab: Lab, mode: RecitalMode, root: Node): Promise<Played> {
  const player = G.player;
  const film = mode === 'film';
  const close = mode === 'close';
  const check = mode === 'check';
  const read: Played = { played: 0, down: 0, reach: 0, seen: new Set(), misses: [] };
  const whole = { x: 0, y: 0, width: innerWidth, height: innerHeight };
  const stride = check ? 3 : 4;
  const excerpt = 7.33;
  let orbit: Vec3 | undefined;
  let captured = 0;
  // Step normally through sitting and the first phrase. Then visit each attack
  // directly, including the 90 ms notes. The film goes on to the ending at its last cut.
  const attacks = ELISE.filter(([ms]) => ms > 7000);
  let jump = 0;
  for (let frame = 0; frame < framesOf(mode); frame += stride) {
    if (frame === 144 && check) {
      orbit = G.camera.position.clone();
      orbitBy(170);
    }
    if (frame === 195 && orbit) {
      if (cameraStaged() || G.camera.position.distanceTo(orbit) < .24) throw new Error('Camera locked at spinet');
      orbitBy(-170);
    }
    if (close) {
      if (frame === 0) stageCamera(HANDS, true);
    } else cameraAt(frame, film);
    if (film && frame === FILM_OPENING) recitalClock.elapsed = RELEASE - FILM_ENDING_S;
    if (check && recitalClock.elapsed >= 7) {
      if (jump === attacks.length) break;
      recitalClock.elapsed = attacks[jump++][0] / 1000 - 1 / 60 + .002;
      await lab.step(1);
    } else await lab.step(stride);
    const performing = player.sitting.performing;
    if (check && performing) {
      strikes(root, read.seen, read.misses);
      posture(read.misses);
    }
    if (performing) {
      read.played++;
      const hand = player.model.joints!.handR.getWorldPosition(new Vec3());
      read.reach = Math.max(read.reach, Math.abs(hand.x - AT.x));
      if (root.children.length && root.getObjectByName('Ivory 23')?.rotation.x) read.down++;
    }
    if (film && read.played === 1 && performing) pictures.push(await lab.screenNow(`down-${frame}`, [], whole));
    const t = recitalClock.elapsed;
    if (close && performing && t >= 0 && t < excerpt) {
      if (!captured) pictures.push(await lab.screenNow(`cue-${Math.round(t * 1000)}`, [], whole));
      pictures.push(await lab.screenNow(`hands-${String(captured++).padStart(3, '0')}`, [], whole));
    }
    if (close && captured && t >= excerpt) {
      // Only the opening is in the close-up. Skip the rest, then let him stand.
      recitalClock.elapsed = RELEASE - .05;
      await lab.step(110);
      break;
    }
    if (film || (check && REVIEWED.includes(frame))) {
      pictures.push(await lab.screenNow(`recital-${String(frame / stride).padStart(3, '0')}`, [], whole));
    }
  }
  return read;
}

/** The spinet played through once from the Homestead, as `mode` asks, and the keys let go as he stands. */
export async function recital(lab: Lab, mode: RecitalMode): Promise<void> {
  const player = G.player;
  const check = mode === 'check';
  player.sits = true;
  recitalClock.simulated = true;
  try {
    await sitDown(lab);
    const root = furnitureNode('spinet');
    const { played, down, reach, seen, misses } = await play(lab, mode, root);
    if (!played || !down || reach < .105) {
      const read = [played, down, reach, player.pos.x, player.pos.z, recitalClock.elapsed];
      throw new Error(`No performance ${read}`);
    }
    if (check) {
      const notes = [...spinetScore.bass, ...spinetScore.treble];
      const struck = notes.length;
      if (seen.size !== struck || misses.length) {
        const first = misses.slice(0, 12).join(' | ');
        throw new Error(`Spinet contacts (${misses.length} misses) ${seen.size}/${struck} ${first}`);
      }
    }
    if (!check && player.sitting.under) throw new Error('Did not stand after the final chord');
    if (check) {
      recitalClock.elapsed = RELEASE - .05;
      await lab.step(6);
      if (player.sitting.performing) throw new Error('Spinet continued beyond the release');
    }
    await lab.step(100);
    if (player.sitting.under || root.getObjectByName('Ivory 23')?.rotation.x) throw new Error('Piano did not release');
  } finally {
    player.sits = false;
    recitalClock.simulated = false;
    stageCamera(null, true);
  }
}

/**
 * A canary for `recital`: the spinet's stool taken for a plain seat every frame, so it offers no Play piano
 * (his wish to sit, `Player.sits`, reached nothing: it is his idle sitting alone), put back as it was found.
 */
export const SPINET_UNSEATED: PartCanary = {
  name: 'Missing piano prompt',
  what: 'the spinet\'s stool taken for a plain seat every frame',
  plant(lab) {
    const taken = new Set<Seat>();
    const takeOut = everyFrame(lab, () => {
      for (const seat of G.arena.seats) {
        if (!seat.piano) continue;
        seat.piano = false;
        taken.add(seat);
      }
    });
    return () => {
      takeOut();
      for (const seat of taken) seat.piano = true;
    };
  },
};
