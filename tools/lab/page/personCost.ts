// What one of the village's folk costs where he stands (`lab scholar --cost`, `lab folkheads --cost`): what he's drawn
// with and holds in memory, his pose a frame by the browser's own clock, and what he adds to the room's frame, met from
// three distances: its draws and triangles
// counted by the engine with him shown and hidden, its time on the GPU with the two in turns (`gpuTurns.ts`). Said, not
// judged, but that he was drawn in every frame he was timed in; run with `--ab` for the same of main's.
import { Mesh, PerspectiveCamera, Vec3 } from './sceneApi.ts';
import type { Node } from './sceneApi.ts';
import type { Lab } from './lab';
import type { Worn } from '../../../src/entities/models/person/worn';
import { render } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { costInTurns, medianOf, sure, type Turns, type TurnsCost } from './gpuTurns';
import { bytesOf, countsOf } from './studio';
import { countedFrame } from './villageHallCull';

/** how far off his face the camera stands (m) in each place he's timed from */
const PLACES = { 'close up of his face': 0.45, 'talked to': 1.6, 'across the room': 4 } as const;
/** how far over his head's joint his face is (m), and the camera's angle of view (degrees) */
const FACE_UP = 0.07;
const VIEW_ANGLE = 50;
/** how the turns with him shown and hidden run */
const TURNS: Turns = { rounds: 8, renders: 6 };
/** how many frames of his work his pose is timed over */
const POSED = 240;
/** the bytes in the unit his geometry is said in */
const MEGABYTE = 1024 * 1024;

/** Who's measured: his root, the joint his head turns on, and which head he wears (none on a commit before them). */
export interface Person { root: Node; joint: Node; worn?: Worn }

/** What he costs, said, and what was wrong with the reading. */
export interface PersonCost { lines: string[]; problems: string[] }

/** The camera stood `away` m straight before his face, looking at it. */
function faceFrom({ joint, worn }: Person, away: number): void {
  joint.updateWorldMatrix(true, false);
  const face = joint.getWorldPosition(new Vec3()).add(new Vec3(0, FACE_UP, 0));
  const ahead = new Vec3(0, 0, 1).transformDirection(joint.matrixWorld).setY(0).normalize();
  const camera = G.camera as PerspectiveCamera;
  camera.position.copy(face).addScaledVector(ahead, away);
  camera.fov = VIEW_ANGLE;
  camera.near = 0.05;
  camera.updateProjectionMatrix();
  camera.lookAt(face);
  camera.updateMatrixWorld();
  // (in the hairs he's drawn with from there: chosen as he's posed, and he isn't while he's timed)
  worn?.frame(0);
}

/** All the geometry he holds, shown or not: his grown head's and body's every fineness, and what he was built with. */
function heldBy(root: Node): { triangles: number; meshes: number; bytes: number } {
  const arrays = new Set<ArrayBufferView>();
  let triangles = 0, meshes = 0;
  root.traverse((piece) => {
    if (!(piece instanceof Mesh)) return;
    const { attributes, index } = (piece as Mesh).geometry;
    meshes++;
    triangles += (index ?? attributes.position).count / 3;
    for (const attribute of Object.values(attributes)) arrays.add(attribute.array);
    if (index) arrays.add(index.array);
  });
  return { triangles, meshes, bytes: [...arrays].reduce((sum, { byteLength }) => sum + byteLength, 0) };
}

/** What he takes of a frame on the GPU, said, and as a share of the room's without him: a GPU's clock follows its
 *  load, so two sides' milliseconds may be read at two clocks, and the room, the same on both, says so. */
function takenSaid(cost: TurnsCost | null): string {
  if (!cost) return 'the GPU not timed';
  const told = sure(cost) ? '' : ', not told from nothing';
  const share = Math.round((100 * cost.takes) / cost.off);
  return `the frame ${cost.on.toFixed(2)} ms on the GPU, ${cost.off.toFixed(2)} without him: he takes `
    + `${cost.takes.toFixed(2)} (within ${cost.error.toFixed(2)}${told}), ${share}% over the room's`;
}

/** What he's drawn with and holds, said. */
export function drawnSaid({ root }: Person): string {
  const { triangles, meshes } = countsOf(root), held = heldBy(root);
  return `he's drawn with ${Math.round(triangles)} triangles in ${meshes} meshes, his geometry `
    + `${(bytesOf(root) / MEGABYTE).toFixed(2)} MB; with what isn't shown ${Math.round(held.triangles)} triangles in `
    + `${held.meshes} meshes, ${(held.bytes / MEGABYTE).toFixed(2)} MB`;
}

/** His pose a frame at his work, by the browser's clock: `him`'s own `name`d function, as his room calls it. */
export async function poseSaid<Name extends string>(
  lab: Lab, him: Record<Name, (...told: never[]) => void>, name: Name,
): Promise<string> {
  const clock = window.__labClock, times: number[] = [], posed = him[name];
  him[name] = (...told) => {
    const began = clock.realNow();
    posed.apply(him, told);
    times.push(clock.realNow() - began);
  };
  try {
    await lab.step(POSED);
  } finally {
    him[name] = posed;
  }
  if (!times.length) return 'his pose: never timed';
  const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
  return `his pose a frame: ${medianOf(times).toFixed(3)} ms in the median, ${mean.toFixed(3)} on average, `
    + `${Math.max(...times).toFixed(2)} at most, over ${times.length} frames`;
}

/** What he adds to the frame from each place; the canary hides him throughout, which must be found. */
export async function placesCost(lab: Lab, person: Person, canary: boolean): Promise<PersonCost> {
  const { root } = person, lines: string[] = [], problems: string[] = [];
  const show = (shown: boolean): void => {
    root.visible = shown && !canary;
  };
  try {
    for (const [place, away] of Object.entries(PLACES)) {
      const draw = (): void => {
        faceFrom(person, away);
        render();
      };
      const cost = await costInTurns(show, draw, TURNS);
      show(true);
      faceFrom(person, away);
      const shown = countedFrame(lab);
      show(false);
      faceFrom(person, away);
      const hidden = countedFrame(lab);
      const draws = shown.draws - hidden.draws;
      if (draws <= 0) problems.push(`${place}: he wasn't drawn in the frame he was timed in`);
      lines.push(`${place} (${away} m): ${takenSaid(cost)}; ${draws} of its ${shown.draws} draws his, `
        + `${shown.triangles - hidden.triangles} of its ${shown.triangles} triangles`);
    }
  } finally {
    root.visible = true;
  }
  if (!canary) return { lines, problems };
  const missed = Object.keys(PLACES).length - problems.length;
  return missed
    ? { lines, problems: [`the canary: hidden, he was found missing in all but ${missed} of the places`] }
    : { lines: [...lines, 'the canary, him hidden: found in every place'], problems: [] };
}
