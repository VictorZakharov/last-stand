// What `lab tavern` and `lab keeperday` read of the broom's head against the keeper's apron, while he has it in hand:
// how far any point of the apron's skirt is inside the straw. The broom was read against his body as a stick alone
// (`LimbsClear`), so its head, 24 cm wide at its foot, went through the skirt over his bent knees as he stood it up from
// a sweep, and only a reviewer of `lab tavern --film sweepOff` saw it (#1689).
import { Attribute, Mesh, Node, Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import { broomHeadAt } from '../../../src/world/tavernBroom';
import { Worst } from './keeperKit';

/** how far the skirt may go into the straw (m: straw bends, and leather gives) */
export const APRON_IN_BROOM_MOST = 0.02;

/** The broom's head against his apron, frame by frame. */
export class BroomOffApron {
  readonly into = new Worst();
  /** the frames read with the broom in his hand */
  frames = 0;
  private readonly at = new Vec3();

  read(keeper: Keeper, room: Node, doing: string): void {
    const broom = room.getObjectByName('broom');
    if (!broom || !isUnder(broom, keeper.root)) return;
    const skirt = keeper.root.getObjectByName('keeper apron skirt') as Mesh | undefined;
    if (!skirt) throw new Error('Missing keeper apron skirt');
    this.frames++;
    const points = skirt.geometry.attributes.position as Attribute;
    for (let i = 0; i < points.count; i++) {
      broom.worldToLocal(skirt.localToWorld(this.at.fromBufferAttribute(points, i)));
      const depth = intoHead(this.at);
      this.into.see(depth, () => `${(depth * 100).toFixed(1)} cm, ${doing}`);
    }
  }

  problems(): string[] {
    return this.into.value > APRON_IN_BROOM_MOST ? [`his broom's head went into his apron: ${this.into.at}`] : [];
  }

  said(): string {
    return `his broom's head in his apron (${this.frames} frames with it in hand): at most ${this.into.at || 'never'}`;
  }
}

/** how far inside the broom's head a place in the broom's own frame is (m, 0 outside it) */
function intoHead(at: Vec3): number {
  const head = broomHeadAt(at.y);
  if (!head) return 0;
  const share = Math.hypot(at.x / head.wide, at.z / head.thick);
  if (share >= 1) return 0;
  return share < 1e-6 ? head.thick : Math.hypot(at.x, at.z) * (1 / share - 1);
}

/** whether `thing` hangs under `root`: it's in his hand */
function isUnder(thing: Node, root: Node): boolean {
  for (let node: Node | null = thing.parent; node; node = node.parent) if (node === root) return true;
  return false;
}
