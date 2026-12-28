// Individual measures follow the liquid round the kettle. As the spoon
// breaks the surface it pushes them aside, carrying a root in its bowl.
import { Color, InstancedMesh, Mat4, Quat, Vec3, type Geometry, type Material, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { keepApart } from '../rooms';
import { SENT } from './dayBook';
import type { Meal } from './kitchenIssue';
import { add } from './kit';
import type { CastleMats } from './mats';

const up = new Vec3(0, 1, 0);
const across = new Vec3(1, 0, 0);

function pieces(parent: Node, name: string, shape: Geometry, mat: Material, count: number) {
  const mesh = new InstancedMesh(shape, mat, count);
  mesh.name = name;
  keepApart(mesh);
  parent.add(mesh);
  return mesh;
}

export class Stew {
  private readonly roots: InstancedMesh;
  private readonly meat: InstancedMesh;
  private readonly oil: InstancedMesh;
  private readonly reserve: InstancedMesh;
  private readonly slices: { mesh: InstancedMesh; index: number; at: Vec3; point: Vec3; turn: Quat; size: Vec3 }[] = [];
  private readonly bowl = new Vec3();
  private readonly shaft = new Vec3();
  private readonly matrix = new Mat4();
  private meal?: Meal;

  constructor(private readonly pot: Node, private readonly scoop: Node, mats: CastleMats) {
    this.roots = pieces(pot, 'cut roots', shapes.cylinder(0.021, 0.019, 0.014, 9), mats.crumb, SENT.chest);
    this.meat = pieces(pot, 'salt pork', shapes.roundedBox(0.031, 0.019, 0.038, 1, 0.005), mats.crumb, SENT.barrel);
    for (let i = 0; i < SENT.chest; i++) {
      this.roots.setColorAt(i, new Color([0xfe961d, 0xffd897, 0xfff1d2, 0x91ac47, 0xfb9035][i % 5]));
    }
    for (let i = 0; i < SENT.barrel; i++) this.meat.setColorAt(i, new Color(i % 2 ? 0xab7263 : 0xbc6555));
    const drop = shapes.sphere(0.018, 9, 4).scale(1, 0.115, 0.78);
    this.oil = pieces(pot, 'new oil', drop, mats.cheese, SENT.basket);
    this.reserve = pieces(pot, 'reserve oil', drop, mats.ochre, SENT.basket);
    const broth = add(scoop, shapes.circle(0.044, 14).rotateX(-Math.PI / 2), mats.clay, 0, 0.009, 0);
    broth.name = 'ladle broth';
    const portion = (mesh: InstancedMesh, index: number, k: number) => {
      const angle = k * 2.4 + 0.12 * Math.sin(k * 7.2), r = Math.sqrt((k + 0.5) / 36) * 0.248;
      const at = new Vec3(r * Math.cos(angle), -0.003 + 0.002 * Math.sin(k * 1.24), r * Math.sin(angle));
      const turn = new Quat().setFromAxisAngle(up, angle + 0.36);
      if (k < 30) turn.multiply(new Quat().setFromAxisAngle(across, 0.31 * Math.sin(k * 1.81)));
      const size = new Vec3(0.78 + 0.09 * (index % 4), 1, 0.65 + 0.13 * (k % 4));
      this.slices.push({ mesh, index, at, point: at.clone(), turn, size });
    };
    for (let i = 0; i < SENT.chest; i++) portion(this.roots, i, i + Math.floor(i / 2));
    for (let i = 0; i < SENT.barrel; i++) portion(this.meat, i, i * 3 + 2);
    for (let i = 0; i < SENT.basket; i++) {
      portion(this.oil, i, i + 30);
      portion(this.reserve, i, i + 30);
    }
  }

  supply(meal: Meal): void {
    if (this.meal === meal) return;
    this.meal = meal;
    this.roots.count = meal.roots;
    this.meat.count = meal.meat;
    this.oil.count = meal.oil - meal.reserveOil;
    this.reserve.count = meal.reserveOil;
    this.stir(0, false);
  }

  stir(work: number, skim: boolean, dt = 0): void {
    const { bowl, shaft, matrix } = this;
    this.pot.worldToLocal(this.scoop.getWorldPosition(bowl));
    // The bowl is submerged while stirring. Follow the point where the
    // sloping handle actually meets the surface, including at rest.
    this.pot.worldToLocal(this.scoop.parent!.getWorldPosition(shaft)).sub(bowl).normalize();
    const relax = dt ? 1 - Math.exp(-7 * dt) : 1;
    for (const { mesh, index, at, point, turn, size } of this.slices) {
      if (index >= mesh.count) continue;
      point.lerp(at, relax);
      if (skim && work && mesh === this.roots && !index) {
        point.copy(at);
        point.lerp(bowl, work);
        // Seat the slice in the broad half of the spoon, opposite the handle.
        point.x -= shaft.x * work * 0.022;
        point.z -= shaft.z * work * 0.022;
        point.y += work * 0.011;
      } else {
        if (skim) displace(point, bowl, 0.084 * work);
        // Clear a tilted cylinder at this slice's height. A circular hole
        // in the surface let the underside of the handle cut into the food.
        const t = (point.y - bowl.y) / shaft.y;
        const x = point.x - bowl.x - shaft.x * t;
        const z = point.z - bowl.z - shaft.z * t;
        const squared = x * x + z * z - (x * shaft.x + z * shaft.z) ** 2;
        displaceFromShaft(point, x, z, squared);
      }
      mesh.setMatrixAt(index, matrix.compose(point, turn, size));
    }
    for (const mesh of [this.roots, this.meat, this.oil, this.reserve]) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

function displaceFromShaft(point: Vec3, x: number, z: number, squared: number): void {
  if (squared >= 0.041 ** 2) return;
  const spread = 0.041 / Math.sqrt(Math.max(squared, 1e-10)) - 1;
  point.x += x * spread;
  point.z += z * spread;
}

function displace(point: Vec3, centre: Vec3, radius: number): void {
  const dx = point.x - centre.x, dz = point.z - centre.z;
  const distance = Math.hypot(dx, dz);
  if (distance >= radius) return;
  const spread = (radius - distance) / Math.max(distance, 0.0001);
  point.x += dx * spread;
  point.z += dz * spread;
}
