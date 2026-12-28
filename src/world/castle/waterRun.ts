// One pair of pails serves the kitchen, horses and forge. The rims are
// scenery, but each surface follows the water actually carried to it.
import { PLACES, STALLS, STALL_WIDE, STABLE_DEEP, type Stop, type WardSpot } from '../../data/castle';
import { COURT, inFrame, RAMP, within } from '../../data/castlePlan';
import type { Node } from '../../engine/api/index.ts';
import { plane } from '../../engine/api/shapes/index.ts';
import { keepApart } from '../rooms';
import { supplyRound } from './bayQueue';
import { add } from './kit';
import type { CastleMats } from './mats';
import { WASH } from './pailWater';
import { WaterLevel, PAIL_LITRES } from './waterLevel';

const stone = within(PLACES.stable, STALLS.length * STALL_WIDE / 2 + 0.9, STABLE_DEEP + 1, Math.PI / 2 - 0.2);
export const HORSES = { ...stone, turn: stone.turn + Math.PI / 2, top: 0.493, half: 0.8, depth: 0.23 };
export const FORGE_WATER = { x: -17.6, z: 5.8, turn: -Math.PI / 2, top: WASH.top, half: 0.94, depth: 0.225 };
export const WATER_SITES = [WASH, HORSES, FORGE_WATER];
type Site = typeof WASH;
const ramp: WardSpot[] = [[-22.4, -7.9], [-23.9, -4.1], ...RAMP.line.slice().reverse()];
const passages: WardSpot[][] = [
  [],
  [...ramp, [-8.3, 4.3], [-5.2, 6.45], [0.3, 9.46], [5.4, 10.2], [10.5, 8.2], [15.72, 8.6], [17.9, 11.19]],
  [...ramp, [-9.31, 4.03], [-11.64, 4.69], [-15.75, 5.8]],
];
const circuits = new WeakMap<Node, WaterRun>();
export function waterFor(carrier: Node) {
  return circuits.get(carrier);
}

function basin(group: Node, mats: CastleMats, site: Site, floor: number, use: number, initial: number) {
  const width = site.half * 2 - 0.04, depth = site.depth * 2 - 0.036;
  const area = width * depth * 1000;
  const stock = new WaterLevel(area * (site.top - floor), use, initial);
  const water = add(group, plane(width, depth).rotateX(-Math.PI / 2), mats.pool, site.x, 0, site.z);
  water.name = site === HORSES ? 'horse water' : site === WASH ? 'wash water' : 'forge supply';
  water.rotation.y = site.turn;
  keepApart(water);
  const base = (site === WASH ? COURT : 0) + floor;
  const draw = () => {
    water.position.y = base + stock.litres / area;
    water.visible = stock.litres > 0;
  };
  draw();
  return { site, stock, water, draw };
}

export class WaterRun {
  private stops: Stop[][];
  readonly troughs: ReturnType<typeof basin>[];
  private destination = 0;
  private next = 0;
  trips = 0;

  constructor(group: Node, mats: CastleMats, carrier: Node, kitchen: readonly Stop[]) {
    this.troughs = [
      basin(group, mats, WASH, 0.046, 0.172, 54),
      basin(group, mats, HORSES, 0.246, 0.079, 64),
      basin(group, mats, FORGE_WATER, 0.046, 0.072, 82),
    ];
    this.stops = WATER_SITES.map((site, i) => {
      if (!i) return [...kitchen];
      const [corner, ...way] = passages[i];
      const landing = way[way.length - 1];
      const home = way.slice(0, -1).reverse();
      const at = inFrame(site, 0, -0.71);
      return [
        kitchen[0],
        { ...kitchen[1], at: corner, facing: 0, secs: 2, via: way },
        { ...kitchen[2], at, facing: site.turn, via: [] },
        { ...kitchen[3], at: landing, facing: Math.PI, secs: 4.7,
          via: [...home, corner, kitchen[0].via![0]] },
      ];
    });
    circuits.set(carrier, this);
  }

  get target() { return this.troughs[this.destination]; }
  get away() { return this.destination !== 0; }

  /** Schedule the long trips in the gap between carts. A delay on the
   * incline must not send the next train down it into a laden yoke. */
  dispatch(hour: number) {
    const { open, time } = supplyRound(hour);
    const clear = !open || time > 54 && time < 165 || time > 400 && time < 1600;
    const order = [1, 0, 2, 0];
    const far = clear && hour < 20.35 && Math.abs(hour - 17.5) > 0.06;
    this.destination = far ? order[this.next] : 0;
    if (far) this.next = (this.next + 1) % order.length;
    this.trips++;
    return this.stops[this.destination];
  }

  use(dt: number) {
    for (const { stock, draw } of this.troughs) {
      stock.draw(dt);
      draw();
    }
  }

  pour(side: number, phase: number) {
    const { stock, draw } = this.target;
    stock.pour(side, phase);
    draw();
  }

  /** Wait with the beam on its forks rather than waste water over the rim. */
  get waitForSpace() {
    const { stock } = this.target;
    return Math.max(0, (2 * PAIL_LITRES - (stock.capacity - stock.litres)) / stock.use);
  }
}
