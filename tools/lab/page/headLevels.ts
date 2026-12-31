// One of the village's folk close up in every fineness he's grown in, from
// the same cameras in his room's light, however
// far off that one is meant for. A row a view, for judging how near the lighter ones come to the finest (`lab scholar
// --grown`, `lab folkheads`).
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Node } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import type { Fineness } from '../../../src/entities/models/person/growing';
import type { Worn } from '../../../src/entities/models/person/worn';
import { pointScale } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { headDrawn } from './headDrawn';
import { drawNow } from './light';
import { canvasOf, readOpaque } from './pixels';

/** the ways he's looked at: how far round from straight ahead (degrees) */
const VIEWS = { front: 0, 'three-quarter': 40, side: 88, back: 180 };
type View = keyof typeof VIEWS;
/** how far off the camera stands (m), how much it holds of him up and across (m), and how large it's shown (css px) */
const CLOSE = { away: 0.9, held: 0.42, shown: 720 };
/** what is asked of him to be drawn in each (pixels a metre: `SHOWN_FROM` in realHead.ts) */
const ASKED: Record<Fineness, number> = { near: Infinity, middle: 180, far: 1 };

/** Who's looked at: the joint his head turns on, and what he wears (a tree
 * from before it was grown has him `built`). */
export interface Looked { joint: Node; worn: Worn }

function look(joint: Node, degrees: number): void {
  joint.updateWorldMatrix(true, false);
  const ahead = new Vec3(0, 0, 1).transformDirection(joint.matrixWorld).setY(0).normalize();
  const face = joint.getWorldPosition(new Vec3()).addScaledVector(ahead, 0.03).add(new Vec3(0, 0.05, 0));
  const { camera } = G;
  const turn = (degrees * Math.PI) / 180;
  const from = new Vec3(
    ahead.x * Math.cos(turn) + ahead.z * Math.sin(turn), 0, ahead.z * Math.cos(turn) - ahead.x * Math.sin(turn),
  );
  camera.fov = (2 * Math.atan(CLOSE.held / 2 / CLOSE.away) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  camera.position.copy(face).addScaledVector(from, CLOSE.away);
  camera.lookAt(face);
  camera.updateMatrixWorld();
}

/** The triangles his head is drawn with now. */
function triangles(joint: Node): number {
  let count = 0;
  joint.traverseVisible((piece) => {
    if (piece instanceof Mesh) count += (piece.geometry.index ?? piece.geometry.attributes.position).count / 3;
  });
  return Math.round(count);
}

/** Him as he's drawn now, a picture a view, each named `head`. */
export class Levels {
  private readonly rows = new Map<View, Pictured['tiles']>();
  private readonly counted: string[] = [];

  /** Him in one `fineness`, or as he's built. */
  take(lab: Lab, { joint, worn }: Looked, head: 'built' | Fineness): void {
    if (head !== 'built') worn.real!.seenFrom(pointScale() / ASKED[head]);
    const { fov } = G.camera;
    for (const view of Object.keys(VIEWS) as View[]) {
      look(joint, VIEWS[view]);
      drawNow(lab);
      const box = { left: (innerWidth - innerHeight) / 2, top: 0, width: innerHeight, height: innerHeight };
      const large = document.createElement('canvas');
      large.width = CLOSE.shown;
      large.height = CLOSE.shown;
      large.getContext('2d')!.drawImage(canvasOf(readOpaque(box)), 0, 0, CLOSE.shown, CLOSE.shown);
      const tiles = this.rows.get(view) ?? [];
      tiles.push({ view: head, png: large.toDataURL(), width: CLOSE.shown, height: CLOSE.shown });
      this.rows.set(view, tiles);
    }
    G.camera.fov = fov;
    G.camera.updateProjectionMatrix();
    this.counted.push(`${head} ${Math.round(triangles(headDrawn(joint, worn)) / 1000)}k`);
  }

  /** The pictures, a row a view, and the line that says what each head weighs. */
  tell(moments: Pictured[]): string {
    for (const [view, tiles] of this.rows) moments.push({ label: `levels-${view}`, tiles, notes: this.counted });
    return `his head's triangles close up: ${this.counted.join(', ')}`;
  }
}

