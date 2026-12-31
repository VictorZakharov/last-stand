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

  constructor(parent: Node) {
    parent.add(...this.bands);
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
  show(z: number, whole: boolean): void {
    for (let i = 0; i < this.bands.length; i++) {
      const band = this.bands[i];
      const range = SIGHT + SPAN / 2 + SCATTER + (band.visible ? 3 : 0);
      const visible = whole || Math.abs(z - (FIRST + SPAN * i)) <= range;
      if (band.visible !== visible) band.visible = visible;
    }
  }
}
