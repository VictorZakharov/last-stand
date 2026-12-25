// What a hero carries, never out of sight as he sits (from the owner: "gear should not disappear at all").
import { Mesh, type Node } from './sceneApi.ts';
import type { Lab } from './lab';

/** Whether `node` is drawn: itself and all it hangs from. */
function isDrawn(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** The meshes of `pieces` drawn now. */
function meshesDrawn(pieces: readonly Node[]): Mesh[] {
  const meshes: Mesh[] = [];
  for (const piece of pieces) {
    piece.traverse((node) => {
      if (node instanceof Mesh && isDrawn(node)) meshes.push(node);
    });
  }
  return meshes;
}

/** Whether he goes through a sit by a motion, in which he puts by what he carries. */
export const putsBy = (lab: Lab): boolean => !!lab.player.sitting.pose?.motion;

/** Whether `node` is out of his hand on purpose now: on the ground, on his back, or leaned (`userData.hung`). */
export function isHung(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (at.userData.hung) return true;
  return false;
}

/** The pieces he held as the sit began, seen on every frame of it. */
export class GearSeen {
  private readonly meshes: Mesh[];
  private readonly pieces: Node[];
  private gone = 0;
  private goneAt = '';

  constructor(lab: Lab) {
    this.pieces = (lab.model.stows?.() ?? []).map((each) => each.node);
    this.meshes = meshesDrawn(this.pieces);
  }

  observe(frame: string): void {
    if (!this.meshes.some((mesh) => !isDrawn(mesh))) return;
    this.gone++;
    this.goneAt ||= frame;
  }

  summary(): string {
    return `what he carries (${this.pieces.length} pieces, ${this.meshes.length} meshes) out of sight on ${this.gone} frames`;
  }

  problems(): string[] {
    return this.gone ? [`what he carries vanished on ${this.gone} frames (from ${this.goneAt})`] : [];
  }

  /** The canary: a piece hidden for a frame is caught, and is as it was after. True for a hero with nothing. */
  static caught(lab: Lab): boolean {
    const seen = new GearSeen(lab);
    const piece = seen.pieces[0];
    if (!piece) return true;
    const was = piece.visible;
    piece.visible = false;
    seen.observe('canary');
    piece.visible = was;
    return seen.gone === 1;
  }
}
