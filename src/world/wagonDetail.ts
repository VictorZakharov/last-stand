// Tall landmarks and the unbroken road stay in the scene. Only small
// ground cover that casts no shadow is grouped by its stretch of road.
import { Color, InstancedMesh, Mat4, Node } from '../engine/api/index.ts';
import { EAST_SILL, WAGON_END } from '../data/wagon';
import { asClutter } from './culling';

const SPAN = 40;
const FIRST = WAGON_END + SPAN / 2;
const LAST = Math.floor((EAST_SILL - WAGON_END) / SPAN);
const SCATTER = 6;
const SIGHT = 38;

/** Leave a safe forecourt on both sides of a crossing. The camera's Z
 * is in road space even when the active simulation is in town. */
export class RoadDetail {
  private readonly bands = Array.from({ length: LAST + 1 }, () => new Node());
  private readonly thickets: ((low: number, high: number) => void)[] = [];
  readonly wildlife: Node[] = [];
  private low = -Infinity;
  private high = Infinity;

  constructor(private readonly parent: Node) {
    parent.add(...this.bands);
  }

  /** Keep one draw per shrub shape. Repack only at a change of stretch,
   * from the original poses and tints so a return trip restores each one. */
  shrubs(mesh: InstancedMesh): void {
    const total = mesh.count;
    const poses = mesh.instanceMatrix.array.slice(), tints = mesh.instanceColor?.array.slice();
    mesh.computeBoundingSphere();
    this.parent.add(mesh);
    const select = (low: number, high: number) => {
      let count = 0;
      for (let i = 0; i < total; i++) {
        const z = poses[16 * i + 14];
        if (z < low || z > high) continue;
        for (let j = 0; j < 16; j++) mesh.instanceMatrix.array[16 * count + j] = poses[16 * i + j];
        if (tints && mesh.instanceColor) {
          for (let j = 0; j < 3; j++) mesh.instanceColor.array[3 * count + j] = tints[3 * i + j];
        }
        count++;
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    this.thickets.push(select);
    if (this.low !== -Infinity || this.high !== Infinity) select(this.low, this.high);
  }

  /** Group a set in one pass, keeping the builder's order within each
   * stretch so lower presets take the same mix of plants and pebbles. */
  add(mesh: InstancedMesh, plant = false): void {
    const slots = this.bands.map(() => [] as number[]);
    const pose = new Mat4(), tint = new Color();
    for (let i = 0; i < mesh.count; i++) {
      const z = mesh.instanceMatrix.array[16 * i + 14];
      // Stagger the far edge, so there is never a row across the lane.
      const offset = ((i * 0.618034 % 1) * 2 - 1) * SCATTER;
      const band = Math.floor((z + offset - WAGON_END) / SPAN);
      slots[Math.max(0, Math.min(LAST, band))].push(i);
    }
    slots.forEach((source, band) => {
      if (!source.length) return;
      const part = new InstancedMesh(mesh.geometry, mesh.material, source.length);
      part.name = mesh.name;
      part.receiveShadow = mesh.receiveShadow;
      Object.assign(part.userData, mesh.userData);
      source.forEach((at, i) => {
        mesh.getMatrixAt(at, pose);
        part.setMatrixAt(i, pose);
        if (mesh.instanceColor) {
          mesh.getColorAt(at, tint);
          part.setColorAt(i, tint);
        }
      });
      asClutter(part, plant);
      this.bands[band].add(part);
    });
  }

  /** At ground level retain every stem within SIGHT, with hysteresis so
   * a camera bob at the boundary cannot alternate visibility. */
  show(z: number, whole: boolean, far = Infinity): void {
    // The animals keep moving in cover. Their roots are in road space.
    // Reserve two metres for the animal and eight for a shadow.
    for (const animal of this.wildlife) {
      const range = far + 10 + (animal.visible ? 3 : 0);
      const visible = whole || Math.abs(z - animal.position.z) <= range;
      if (animal.visible !== visible) animal.visible = visible;
    }
    for (let i = 0; i < this.bands.length; i++) {
      const band = this.bands[i];
      const range = SIGHT + SPAN / 2 + SCATTER + (band.visible ? 3 : 0);
      const visible = whole || Math.abs(z - (FIRST + SPAN * i)) <= range;
      if (band.visible !== visible) band.visible = visible;
    }
    // Leave four metres for branches and sway, then another eight
    // before refreshing the visible interval to avoid camera bob.
    const reach = whole ? Infinity : far + 4;
    const low = z - reach, high = z + reach;
    if (low >= this.low && high <= this.high && this.low >= low - 16 && this.high <= high + 16) return;
    this.low = low - 8;
    this.high = high + 8;
    for (const select of this.thickets) select(this.low, this.high);
  }
}
