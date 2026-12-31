// `lab decor --ease`, its film part: the spot's card stepped round every spot of the room and closed, read as a film's
// camera is judged (from the owner, of the curio spots' flights: "make transitions from one curio to another, and
// back to player more cinematic and less jarring", "motion should be smoooth like a movie"). Each step to the next
// spot (D, all the way round back to the first) and the close (Escape) is read frame by frame: the camera and the
// point ahead of it gathering speed and settling without a kick (`filmSmooth.ts`), how fast it turns (degrees a
// frame), and the camera never going through the room on its way, nor coming nearer anything ahead of it than its
// near plane (a wall or a shelf cut open on the screen), by rays at the room's meshes cut into chunks. Its canaries:
// every flight as before (`SPOT_EASE.plain`: half a second on a cubic in a straight line, back in 0.55 s), whose kicks
// the steps' and the close's reads must catch; and a box stood across the first step's way, which its read must meet.
import { Mesh, Raycaster, UnlitMaterial, Vec3, shapes } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import type { SpotId } from '../../../src/data/decor';
import { curioSpotShown } from '../../../src/ui/screens/curioSpot/curioSpot';
// (by its module whole: an A/B against a commit before the ease copies this module into its tree)
import * as spotSheet from '../../../src/ui/screens/curioSpot/curioSpotSheet';
import { KICK_MOST, fastestTurn, kickOf } from './filmSmooth';
import type { Point3 } from './flightSmooth';
import { MeshBoxes, rayChunks } from './rayChunks';
import { nameOf, roomMeshes } from './spotViews';
import type { Findings } from './decorStand';

/** the most a step or the close may turn the camera in a frame (degrees: 3 is 180 a second at its fastest, a half turn
 *  in 2.6 s; main's straight 0.5 s flight from the desk to the door's bookcase turned 20) */
export const TURN_MOST = 3;
/** the camera's near plane while staged (m), and the most spots a round may step through before it's cut short */
const NEAR = 0.3;
const ROUND_MOST = 40;
/** the canary's box: its side (m) */
const BOX_SIDE = 0.4;

/** The camera and the point ahead of it, a frame each, as `decorSpotEase.ts` reads them. */
export interface Filmed { camera: Point3; ahead: Point3 }

/** What a film's read is handed by `decorSpotEase.ts`: its card opened at the spot it reads from, and frames read
 *  through an act. */
export interface FilmReader {
  spot: SpotId;
  opened: (lab: Lab) => Promise<boolean>;
  read: (lab: Lab, act: () => void, keys: string[]) => Promise<Filmed[]>;
  settle: (lab: Lab) => Promise<void>;
}

/** What one move found: its lines' words and its problems. */
interface MoveRead { kicked: boolean; turned: boolean; met: string[]; problems: string[] }

/** The room's meshes as chunks, with their boxes, for the clearance's rays. */
interface Room { boxes: MeshBoxes; caster: Raycaster }

const vec = (point: Point3): Vec3 => new Vec3(point.x, point.y, point.z);

/** The first room mesh a ray from `from` to `to` meets, named, or null. */
function metBetween(room: Room, from: Vec3, to: Vec3): string | null {
  const way = to.clone().sub(from);
  const length = way.length();
  if (length < 1e-5) return null;
  way.multiplyScalar(1 / length);
  room.caster.set(from, way);
  room.caster.near = 0;
  room.caster.far = length;
  const hit = room.caster.intersectObjects(room.boxes.along(from, way, length), false)[0];
  const where = (at: Vec3): string => [at.x, at.y, at.z].map((v) => v.toFixed(2)).join(', ');
  return hit ? `${nameOf(hit.object as Mesh)} at ${where(hit.point)}` : null;
}

/** What the camera went through or came within its near plane of over `frames`: a line a thing met, with the first
 *  frame it was met in. */
function clearance(room: Room, frames: Filmed[]): string[] {
  const met = new Map<string, number>();
  for (let i = 1; i < frames.length; i++) {
    const [from, to] = [vec(frames[i - 1]!.camera), vec(frames[i]!.camera)];
    const through = metBetween(room, from, to);
    if (through && !met.has(`went through ${through}`)) met.set(`went through ${through}`, i);
    const ahead = vec(frames[i]!.ahead).sub(to).normalize().multiplyScalar(NEAR).add(to);
    const cut = metBetween(room, to, ahead);
    const near = `stood within its near plane of ${cut}`;
    if (cut && !met.has(near)) met.set(near, i);
  }
  return [...met].map(([what, frame]) => `${what} (frame ${frame})`);
}

/** A move's frames read and judged, said of `what`. */
function moveRead(f: Findings, room: Room, what: string, frames: Filmed[]): MoveRead {
  const moved = kickOf(frames.map((frame) => frame.camera));
  const ahead = kickOf(frames.map((frame) => frame.ahead));
  const turn = fastestTurn(frames.map((frame) => frame.camera), frames.map((frame) => frame.ahead));
  const met = clearance(room, frames);
  const percent = (share: number): string => `${(share * 100).toFixed(3)}%`;
  const ends = `(${
    [frames[0]!.camera, frames.at(-1)!.camera]
      .map(at => [at.x, at.y, at.z].map(v => v.toFixed(2)).join(', '))
      .join(' to ')
  })`;
  f.lines.push(
    `${what} ${ends}: its kick ${percent(moved.kick)} (the point ahead ${percent(ahead.kick)}), its fastest turn ` +
      `${turn.toFixed(2)} degrees a frame${met.length ? `; ${met.join(', ')}` : ', clear of the room'}`
  );
  const kicked = Math.max(moved.kick, ahead.kick) > KICK_MOST;
  const turned = turn > TURN_MOST;
  const problems: string[] = [];
  if (kicked) problems.push(`${what}: the camera kicked ${percent(Math.max(moved.kick, ahead.kick))} of its way`);
  if (turned) problems.push(`${what}: the camera turned ${turn.toFixed(1)} degrees in a frame, a whip`);
  problems.push(...met.map((each) => `${what}: the camera ${each}`));
  return { kicked, turned, met, problems };
}

/** The room as it stands now, for rays. */
function roomNow(): Room {
  return { boxes: new MeshBoxes(rayChunks(roomMeshes())), caster: new Raycaster() };
}

/** Every step round the room's spots back to the first by `key` (D clockwise, A the other way: each pair flown the
 *  other way round may take another way), then the close, each read; what each found. */
async function roundRead(lab: Lab, f: Findings, reader: FilmReader, key = 'd'): Promise<MoveRead[]> {
  if (!(await reader.opened(lab)))
    return [{ kicked: false, turned: false, met: [], problems: ['the card never opened'] }];
  const room = roomNow();
  const reads: MoveRead[] = [];
  for (let step = 0; step < ROUND_MOST; step++) {
    const from = curioSpotShown();
    const frames = await reader.read(lab, () => {}, [key]);
    reads.push(moveRead(f, room, `the step from ${from} to ${curioSpotShown()}`, frames));
    await reader.settle(lab);
    if (curioSpotShown() === reader.spot) break;
  }
  const closing = await reader.read(lab, () => {}, ['escape']);
  reads.push(moveRead(f, room, 'the close back to the hero', closing));
  await reader.settle(lab);
  return reads;
}

/** A box stood across the middle of the first step's way from `reader.spot`, in the room: the canary's. */
async function plantAcross(lab: Lab, reader: FilmReader): Promise<Mesh | null> {
  if (!await reader.opened(lab)) return null;
  const frames = await reader.read(lab, () => {}, ['d']);
  await reader.settle(lab);
  await reader.read(lab, () => {}, ['escape']);
  await reader.settle(lab);
  const middle = frames[Math.floor(frames.length / 4)]!.camera;
  const block = new Mesh(shapes.box(BOX_SIDE, BOX_SIDE, BOX_SIDE), new UnlitMaterial({ color: 0xff00ff }));
  block.name = 'the canary\'s box';
  block.position.copy(vec(middle));
  G.scene.add(block);
  block.updateMatrixWorld(true);
  return block;
}

/** The canaries: every flight as before, whose kicks must be caught; a box across the first step, which must be met. */
async function canaryRead(lab: Lab, f: Findings, reader: FilmReader): Promise<void> {
  const quiet = (): Findings => ({ lines: [], problems: [], moments: [] });
  const ease = spotSheet.SPOT_EASE as typeof spotSheet.SPOT_EASE & { plain?: boolean };
  if (!('plain' in ease)) {
    f.problems.push('canary: this commit has no plain flight to plant');
    return;
  }
  ease.plain = true;
  const plain = await roundRead(lab, quiet(), reader).finally(() => {
    ease.plain = false;
  });
  const block = await plantAcross(lab, reader);
  const across = block ? await roundRead(lab, quiet(), reader).finally(() => block.removeFromParent()) : [];
  const caught = {
    steps: plain.slice(0, -1).some((read) => read.kicked),
    close: plain.at(-1)?.kicked ?? false,
    box: across[0]?.met.some((each) => each.includes('canary')) ?? false,
  };
  const said = (hit: boolean): string => (hit ? 'caught' : 'missed');
  f.lines.push(`canary (every flight as before): the steps' kick ${said(caught.steps)}, the close's `
    + `${said(caught.close)}; a box across the first step ${said(caught.box)}`);
  if (!Object.values(caught).every(Boolean)) f.problems.push('canary: a planted fault went unseen');
}

/** The film's read: every step round the room and the close (or its canaries). */
export async function filmRead(lab: Lab, f: Findings, reader: FilmReader, canary: boolean): Promise<void> {
  if (canary) {
    await canaryRead(lab, f, reader);
    return;
  }
  const reads = [...await roundRead(lab, f, reader), ...await roundRead(lab, f, reader, 'a')];
  f.problems.push(...reads.flatMap((read) => read.problems));
}
