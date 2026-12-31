// `lab folkheads --bodies`: each of the village's three men whole, from before, both sides and behind: at his work, on
// his way to his chess board, stood at it before he sits, sat at it, and
// getting up from it. From play: "wth is this ?",
// of Hollis stood by his board, his coat out round his seat like a balloon: every picture of it till then was of him
// from the front, or sat.
// Each is put to one job of his first, so two builds picture the same
// moment (left to pick, Odo dusted on one side of an
// A/B and wrote on the other, and Bertram, called off mid wipe, had left his cloth on the bar).
// Those who wear a body made for them have their soles read too as they walk: on the floor, never in it.
import { type Node, type SkinnedMesh, Vec3 } from './sceneApi.ts';
import type { FolkHeadsOptions } from './folkHeads';
import type { Lab, Pictured, Report } from './lab';
import type { OdoLife } from '../../../src/entities/models/odoLife';
import type { DressedBody } from '../../../src/entities/models/person/dressed';
import type { Who } from '../../../src/entities/models/person/who';
import type { Worn } from '../../../src/entities/models/person/worn';
import { enterRoom } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import { requestGame } from '../../../src/ui/screens/chess/visit';
import { endVisit, visiting } from '../../../src/world/chessVisit';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { drawNow } from './light';
import { canvasOf, readOpaque } from './pixels';
import { builtRoom } from './roomFrame';
import { wearGrown } from './wearGrown';

/** Whoever it is, as his room has him. */
export interface Him { root: Node; worn: Worn }

/** Villagers included in the full-body views. */
export const FOLK = {
  bertram: { room: 'tavern', of: 'keeper', head: 'keeper head' },
  odo: { room: 'merchant', of: 'odo', head: 'odo head' },
  hollis: { room: 'library', of: 'folk', head: 'scholar head' },
} as const;
/** the ways he's looked at, how far round from the way he faces (degrees) */
const VIEWS = { front: 0, 'his left': 90, behind: 180, 'his right': -90 };
/** he's getting up once his head has come up this far from where it was as he sat (m), within so many frames */
const RISING = { by: 0.15, within: 240 };
/** the camera: how much of him it holds, how far off it stands, how far over
 * his feet it looks (m); a picture's side (px) */
const CAMERA = { held: 2.1, away: 3.6, up: 0.95, shown: 460 };
/** as he walks: this fast (m/s) for so many frames, then this many pictures so many frames apart */
const WALKING = { pace: 0.35, frames: 25, moments: 3, every: 7 };
/** stood: slower than this (m/s) for so many frames, near his board */
const STOOD = { pace: 0.05, frames: 4 };
/** how long he may take to walk there and sit (frames) */
const MOST = 4000;
/** his lower sole may be this far into the floor, and this far over it (m) */
const SOLES = { under: 0.012, over: 0.03 };

/** the job each is pictured at, as his day has him begin it; Hollis is
 * found at his desk whenever his room is come into */
const WORK = { bertram: 'count', odo: 'write' } as const;
/** how long he may take to come to it, and how long he's left at it before he's pictured (frames) */
const COMES_IN = 1500, AT_IT = 120;

/** What he is at one moment, from every side. */
export function pictured(lab: Lab, feet: Vec3, facing: number, label: string): Pictured {
  const { camera } = G, was = { fov: camera.fov, near: camera.near };
  const tiles = Object.entries(VIEWS).map(([view, round]) => {
    const angle = facing + (round * Math.PI) / 180;
    camera.fov = (2 * Math.atan(CAMERA.held / 2 / CAMERA.away) * 180) / Math.PI;
    // (through what stands between: his counter, his shelves)
    camera.near = CAMERA.away - CAMERA.held * 0.4;
    camera.position.set(
      feet.x + Math.sin(angle) * CAMERA.away,
      feet.y + CAMERA.up + 0.2,
      feet.z + Math.cos(angle) * CAMERA.away
    );
    camera.updateProjectionMatrix();
    camera.lookAt(new Vec3(feet.x, feet.y + CAMERA.up, feet.z));
    camera.updateMatrixWorld();
    drawNow(lab);
    const small = document.createElement('canvas');
    small.width = small.height = CAMERA.shown;
    const box = { left: (innerWidth - innerHeight) / 2, top: 0, width: innerHeight, height: innerHeight };
    small.getContext('2d')!.drawImage(canvasOf(readOpaque(box)), 0, 0, CAMERA.shown, CAMERA.shown);
    return { view, png: small.toDataURL(), width: CAMERA.shown, height: CAMERA.shown };
  });
  Object.assign(camera, was);
  camera.updateProjectionMatrix();
  return { label, tiles, notes: [] };
}

/** The points of what `body` wears on `side`'s foot. */
function shoeOf(body: DressedBody, side: 'L' | 'R'): [SkinnedMesh, number][] {
  const foot = body.skeleton.bones.findIndex(({ name }) => name === `dressed foot.${side}`),
    points: [SkinnedMesh, number][] = [];
  body.place.parent!.traverse(node => {
    const mesh = node as SkinnedMesh;
    if (!mesh.isSkinnedMesh || mesh.skeleton !== body.skeleton || !/ dressed /.test(mesh.name)) return;
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    for (let at = 0; at < skinIndex.count; at++) {
      if (skinIndex.getComponent(at, 0) === foot && skinWeight.getComponent(at, 0) > 0.9) points.push([mesh, at]);
    }
  });
  return points;
}

/** How high the lower of his soles is over `floor` (m). */
function lowerSole(shoes: readonly [SkinnedMesh, number][], floor: number): number {
  const point = new Vec3();
  return shoes.reduce((low, [mesh, at]) => (
    Math.min(low, mesh.getVertexPosition(at, point).applyMatrix4(mesh.matrixWorld).y)), Infinity) - floor;
}

/** Him brought to the job he's pictured at. */
async function toWork(lab: Lab, who: Who, him: Him): Promise<void> {
  if (who === 'odo') {
    const { life } = him as unknown as { life: OdoLife };
    life.force(WORK.odo);
    // (what's in his hands is put away first, then he walks to his desk and takes up his quill)
    await lab.until(() => life.now === WORK.odo && life.doing.quill, COMES_IN, 'odo never came to write at his desk');
  } else if (who === 'bertram') {
    const { tavern } = builtRoom('tavern') as unknown as { tavern(): TavernKeeper };
    const atIt = (): boolean => tavern().doing().job === WORK.bertram && tavern().doing().step !== 'walk';
    tavern().dropTasks();
    tavern().setTask(WORK.bertram);
    await lab.until(atIt, COMES_IN, 'bertram never came to count his bottles');
  }
  await lab.step(AT_IT);
}

/** One of them through his day's five moments. */
async function follow(lab: Lab, who: Who, him: Him, moments: Pictured[], problems: string[]): Promise<string> {
  const head = him.root.getObjectByName(FOLK[who].head)!, body = him.worn.real?.body ?? null;
  const at = new Vec3(), was = new Vec3(), ahead = new Vec3(), lows: number[] = [];
  const floor = G.player.obj.getWorldPosition(new Vec3()).y;
  const shoes = body ? [...shoeOf(body, 'L'), ...shoeOf(body, 'R')] : [];
  const take = (what: string): void => {
    him.root.parent!.updateMatrixWorld(true);
    ahead.set(0, 0, 1).transformDirection(him.root.matrixWorld);
    head.getWorldPosition(at).setY(floor);
    moments.push(pictured(lab, at, Math.atan2(ahead.x, ahead.z), `${who}-${what}`));
  };
  /** stepped till he has gone at what `fits` for `frames` in a row, or has sat */
  const until = async (fits: (pace: number) => boolean, frames: number): Promise<boolean> => {
    head.getWorldPosition(was);
    for (let frame = 0, held = 0; frame < MOST && !visiting()?.seated; frame++) {
      await lab.step(1);
      head.getWorldPosition(at);
      held = fits(Math.hypot(at.x - was.x, at.z - was.z) * 60) && at.y - floor > 1.35 ? held + 1 : 0;
      was.copy(at);
      if (held >= frames) return true;
    }
    return false;
  };
  take('at work');
  requestGame(who);
  if (await until((pace) => pace > WALKING.pace, WALKING.frames)) {
    for (let moment = 0; moment < WALKING.moments; moment++) {
      take(`walking-${moment + 1}`);
      if (shoes.length) lows.push(lowerSole(shoes, floor));
      await lab.step(WALKING.every);
    }
  } else problems.push(`${who} was never seen walking to his board`);
  if (await until((pace) => pace < STOOD.pace, STOOD.frames)) take('stood at his board');
  else problems.push(`${who} was never seen stood at his board`);
  await lab.until(() => !!visiting()?.seated, MOST, `${who} never sat at his board`);
  await lab.step(60);
  take('sat at his board');
  const sat = head.getWorldPosition(at).y;
  // (as the game has him go: told the game is over he gets up and walks home; ended, he's back at his work at once)
  visiting()!.leave();
  const risen = (): boolean => head.getWorldPosition(at).y - sat > RISING.by;
  for (let frame = 0; frame < RISING.within && !risen(); frame++) await lab.step(1);
  if (risen()) take('getting up');
  else problems.push(`${who} was never seen getting up from his board`);
  endVisit();
  await lab.step(30);
  if (!lows.length) return `${who} whole, in the body the game built him`;
  const [low, high] = [Math.min(...lows), Math.max(...lows)];
  if (low < -SOLES.under) problems.push(`${who}'s sole goes ${(-low * 1000).toFixed(0)} mm into the floor as he walks`);
  if (high > SOLES.over) problems.push(`${who} walks ${(high * 1000).toFixed(0)} mm over the floor`);
  return `${who} whole, in his own body: his lower sole ${(low * 1000).toFixed(0)} to ${
    (high * 1000).toFixed(0)
  } mm over the floor as he walks`;
}

/** Each of them, or one. */
export async function folkBodies(lab: Lab, options: FolkHeadsOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  for (const [who, { room, of }] of Object.entries(FOLK) as [Who, typeof FOLK['odo']][]) {
    if (options.who && options.who !== who) continue;
    if (G.arena.room !== room) enterRoom(room);
    await lab.until(() => G.arena.room === room, 900, `${room} never opened`);
    await lab.step(30);
    const him = (builtRoom(room) as unknown as Record<string, () => Him>)[of]();
    lines.push(await wearGrown(lab, who, him.worn, problems, true) ?? `${who}: no head is grown here`);
    await toWork(lab, who, him);
    G.player.obj.visible = false;
    try {
      lines.push(await follow(lab, who, him, moments, problems));
    } finally {
      G.player.obj.visible = true;
    }
  }
  return { text: lines.join('\n'), problems, moments };
}
