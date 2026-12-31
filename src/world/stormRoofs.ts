// A skirt of slates is a pair of planes. The same plane that stops rain
// gives the fall line and the lip for runoff. No raycast into the scenery,
// and no building under another room's coordinates catches a drop.
import { PLACES, STABLE_DEEP, STALL_WIDE, STALLS } from '../data/castle';
import { byFountain, ROTUNDA } from '../data/castleGarden';
import { GATE, groundAt, inFrame, WALLS, type Frame } from '../data/castlePlan';
import { COTTAGES, HALL, PORTICO, TERRACE } from '../data/village';
import { VILLAGE_ARCH } from '../data/villageGrown';
import { EAST_SILL, roadX } from '../data/wagon';
import { atSite, brokenBay, CROFT, HALT, PORCH } from '../data/wagonStops';
import { mulberry } from '../util';
import { COTTAGE, cottageHigh } from './villagePlan';

type Ward = 'village' | 'castle' | 'wagon';
type Lip = { x: number; y: number; z: number; sin: number; cos: number; phase: number; rate: number };
type Roof = {
  x: number; z: number; half: number; run: number; y: number; fall: number; reach: number;
  sin: number; cos: number; lips: Lip[]; sag: number; dome?: number;
};

function build(ward: Ward) {
  const roofs: Roof[] = [];
  const rng = mulberry(1259);
  // Local z runs from the high edge at 0 to the gutter at run.
  function slope(x: number, z: number, turn: number, half: number, run: number, high: number, y: number,
    sag = 0, n = Math.max(2, Math.round(1.42 * half))) {
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const lips: Lip[] = [];
    for (let i = 0; i < n; i++) {
      const u = half * (2 * (i + 0.18 + rng() * 0.64) / n - 1);
      lips.push({ x: x + u * cos + run * sin, z: z - u * sin + run * cos, y, sin, cos, phase: rng(), rate: 0.8 + rng() });
    }
    roofs.push({ x, z, half, run, y: high, fall: (high - y) / run, reach: Math.hypot(half, run), sin, cos, lips, sag });
  }
  function ridge(x: number, z: number, turn: number, half: number, run: number, high: number, y: number) {
    slope(x, z, turn, half, run, high, y);
    slope(x, z, turn + Math.PI, half, run, high, y);
  }
  // The beam's wooden cap stays in exactly the same place when crossing
  // the threshold swaps which side owns the coordinates (game/highroad).
  if (ward !== 'castle') {
    const { x, z, facing } = VILLAGE_ARCH;
    ridge(ward === 'wagon' ? roadX(EAST_SILL) : x, ward === 'wagon' ? EAST_SILL : z, facing, 3.47, 0.55, 5.04, 4.85);
  }
  if (ward === 'village') {
    // Hall roof (village.ts hallRoof): the overhang is measured down the slope.
    const back = HALL.wall - (HALL.half - HALL.inHalf), front = PORTICO.z + 0.5;
    const pitch = Math.atan2(2.8, HALL.half);
    const run = HALL.half + 0.6 * Math.cos(pitch) + 0.24 * Math.sin(pitch);
    const high = TERRACE.high + HALL.wallHigh + 2.8 + 0.24 / Math.cos(pitch);
    ridge(TERRACE.x, (back + front) / 2, Math.PI / 2, (front - back) / 2 + 0.6,
      run, high, high - run * Math.tan(pitch));
    for (const c of COTTAGES) {
      const { h, rise } = cottageHigh(c);
      const span = COTTAGE.d / 2 + COTTAGE.eave;
      const angle = Math.atan2(rise, span);
      const eave = h + COTTAGE.slate / 2 * Math.cos(angle);
      ridge(c.x, c.z, c.facing, (COTTAGE.w / 2 + COTTAGE.eave) * c.size,
        (span + COTTAGE.slate / 2 * Math.sin(angle)) * c.size,
        (h + rise + COTTAGE.slate / 2 / Math.cos(angle)) * c.size, eave * c.size);
    }
  } else if (ward === 'wagon') {
    // The porch's courses run across the main ridge (wagonStops.ts).
    ridge(CROFT.x, CROFT.z, 0, 2.54, 3.51, 4.68, 2.45);
    const rear = atSite(CROFT, 0, 2);
    slope(rear.x, rear.z, CROFT.s * Math.PI / 2, 1.77, PORCH.front + 0.54 - 2, PORCH.high + 0.81, PORCH.high + 0.09);
    // Follow the top face of each broken board right up to its torn
    // edge. Keep three streams along the eave, as on the intact strip.
    for (const [k, b] of brokenBay().boards.entries()) {
      const c = Math.cos(b.pitch), s = Math.sin(b.pitch);
      const top = atSite(HALT, b.u + (b.thick * s - b.length * c) / 2, b.v);
      const y = b.base + b.thick * (1 + c) / 2, rise = b.length * s / 2;
      slope(top.x, top.z, 0, b.width / 2, b.length * c, y + rise, y - rise, 0, k % 3 === 1 ? 1 : 0);
    }
  } else {
    ridge(GATE.x, GATE.z, 0, GATE.half, GATE.deep, WALLS.top, WALLS.top);
    // Broad eaves of the lean-tos (castle/roofing.ts), including their
    // upper-ward foundations. Thatch stands proud of the rafters.
    function shed(frame: Frame, w: number, depth: number, thatch = false) {
      const pitch = Math.atan2(1.25, depth);
      const length = Math.hypot(1.25, depth) + 0.6;
      const offset = thatch ? 0.12 : -0.02;
      const run = length * Math.cos(pitch);
      const centre = depth / 2 + 0.2 + offset * Math.sin(pitch);
      const y = groundAt(frame.x, frame.z) + 2.55 + 1.25 / 2 + 0.13 + offset * Math.cos(pitch);
      const drop = length * Math.sin(pitch) / 2;
      slope(...inFrame(frame, 0, centre - run / 2), frame.turn, w / 2 + 0.26, run, y + drop, y - drop);
    }
    shed(PLACES.stores, 5.8, 2.2);
    shed(PLACES.smithy, 7.4, 4.1);
    shed(PLACES.barracks, 11, 4.4);
    shed(PLACES.stable, STALLS.length * STALL_WIDE + 0.4, STABLE_DEEP, true);
    const m = PLACES.mews, floor = groundAt(m.x, m.z);
    slope(...inFrame(m, 0, 2.5), m.turn + Math.PI, 2.03, 2.28, floor + 2.97, floor + 2.31);
    // The traders' scalloped cloths and the deeper fly above Isolde.
    function cloth(f: Frame, half: number, back: number, front: number, y: number, drop: number, sag: number) {
      const top = y + groundAt(f.x, f.z);
      slope(...inFrame(f, 0, back), f.turn, half, front - back, top, top - drop, sag);
    }
    cloth(PLACES.provisions, 1.9, -0.92, 1.15, 2.46, 0.42, 0.09);
    cloth(PLACES.dyer, 1.7, -0.8, 1.06, 2.46, 0.38, 0.06);
    cloth(PLACES.table, 1.95, -1.994, 1.054, 2.7, 0.44, 0.2);
    // The rotunda is round. Trace the slate profile and drain at the rim,
    // keeping the open beds outside the columns exposed.
    const [x, z] = byFountain(ROTUNDA.east, 0), radius = ROTUNDA.r + 0.2;
    const y = groundAt(x, z) + ROTUNDA.high + 0.034 + 0.72;
    const lips = Array.from({ length: 12 }, (_, i) => {
      const a = Math.PI * i / 6, sin = Math.sin(a), cos = Math.cos(a);
      return { x: x + radius * sin, z: z + radius * cos, y, sin, cos, phase: rng(), rate: 0.8 + rng() };
    });
    roofs.push({ x, z, reach: radius, half: radius, y, lips, sin: 0, cos: 1, sag: 0, run: 0, fall: 0, dome: radius * 0.74 });
  }
  return roofs;
}

const plans: Partial<Record<Ward, Roof[]>> = {};
export function stormRoofs() {
  const near: Roof[] = [];
  // A downpour tests up to 2,200 drops a frame. Bin the nearby slopes
  // when the shower moves, retaining the whole eave list for runoff.
  const side = 12;
  const cells = Array.from({ length: side * side }, (): Roof[] => []);
  // Clamp both insertion and lookup so outlying gutters still match.
  const cell = (d: number) => Math.max(0, Math.min(side - 1, Math.floor(d / 4) + side / 2));
  let ward: Ward | undefined, lastX = Infinity, lastZ = Infinity;
  function prepare(place: Ward, x: number, z: number) {
    const changed = place !== ward;
    if (!changed && Math.abs(x - lastX) + Math.abs(z - lastZ) < 2) return false;
    ward = place; lastX = x; lastZ = z;
    near.length = 0;
    for (const r of plans[place] ??= build(place)) {
      if (Math.abs(x - r.x) < r.reach + 23 && Math.abs(z - r.z) < r.reach + 23) near.push(r);
    }
    if (near.length > 2) {
      for (const bin of cells) bin.length = 0;
      for (const r of near) {
        const span = r.reach + 0.00001;
        const x0 = cell(r.x - x - span), x1 = cell(r.x - x + span);
        const z0 = cell(r.z - z - span), z1 = cell(r.z - z + span);
        for (let j = z0; j <= z1; j++) {
          for (let i = x0; i <= x1; i++) cells[j * side + i].push(r);
        }
      }
    }
    return changed;
  }
  function at(x: number, z: number) {
    let y = -Infinity;
    const candidates = near.length <= 2 ? near : cells[cell(z - lastZ) * side + cell(x - lastX)];
    for (const r of candidates) {
      const dx = x - r.x, dz = z - r.z;
      if (r.dome) {
        const arc = 1 - (dx * dx + dz * dz) / (r.half * r.half);
        if (arc >= 0) y = Math.max(y, r.y + r.dome * Math.sqrt(arc));
        continue;
      }
      if (Math.abs(dx * r.cos - dz * r.sin) > r.half) continue;
      const down = dx * r.sin + dz * r.cos;
      if (down < -0.00001 || down > r.run) continue;
      const sag = r.sag && r.sag * Math.sin(Math.PI * down / r.run);
      y = Math.max(y, r.y - down * r.fall - sag);
    }
    return y;
  }
  return { prepare, at, near };
}
