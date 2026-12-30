// The turn at Odo's door. The cart has to finish broadside to the shop with its tail at the steps.
import type { Cottage, Spot } from './village';

/** The southwest shop and the Northern Ridge plan use the same unloading manoeuvre. */
export function deliveryLane(shop: Pick<Cottage, 'x' | 'z' | 'facing'>, fire: Spot) {
  const c = Math.cos(shop.facing), s = Math.sin(shop.facing);
  const by = (across: number, out: number): Spot =>
    [shop.x + across * c + out * s, shop.z - across * s + out * c];
  const stop = by(3.48, 5.26);
  // On the river plan the shop faces north, beside the tavern. Turn in from the
  // west, keeping the cart inside the east watchtower and clear of both stoops.
  if (shop.x > 0) {
    const arrive: Spot[] = [[20, -8.2], [23.3, -9.1], by(1.6, 11.8), by(0.3, 10.1),
      by(-0.89, 7.44), by(-0.63, 5.54), by(0.84, 4.89), by(2.53, 5.13), stop];
    const leave: Spot[] = [stop, by(5.24, 5.98), [22.4, -5.1], [19.4, -7.1], [17.6, -8.5]];
    const walk: Spot[] = [by(0.14, 4.72), by(2.2, 6.1), [23.6, -5.6], [21.8, -7]];
    return { arrive, leave, walk };
  }
  // On the ridge plan the campfire lies across the return lane. Swing wide of the benches before turning north.
  const [x, z] = fire;
  const aroundFire = Math.hypot(stop[0] - x, stop[1] - z) < 6;
  const arrive: Spot[] = [
    by(0.4, 14.8), by(0.92, 11.77), by(-0.01, 9.25), by(-0.89, 7.44), by(-0.63, 5.54),
    by(0.84, 4.89), by(2.53, 5.13), stop,
  ];
  const leave: Spot[] = aroundFire ? [
    stop, [x + 0.5, z + 4.55], [x - 1.9, z + 4.65], [x - 4.1, z + 3.35], [x - 5.3, z + 0.55],
    [x - 4.8, z - 2.65], [x - 2.75, z - 4.7], [x + 0.2, z - 5.85], [-14.6, 4.2], [-12.6, 3.3],
  ] : [stop, by(4.89, 5.76), by(5.74, 6.94), by(5.02, 9.33), by(2.77, 12.49), [-12.6, 3.3]];
  const walk: Spot[] = [by(0.14, 4.72), by(-0.71, 8.23), by(0.29, 12.12)];
  return { arrive, leave, walk };
}
