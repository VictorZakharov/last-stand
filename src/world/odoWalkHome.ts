import { HOUSES } from '../data/houses';
import { WALK } from '../data/tavern';
import { COTTAGES, ROADS, type Spot } from '../data/village';
import { atGate } from '../data/villageGrown';
import { CatmullRom3, Vec3 } from '../engine/api';
import { clamp, smooth } from '../util';
import { doorOf, footpathOf } from './villagePlan';

/** The kerb is diagonal. Wait with the front boot already angled down
 * the verge and finish turning towards the guest on the braking step. */
export function odoGreeting(time: number) {
  const ease = (from: number, duration: number) => smooth(clamp((time - from) / duration, 0, 1));
  const along = ease(0, 1.75);
  return {
    x: -1.19 + 1.16 * along,
    z: -2.39 - 0.54 * along,
    yaw: 1.52 + 0.48 * ease(0, 0.46) - 0.59 * ease(1.19, 0.82),
  };
}

/** Take the carriage road back to the fountain, round the basin and
 * follow the shop's own side street. Only the first turn depends on
 * where Odo stood when the conversation ended or was skipped. */
function route(x: number, z: number) {
  const shop = COTTAGES[HOUSES.merchant.cottage!];
  const path = footpathOf(shop)!;
  const [dx, dz] = doorOf(shop);
  const points: Spot[] = [
    [x, z], [x + 0.13, z + 0.43], [x - 0.23, z + 1.22], atGate(-0.55, 10.5),
    ...ROADS[0].points.slice(0, 3).reverse(), [3.65, 1.6], [0.77, 3.87], [-2.2, 4.45],
    ...path.slice(3).reverse().filter((_, i) => i % 4 === 0),
    [dx + Math.sin(shop.facing) * 0.48, dz + Math.cos(shop.facing) * 0.48],
  ];
  return new CatmullRom3(points.map(([px, pz]) => new Vec3(px, 0, pz)), false, 'centripetal');
}

/** Odo stays in the road's local frame even while the village and road
 * exchange origins under the camera. Turn into the first step, then
 * anticipate bends with his eyes before his feet turn. */
export class OdoWalkHome {
  private readonly path: CatmullRom3;
  private readonly length: number;
  private readonly point = new Vec3();
  private readonly ahead = new Vec3();
  private distance = 0;
  private pace = 0;
  x: number;
  z: number;
  glance = 0;

  constructor(x: number, z: number, public yaw: number, private town: { x: number; z: number }) {
    this.x = x;
    this.z = z;
    this.path = route(x + town.x, z + town.z);
    // Keep the short turning steps as even as the long straight by the square.
    this.path.arcLengthDivisions = (this.path.points.length - 1) * 64;
    this.length = this.path.getLength();
  }

  step(dt: number) {
    const left = this.length - this.distance;
    if (left <= 0) return true;
    const along = (m: number) => this.path.getPointAt(Math.min(1, (this.distance + m) / this.length), this.ahead);
    const turn = (p: Vec3) => {
      const diff = Math.atan2(p.x - this.x - this.town.x, p.z - this.z - this.town.z) - this.yaw;
      return Math.atan2(Math.sin(diff), Math.cos(diff));
    };
    this.yaw += clamp(turn(along(0.23)), -WALK.turn * dt, WALK.turn * dt);
    // When he turns away from the wagon the far point can be over his
    // opposite shoulder. Follow the first step until it comes into view.
    const first = turn(along(0.23));
    const look = turn(along(1.1));
    const ahead = clamp(1.4 - Math.abs(first), 0, 1);
    this.glance = clamp((first + (look - first) * ahead) * 0.65, -0.86, 0.86);
    const speed = Math.min(WALK.speed, Math.sqrt(2 * WALK.accel * left));
    this.pace = Math.min(this.pace + WALK.accel * dt, speed * Math.max(0, Math.cos(first)));
    this.distance = Math.min(this.length, this.distance + this.pace * dt);
    this.path.getPointAt(this.distance / this.length, this.point);
    this.x = this.point.x - this.town.x;
    this.z = this.point.z - this.town.z;
    return false;
  }
}
