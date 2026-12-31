// A chess set drawn from fewer triangles against every triangle, for `lab chessset`: from where the game first draws it
// so as he backs away (src/world/chessFar.ts), the nearest it's ever seen, or, the canary, from the seat.
import { G } from '../../../../src/state';
import { Vec3, type Mesh, type Node } from '../sceneApi';
import * as shadowDetail from '../../../../src/entities/models/shadowDetail';
import { pixelsPerMetre } from '../../../../src/entities/models/heroLadder';
import { BOARD } from '../../../../src/world/chessTable';
import type { Shot } from '../../../../src/core/renderer';

/** the game's module where the tree has it (another commit's, `--ab`, may not) */
interface ChessFar {
  CHESS_FAR: { on: number; pixels: number };
  stepChessFar(): void;
  farFrom(): number;
}
const CHESS_FAR = Object.values(
  import.meta.glob<ChessFar>('../../../../src/world/chessFar.ts', { eager: true }),
)[0];

/** how far past the line the camera stands, as a share of its distance: on it, a rounding would settle which it is */
const PAST = 1.01;
/** the game's own view over the shoulder, as its camera's (degrees) */
const PLAY_FOV = 55;
/** how high the tallest piece stands over the board (m) */
const TALL = 0.12;
/** the most frames waited for the fewer triangles to be made */
const MOST_FRAMES = 600;

/** A picture's part (pixels): where the board stands in it. */
export interface Part { x: number; y: number; width: number; height: number }

/** Whether the tree draws a set from fewer triangles at all. */
export const drawsFewer = (): boolean => CHESS_FAR !== undefined;

/** Every set drawn whole, or from its fewer triangles once they're made,
 * wherever the camera stands, till what this gives
 *  back is called. */
export function holdSets(as: 'whole' | 'fewer'): () => void {
  if (!drawsFewer()) return () => {};
  const { pixels } = CHESS_FAR.CHESS_FAR;
  CHESS_FAR.CHESS_FAR.pixels = as === 'whole' ? 0 : Infinity;
  return () => { CHESS_FAR.CHESS_FAR.pixels = pixels; };
}

/** The view from the seat's side of `board`, as high over it, from where the game first draws it from fewer. */
export function lineShot(board: Node, seat: Shot): Shot {
  const look = board.getWorldPosition(new Vec3());
  G.camera.fov = PLAY_FOV;
  const away = seat.pos.clone().sub(look).setLength(CHESS_FAR.farFrom() * PAST);
  return { pos: look.clone().add(away), look, fov: PLAY_FOV };
}

/** `shot` with what it looks at moved `aside` of a pixel across the picture. */
export function turnedAside(shot: Shot, aside: number): Shot {
  const off = shot.look.clone().sub(shot.pos), across = new Vec3(-off.z, 0, off.x).normalize();
  const pixel = (2 * Math.tan((Math.PI / 360) * shot.fov) * off.length()) / innerHeight;
  return { ...shot, look: shot.look.clone().addScaledVector(across, pixel * aside) };
}

/** Where `board` and its pieces stand in the view `G.camera` has. */
export function partOf(board: Node): Part {
  const half = BOARD.sq * 5, at = new Vec3();
  let left = Infinity, right = -Infinity, top = Infinity, foot = -Infinity;
  for (const x of [-half, half]) for (const y of [0, TALL]) for (const z of [-half, half]) {
    at.set(x, y, z).applyMatrix4(board.matrixWorld).project(G.camera);
    const across = (at.x + 1) / 2 * innerWidth, down = (1 - at.y) / 2 * innerHeight;
    left = Math.min(left, across);
    right = Math.max(right, across);
    top = Math.min(top, down);
    foot = Math.max(foot, down);
  }
  const x = Math.max(0, Math.floor(left)), y = Math.max(0, Math.floor(top));
  const width = Math.min(innerWidth, Math.ceil(right)) - x;
  const height = Math.min(innerHeight, Math.ceil(foot)) - y;
  return { x, y, width, height };
}

/** The sets drawn from fewer triangles where the game would (`game`), wherever the camera stands (`always`), or never,
 *  once they're made. */
export async function drawFrom(which: 'game' | 'always' | 'never'): Promise<void> {
  const { on, pixels } = CHESS_FAR.CHESS_FAR;
  CHESS_FAR.CHESS_FAR.on = which === 'never' ? 0 : 1;
  if (which === 'always') CHESS_FAR.CHESS_FAR.pixels = Infinity;
  for (let frame = 0; frame < MOST_FRAMES; frame++) {
    CHESS_FAR.stepChessFar();
    shadowDetail.tickDetail();
    await new Promise(requestAnimationFrame);
    if (!shadowDetail.detailPending()) break;
  }
  if (shadowDetail.detailPending()) throw new Error('the fewer triangles never came');
  CHESS_FAR.stepChessFar();
  Object.assign(CHESS_FAR.CHESS_FAR, { on, pixels });
}

/** The triangles `board`'s resting pieces are drawn from now, and a pixel's width at them (mm). */
export function drawnNow(board: Node): { triangles: number; pixelMm: number } {
  let triangles = 0;
  board.traverse((one) => {
    const mesh = one as Mesh;
    if (!mesh.isMesh || mesh.name !== 'chess set') return;
    triangles += (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3;
  });
  const distance = board.getWorldPosition(new Vec3()).distanceTo(G.camera.position);
  return { triangles, pixelMm: 1000 / pixelsPerMetre(distance) };
}
