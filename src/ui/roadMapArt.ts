// The plan on the folding map. Work in metres, in the same dark inks as the village, before its paper wash.
import { ARCH, PLACES, SAND_R } from '../data/castle';
import { BEDS, byFountain, GARDEN, GARDEN_LINE } from '../data/castleGarden';
import { DITCH, GATE, GATE_AT, KEEP, RAMP, RING, STEPS, TERRACE, WALLS, type Spot } from '../data/castlePlan';
import { BANK, EAST_SILL, roadX, WAGON_END } from '../data/wagon';
import { CROFT, HALT } from '../data/wagonStops';
import { roadBeacons, roadTrees } from '../data/wagonWoods';
import { atGate } from '../data/villageGrown';
import { mulberry } from '../util';
import { onRoad, villageCentre, wardCentre, type MapPage } from './roadMap';
import { crown, PROP_LOOK } from './minimapPropKit';
import { keptByMaker } from '../core/canvasMaker';
import { canvasOf, readCtx2d } from '../core/textures';
import { mottleGround } from './villageMinimapDetail';

type Paint = CanvasRenderingContext2D;
const ink = '#1b1510', stone = '#847866', path = '#ac8963', slate = '#354659';

function line(g: Paint, points: readonly Spot[], width: number, color: string, fill?: string) {
  g.beginPath();
  for (const [x, z] of points) g.lineTo(x, z);
  if (fill) {
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }
  g.lineWidth = width;
  g.strokeStyle = color;
  g.stroke();
}

function dot(g: Paint, x: number, z: number, r: number, color: string) {
  g.beginPath();
  g.arc(x, z, r, 0, 2 * Math.PI);
  g.fillStyle = color;
  g.fill();
}

// Reuse a handful of the village painter's tree crowns across the wooded pass.
// The minimap's pixels and each recording of the folding sheet own distinct canvases.
const crownsHere = keptByMaker((): HTMLCanvasElement[] => []);
function tree(g: Paint, x: number, z: number, r: number) {
  const crowns = crownsHere();
  const id = Math.floor(Math.abs(x * 2 + z * 7)) % 7;
  if (!crowns[id]) {
    const picture = crowns[id] = canvasOf(96, 96);
    const c = readCtx2d(picture);
    c.translate(48, 48);
    c.scale(16, 16);
    crown(c, 2, 0.14, mulberry(62 + id * 127), PROP_LOOK.woodLeaf);
  }
  const edge = r * 1.5;
  g.drawImage(crowns[id], x - edge, z - edge, edge * 2, edge * 2);
}

function tower(g: Paint, x: number, z: number, r: number) {
  dot(g, x + 0.25, z + 0.55, r + 0.29, ink);
  dot(g, x, z, r, stone);
  for (let i = 0; i < 12; i++) {
    const angle = Math.PI * i / 6;
    dot(g, x + r * 0.86 * Math.cos(angle), z + r * 0.86 * Math.sin(angle), r * 0.14, '#c8bc9f');
  }
  dot(g, x, z, r * 0.69, ink);
  dot(g, x, z, r * 0.58, slate);
  dot(g, x - 0.16 * r, z - 0.19 * r, r * 0.3, '#718299');
}

function roof(g: Paint, x: number, z: number, w: number, h: number, turn: number, red = false) {
  g.save();
  g.translate(x, z);
  g.rotate(-turn);
  g.fillStyle = ink;
  g.fillRect(-w / 2 - 0.27, -h / 2 - 0.27, w + 0.65, h + 0.95);
  g.fillStyle = red ? '#722c1a' : slate;
  g.fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle = red ? '#a04b26' : '#607589';
  g.fillRect(-w / 2, -h / 2, w, h / 2);
  for (let d = -h / 2; d < h / 2; d += 0.66) line(g, [[-w / 2, d], [w / 2, d]], 0.12, 'rgba(12,16,18,.44)');
  line(g, [[-w / 2, 0], [w / 2, 0]], 0.25, '#bf9b5a');
  g.restore();
}

function highwarden(g: Paint) {
  line(g, DITCH.line, DITCH.half + 1.6, '#364b35');
  line(g, DITCH.line, DITCH.half, '#296389');
  line(g, DITCH.line, DITCH.half * 0.55, '#5496a7');
  g.setLineDash([1.8, 2.4, 0.6, 4.2]);
  line(g, DITCH.line, 0.35, '#d5ecdb');
  g.setLineDash([]);
  line(g, GARDEN_LINE, 1.4, '#283419', '#53602a');
  line(g, [[GARDEN.x0, GARDEN.z], byFountain(15, 0)], 3, path);
  line(g, [byFountain(0, -12), byFountain(0, 12)], 3, path);
  for (const bed of BEDS) line(g, bed.map(([x, z]) => byFountain(x, z)), 0.65, '#2d3016', '#873643');
  dot(g, GARDEN.x, GARDEN.z, 4.7, path);
  dot(g, GARDEN.x, GARDEN.z, 2.4, '#397a99');
  line(g, RING, 3.5, ink, '#637333');
  line(g, TERRACE, 1.5, stone);
  line(g, RAMP.line, RAMP.half * 2, path);
  line(g, [[GATE.x, GATE.z], [GATE.x, 9], [STEPS.x, 4], [STEPS.x, -5], [0, -13],
    [0, KEEP.z], [32, -20]], 4.8, path);
  line(g, [[-24, 3], [-24, -23], [-24, -47], [23, -48], [23, -20]], 3.5, path);
  for (const z of [1, 1.6, 2.2, 2.8]) line(g, [[-7.5, z], [-2.5, z]], 0.28, ink);
  for (const z of [-12, -12.6, -13.2, -13.8]) line(g, [[-3, z], [3, z]], 0.28, ink);
  dot(g, PLACES.sand.x, PLACES.sand.z, SAND_R, '#ba833c');
  dot(g, PLACES.well.x, PLACES.well.z, 2, stone);
  dot(g, PLACES.well.x, PLACES.well.z, 1.3, '#347395');
  for (const { x, z, turn } of [PLACES.smithy, PLACES.mews, PLACES.stable, PLACES.stores, PLACES.barracks]) {
    roof(g, x + 2.4 * Math.sin(turn), z + 2.4 * Math.cos(turn), 7.8, 4.1, turn, true);
  }
  for (const shop of [PLACES.bowyer, PLACES.dyer, PLACES.provisions]) roof(g, shop.x, shop.z, 3.3, 2, shop.turn);
  for (const dx of [-1.7, 1.7]) for (const dz of [-2, 2]) tree(g, PLACES.orchard.x + dx, PLACES.orchard.z + dz, 1.55);
  roof(g, KEEP.x, KEEP.z, KEEP.half * 2, KEEP.deep * 2, 0);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    tower(g, KEEP.x + dx * KEEP.turret.x, KEEP.z + dz * KEEP.turret.z, KEEP.turret.r);
  }
  const ring = [...RING, RING[0]];
  line(g, ring, WALLS.thick, stone);
  g.setLineDash([1.05, 0.8]);
  line(g, ring, 1.55, '#b6ab96');
  g.setLineDash([]);
  RING.forEach(([x, z], i) => { if (i !== GATE_AT) tower(g, x, z, 3.2); });
  line(g, [[GATE.x, GATE.z - 4], [GATE.x, BANK]], 5, path);
  for (const d of [-3, 3]) line(g, [[GATE.x + d, 29], [GATE.x + d, BANK]], 0.82, stone);
  for (let z = 30; z <= BANK; z += 0.7) line(g, [[GATE.x - 2.5, z], [GATE.x + 2.5, z]], 0.14, '#6d4a2e');
  for (const side of [-1, 1]) tower(g, GATE.x + side * GATE.drum.apart, GATE.drum.z, GATE.drum.r);
  dot(g, ARCH.x, ARCH.z, 1.48, '#2e4c92');
  dot(g, ARCH.x, ARCH.z, 0.9, '#70c6ff');
}

function route(g: Paint) {
  const lane: Spot[] = [];
  for (let z = WAGON_END; z <= EAST_SILL; z++) {
    const p = onRoad(roadX(z), z);
    lane.push([p.x, p.z]);
  }
  line(g, lane, 16, '#47532d');
  for (const t of roadTrees) {
    const p = onRoad(t.x, t.z);
    tree(g, p.x, p.z, 1.45 + t.r);
  }
  line(g, lane, 5.2, '#482e1e');
  line(g, lane, 4.3, '#b6844c');
  g.setLineDash([1.4, 1.3]);
  line(g, lane, 0.88, '#59371b');
  g.setLineDash([]);
  // A little yard with an intact clay roof, and a ruin with half its rafters left.
  for (const site of [CROFT, HALT]) {
    const p = onRoad(site.x, site.z);
    const road = onRoad(roadX(site.z), site.z);
    line(g, [[p.x, p.z], [road.x, road.z]], 1.8, '#b6844c');
    dot(g, p.x, p.z, 6.1, '#807244');
    g.save();
    g.translate(p.x, p.z);
    g.rotate(p.turn + Math.PI / 2);
    if (site === CROFT) {
      roof(g, 0, 0, 8.2, 6, 0, true);
      dot(g, 2.4, -1, 1.1, ink);
      dot(g, 2.4, -1, 0.68, '#dab590');
    } else {
      line(g, [[4, -3], [-4, -3], [-4, 3], [4, 3]], 1.55, ink, '#58432f');
      for (let i = 0; i < 4; i++) {
        const x = -3.4 + i * 2.2;
        line(g, [[x, -3], [x, i === 2 ? -1 : 2 - i]], 1.15, '#c4a26d');
      }
    }
    g.restore();
  }
  for (const beacon of roadBeacons) {
    const { x, z } = onRoad(beacon.x, beacon.z);
    line(g, [[x, z - 2.3], [x, z + 2.2]], 2.7, ink);
    line(g, [[x - 1.55, z + 2.2], [x + 1.55, z + 2.2]], 1.4, ink);
    dot(g, x, z - 1.5, 2.45, '#402415');
    dot(g, x, z - 1.5, 1.63, '#ffca69');
  }
}

/** Drawn over the village painter's woods, in the sheet's frame. */
export function paintRoad(g: Paint, page: MapPage) {
  g.lineJoin = g.lineCap = 'round';
  if (page === 'castle') {
    mottleGround(g, 1, 150, () => g.beginPath());
  }
  if (page !== 'village') {
    const rand = mulberry(221);
    const count = page === 'region' ? 1100 : 425;
    for (let i = 0; i < count; i++) {
      const x = page === 'region' ? 308 * rand() : -61 + 150 * rand();
      const z = page === 'region' ? 249 * rand() : -69 + 122 * rand();
      if (page === 'region' && Math.hypot(x - villageCentre[0], z - villageCentre[1]) < 54) continue;
      if (page === 'castle' && Math.abs(x - GATE.x) < 5 && z > GATE.z) continue;
      tree(g, x, z, 1.1 + rand() * 1.85);
    }
    g.save();
    if (page === 'region') {
      route(g);
      g.translate(...wardCentre);
    }
    highwarden(g);
    g.restore();
  }
  if (page !== 'castle') {
    if (page === 'region') g.translate(...villageCentre);
    for (const side of [-1, 1]) {
      line(g, [atGate(4.4 * side, 0), atGate(2.7 * side, 0), atGate(2.7 * side, 2.9)], 0.94, '#5a391f');
      dot(g, ...atGate(2.86 * side, 0), 0.6, '#b1824f');
    }
  }
}
