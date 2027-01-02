// The village's land on the maps (villageMinimap.ts): the library's hill, the river with its two bridges, the kitchen
// garden with its greenhouse, and the farm's windmill, each where the world has it.
import { GARDEN, BEDS, SHED } from '../data/garden';
import { MILL, SAILS } from '../data/windmill';
import { BRIDGE, FOOTBRIDGE, HILL, RIVER, bridgeAt, library, riverLine } from '../world/villageLand';

const LOOK = {
  slope: 'rgba(214, 226, 150, .16)', brow: 'rgba(26, 34, 16, .4)', bank: '#77694a', deep: '#4f7f9e', shine: 'rgba(196, 222, 232, .4)',
  parapet: '#5d5648', stone: '#b3aa94', plank: '#a37c4c', rail: '#4a3422', bed: '#5a3f28', crop: '#7fa04a', fence: '#8a6840',
  thatch: '#a78f55', glass: '#a9c3a2', tower: '#a39b88', cap: '#6d5b46', sail: '#e6dcc0',
};

/** `points` as a line `wide` m across in `ink`. */
function line(c: CanvasRenderingContext2D, s: number, points: readonly (readonly [number, number])[], wide: number, ink: string): void {
  c.beginPath();
  points.forEach(([x, z], k) => (k ? c.lineTo(x * s, z * s) : c.moveTo(x * s, z * s)));
  c.lineWidth = wide * s;
  c.strokeStyle = ink;
  c.stroke();
}
/** `draw` in the frame of a thing at (x, z) turned `facing` in the world, a unit a metre. */
function placed(c: CanvasRenderingContext2D, s: number, x: number, z: number, facing: number, draw: () => void): void {
  c.save();
  c.translate(x * s, z * s);
  c.rotate(-facing);
  c.scale(s, s);
  draw();
  c.restore();
}

/** The hill and the river, under the roads. */
export function drawLand(c: CanvasRenderingContext2D, s: number): void {
  const { across, out, halfAcross, halfOut, round, slope } = HILL;
  placed(c, s, library.x, library.z, library.facing, () => {
    c.scale(library.size, library.size);
    for (const [far, ink] of [[slope * 0.8, LOOK.slope], [slope * 0.35, LOOK.slope]] as const) {
      c.beginPath();
      c.roundRect(across - halfAcross - far, out - halfOut - far, (halfAcross + far) * 2, (halfOut + far) * 2, round + far);
      c.fillStyle = ink;
      c.fill();
      c.lineWidth = 0.22;
      c.strokeStyle = LOOK.brow;
      c.stroke();
    }
  });
  c.save();
  c.lineCap = 'butt';
  line(c, s, riverLine, (RIVER.half + 0.95) * 2, LOOK.bank);
  line(c, s, riverLine, (RIVER.half + 0.45) * 2, LOOK.deep);
  line(c, s, riverLine, 0.35, LOOK.shine);
  c.restore();
}

/** What stands on it, over the roads: the bridges, the garden, the mill. */
export function drawFarm(c: CanvasRenderingContext2D, s: number): void {
  const deck = (x: number, z: number, way: readonly [number, number], half: number, wide: number, floor: string, side: string): void => {
    const ends = (off: number): [number, number][] => [-1, 1].map((e) => [x + way[0] * half * e - way[1] * off, z + way[1] * half * e + way[0] * off]);
    c.save();
    c.lineCap = 'butt';
    line(c, s, ends(0), wide * 2 + 0.5, side);
    line(c, s, ends(0), wide * 2, floor);
    c.restore();
  };
  deck(bridgeAt.x, bridgeAt.z, bridgeAt.way, BRIDGE.half * 0.72, BRIDGE.wide, LOOK.stone, LOOK.parapet);
  deck(FOOTBRIDGE.x, FOOTBRIDGE.z, FOOTBRIDGE.way, FOOTBRIDGE.half, FOOTBRIDGE.wide, LOOK.plank, LOOK.rail);
  placed(c, s, GARDEN.x, GARDEN.z, 0, () => {
    c.strokeStyle = LOOK.fence;
    c.lineWidth = 0.22;
    c.strokeRect(-GARDEN.halfX, -GARDEN.halfZ, GARDEN.halfX * 2, GARDEN.halfZ * 2);
    for (const { x, z, long, deep } of BEDS) {
      c.fillStyle = LOOK.bed;
      c.fillRect(x - long / 2, z - deep / 2, long, deep);
      c.fillStyle = LOOK.crop;
      for (const row of [-0.27, 0.27]) c.fillRect(x - long / 2 + 0.2, z + row * deep - 0.14, long - 0.4, 0.28);
    }
    const { x, z, halfX, halfZ } = SHED;
    c.fillStyle = LOOK.thatch;
    c.fillRect(x - halfX - 0.25, z - halfZ - 0.25, halfX * 2 + 0.5, halfZ + 0.25);
    c.fillStyle = LOOK.glass;
    c.fillRect(x - halfX - 0.25, z, halfX * 2 + 0.5, halfZ + 0.25);
  });
  placed(c, s, MILL.x, MILL.z, MILL.facing, () => {
    for (const [r, ink] of [[MILL.foot + 0.25, LOOK.tower], [MILL.top + 0.1, LOOK.cap]] as const) {
      c.fillStyle = ink;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.fill();
    }
    // (its sails as a map marks a mill: a cross, seen from before it and laid flat)
    c.lineCap = 'butt';
    for (const turn of [Math.PI / 4, -Math.PI / 4]) {
      c.beginPath();
      c.moveTo(-Math.cos(turn) * SAILS.long * 0.8, -Math.sin(turn) * SAILS.long * 0.8);
      c.lineTo(Math.cos(turn) * SAILS.long * 0.8, Math.sin(turn) * SAILS.long * 0.8);
      c.lineWidth = 0.62;
      c.strokeStyle = LOOK.sail;
      c.stroke();
    }
  });
}
