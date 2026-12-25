// What a hero has let go of stays where it is, though each piece hangs from the hand that held it: his hands move on
// after it was placed (a mug raised, a chessman taken, lying back in a bed), and it went along with them.
import { Mat4, type Node } from '../engine/api/index.ts';

const _m = new Mat4();

export class KeptPlaces {
  /** each piece let go of: what it stays on (his chest), or the world, and its place there */
  private readonly places = new Map<Node, { on: Node | null; at: Mat4 }>();

  clear(): void { this.places.clear(); }

  /** `node` stays where it is now, on `on` or in the world. */
  keep(node: Node, on: Node | null): void {
    const at = this.places.get(node)?.at ?? new Mat4();
    if (on) at.copy(on.matrixWorld).invert().multiply(node.matrixWorld);
    else at.copy(node.matrixWorld);
    this.places.set(node, { on, at });
  }

  /** Each put back there, his joints as they now are. */
  putBack(root: Node): void {
    if (!this.places.size) return;
    root.updateMatrixWorld(true);
    for (const [node, { on, at }] of this.places) {
      _m.copy(node.parent!.matrixWorld).invert();
      if (on) _m.multiply(on.matrixWorld);
      _m.multiply(at).decompose(node.position, node.quaternion, node.scale);
      node.updateMatrixWorld(true);
    }
  }
}
