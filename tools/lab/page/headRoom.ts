// How much room a villager's head has to the screen's edges through a scripted scene (Bertram's welcome, Hollis's
// medallion and key), on every shape of screen at once: a shot's height is one lens whatever the screen's shape, so
// his head read on the lab's screen says where it stands on the others too (a shot that widens its lens for a narrow
// screen says so by `lensFor`).
import { Vec3 } from './sceneApi.ts';
import type { Mesh, Node } from './sceneApi.ts';
import { G } from '../../../src/state';

/** the least room between his head and the screen's edges (of the screen's height above, its width beside) */
export const CLEAR = { over: 0.03, beside: 0.02 };
/** the most points read of one mesh */
const POINTS = 300;

/** Where his head is on the screen (css px). */
export interface Seen { left: number; top: number; right: number; bottom: number; behind: boolean }

const point = new Vec3();

/** His head as the camera draws it now: every shown mesh on its `joint`, by its own points. */
export function headOnScreen(joint: Node): Seen {
  const camera = G.camera;
  camera.updateMatrixWorld(true);
  joint.updateWorldMatrix(true, true);
  const seen: Seen = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity, behind: false };
  const read = (node: Node): void => {
    if (!node.visible) return;
    const mesh = node as Mesh & { isSkinnedMesh?: boolean };
    const points = mesh.isMesh && !mesh.isSkinnedMesh ? mesh.geometry.getAttribute('position') : null;
    if (points) {
      const every = Math.max(1, Math.floor(points.count / POINTS));
      for (let i = 0; i < points.count; i += every) {
        point.fromBufferAttribute(points, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        if (point.z > -0.05) seen.behind = true;
        point.applyMatrix4(camera.projectionMatrix);
        const x = ((point.x + 1) / 2) * innerWidth;
        const y = ((1 - point.y) / 2) * innerHeight;
        seen.left = Math.min(seen.left, x);
        seen.right = Math.max(seen.right, x);
        seen.top = Math.min(seen.top, y);
        seen.bottom = Math.max(seen.bottom, y);
      }
    }
    for (const child of node.children) read(child);
  };
  read(joint);
  return seen;
}

/** the shapes of screen (width over height): an ultrawide, a desktop, an old 4:3, a tablet and a phone upright */
const SHAPES = [1720 / 720, 1600 / 900, 1024 / 768, 820 / 1180, 390 / 844];

/** The least room on one shape of screen: to the top or the foot (of its height), to a side (of its width). */
interface Least { over: number; overAt: number; beside: number; besideAt: number }

const percent = (share: number): string => `${(share * 100).toFixed(0)}%`;

/** Clearance between a villager’s head and the screen edges. */
export class HeadRoom {
  private readonly least: Least[] = SHAPES.map(() => ({ over: Infinity, overAt: 0, beside: Infinity, besideAt: 0 }));

  /** `lensFor`: how much wider the scene's lens is on a screen of a shape than on the lab's (its view's half height at
   *  one metre; 1 where it's the same). */
  constructor(private readonly lensFor: (shape: number) => number = () => 1) {}

  /** The head on `joint` in this frame, `at` seconds into the scene. */
  read(joint: Node, at: number): void {
    const head = headOnScreen(joint);
    const up = Math.max(innerHeight / 2 - head.top, head.bottom - innerHeight / 2) / innerHeight;
    const across = Math.max(innerWidth / 2 - head.left, head.right - innerWidth / 2) / innerHeight;
    const own = this.lensFor(innerWidth / innerHeight);
    SHAPES.forEach((shape, i) => {
      const least = this.least[i];
      const wider = this.lensFor(shape) / own;
      const over = 0.5 - up / wider;
      const beside = 0.5 - across / wider / shape;
      if (over < least.over) Object.assign(least, { over, overAt: at });
      if (beside < least.beside) Object.assign(least, { beside, besideAt: at });
    });
  }

  /** What was read, a line a shape, and what's wrong with it; `scene` names it. */
  tell(scene: string, lines: string[], problems: string[]): void {
    this.least.forEach((least, i) => {
      const line =
        `${scene}: his head on a screen ${SHAPES[i].toFixed(2)} wide: ${percent(least.over)} from the top or ` +
        `foot at ${least.overAt.toFixed(1)} s, ${percent(least.beside)} from a side at ${
          least.besideAt.toFixed(1)
        } s, ` +
        'at the least';
      lines.push(line);
      if (least.over < CLEAR.over || least.beside < CLEAR.beside) problems.push(line);
    });
  }
}
