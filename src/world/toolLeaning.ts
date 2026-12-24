// A tool the tavern's keeper puts away (tavernKeeper.ts): leant toward its corner by his hand, let go a hand's width
// off the wall, and its top falls the last of the way. It leapt there from his side, and his empty hand reached after
// it (#1689, seen in `lab tavern --film poker`: no check read a tool as it left his hand).
import { Quat, Vec3, type Node } from '../engine/api';

/** how long the top takes to fall to the wall (s) */
const FALLS_FOR = 0.22;
const UP = new Vec3(0, 1, 0);

/** The tools on their way to the wall. */
export class ToolLeaning {
  private readonly falling = new Map<Node, { from: Vec3; turned: Quat; to: Vec3; leant: Quat; t: number }>();

  /** `tool` let go as it stands; `lean` stands it in its corner. Turned about its stick as he left it: laid as it was
   *  first stood there, a broom's flat head spun as he let it go. */
  letGo(tool: Node, lean: () => void): void {
    const from = tool.position.clone(), turned = tool.quaternion.clone();
    lean();
    const stick = UP.clone().applyQuaternion(turned), wall = UP.clone().applyQuaternion(tool.quaternion);
    const leant = new Quat().setFromUnitVectors(stick, wall).multiply(turned);
    this.falling.set(tool, { from, turned, to: tool.position.clone(), leant, t: 0 });
    this.stand(tool, 0);
  }

  /** `tool` taken up, or stood in its corner: no longer falling */
  taken(tool: Node): void {
    this.falling.delete(tool);
  }

  step(dt: number): void {
    for (const [tool, fall] of this.falling) {
      fall.t = Math.min(1, fall.t + dt / FALLS_FOR);
      this.stand(tool, fall.t ** 2);
      if (fall.t === 1) this.falling.delete(tool);
    }
  }

  private stand(tool: Node, share: number): void {
    const { from, turned, to, leant } = this.falling.get(tool)!;
    tool.position.lerpVectors(from, to, share);
    tool.quaternion.copy(turned).slerp(leant, share);
  }
}
