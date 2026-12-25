// The rack on Odo's shop's west wall that the forge's swords go to (from Kenneth: "Then Odo grabs the swords, and places
// them somwehre on a rack"): two oak posts with a pair of iron hooks each sword, the swords lying level across them one
// over another. Hung by odoRacks.ts; sold off one by one while nobody's in the shop, so it's empty by the next load.
import { type Mesh, Node } from '../engine/api/index.ts';
import { SHOP_RACK } from '../data/swordPickup';
import { Batch, type ForgeMats } from './forgeKit';
import { rackPlace, rackTurn } from './odoRacks';
import { DOOR, inShop, SHOP } from './shopWay';
import { swordMesh } from './smithTools';

/** where its two posts are along the wall from its middle, how thick a sword's blade lies on its hooks (m) */
const POSTS = 0.27, HOOK = { out: 0.15, r: 0.0065, under: 0.031 };
const OAK = [0x8a6446, 0x7c583c, 0x956e4e], IRON = 0x4a4c52;
/** how long a sword hangs before it's sold (s) */
export const SELLS = 80;

export class ShopRack {
  /** in the village's frame, as the men are (shopWay.ts `ShopStage`) */
  readonly node = new Node();
  /** how each sword hung lies: its hilt to the door (1) or away from it */
  readonly lies: (1 | -1)[] = [];
  private readonly swords: Mesh[];

  constructor(M: ForgeMats) {
    const { x, z, low, gap, slots } = SHOP_RACK, wood = new Batch(1, 5011), iron = new Batch(1, 5012), frame = new Node(), at = inShop(x, z);
    this.node.name = 'shop sword rack';
    frame.position.set(at.x, DOOR.step, at.z);
    frame.rotation.y = SHOP.facing;
    const foot = low - 0.16, top = low + (slots - 1) * gap + 0.17;
    for (const side of [-1, 1]) {
      const at = side * POSTS;
      wood.stand(0.045, top - foot, 0.075, 0.0225, foot, at, { edge: 0.006, rough: 0.002, tint: OAK[0] });
      wood.stand(0.058, 0.022, 0.094, 0.029, top, at, { edge: 0.005, rough: 0.001, tint: OAK[1] });
      for (let k = 0; k < slots; k++) {
        // (a hook out from an iron plate, its tip turned up)
        const y = low + k * gap - HOOK.under, tip = 0.045 + HOOK.out;
        iron.rod([0.04, y, at], [tip, y, at], HOOK.r, IRON);
        iron.rod([tip - 0.001, y - HOOK.r * 0.6, at], [tip + 0.006, y + 0.03, at], HOOK.r, IRON, HOOK.r * 0.6);
        iron.hewn(0.006, 0.05, 0.034, 0.047, y, at, { edge: 0.002, tint: IRON });
        iron.studs([[0.05, y + 0.017, at], [0.05, y - 0.017, at]], [1, 0, 0], 0.004, IRON);
      }
    }
    for (const y of [foot + 0.09, top - 0.09]) wood.hewn(0.028, 0.06, POSTS * 2, 0.016, y, 0, { edge: 0.005, rough: 0.002, tint: OAK[2], grain: 'z' });
    frame.add(wood.mesh(M.woodFree, 'shop rack frame'), iron.mesh(M.metal, 'shop rack hooks'));
    this.node.add(frame);
    this.swords = Array.from({ length: slots }, (_, k) => { const s = swordMesh(M, k); s.visible = false; this.node.add(s); return s; });
    this.node.traverse((o) => { o.userData.noMerge = true; });
  }

  hang(k: number, to: 1 | -1): void {
    const s = this.swords[k];
    s.position.copy(rackPlace(k, to).at);
    s.quaternion.copy(rackTurn(k, to));
    s.visible = true;
    s.updateMatrixWorld(true);
    this.lies.length = k;
    this.lies.push(to);
  }
  get hung(): number { return this.lies.length; }
  /** It holding `lies`, whatever hung there before. */
  fill(lies: readonly (1 | -1)[]): void {
    this.lies.length = 0;
    for (const s of this.swords) s.visible = false;
    lies.forEach((to, k) => this.hang(k, to));
  }
  /** The last of them sold. */
  sell(): void { if (this.lies.pop()) this.swords[this.lies.length].visible = false; }
}
