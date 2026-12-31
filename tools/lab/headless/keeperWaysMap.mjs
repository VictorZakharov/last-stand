// The tavern keeper's long ways drawn over the floor he fits on, a small plan each (`lab keeperday --parts ways`): the
// straight line, the way planned round each side of it, and whether the floor is open there. Drawn since a count of
// them alone read as his planner's fault what the room's walls and furniture shut (#1689).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { OUT } from '../node/paths.mjs';

/** the room drawn: its extents (m), and a plan's scale (px a m) */
const ROOM = { x0: -5.6, x1: 5.6, z0: -4, z1: 4 }, SCALE = 34;
/** the floor's cells (m), the gap round a plan and the room for its caption (px), and the plans a row */
const CELL = 0.05, GAP = 14, CAPTION = 44, ACROSS = 4;
const COLOURS = {
  floor: '#efe9dc',
  shut: '#8d8577',
  line: '#222222',
  left: '#1766c2',
  right: '#c8481f',
  text: '#1d1a15',
  open: '#1c7a34',
};
const WIDE = (ROOM.x1 - ROOM.x0) * SCALE, HIGH = (ROOM.z1 - ROOM.z0) * SCALE;

/** Why he has, or hasn't, a choice of sides on `way`. */
function verdict(way, openBoth) {
  if (openBoth(way)) return 'something between, open both sides';
  if (way.through) return 'nothing between: straight there';
  const shut = [!way.left && 'left', !way.right && 'right'].filter(Boolean);
  return `shut on the ${shut.join(' and ')}`;
}

/** The floor: light where he fits, dark where a wall, a table, a stool or the bar keeps him off. */
function floorPlan(fits) {
  const plan = createCanvas(WIDE, HIGH), pen = plan.getContext('2d');
  for (let x = ROOM.x0; x < ROOM.x1; x += CELL) {
    for (let z = ROOM.z0; z < ROOM.z1; z += CELL) {
      pen.fillStyle = fits(x + CELL / 2, z + CELL / 2) ? COLOURS.floor : COLOURS.shut;
      pen.fillRect((x - ROOM.x0) * SCALE, (z - ROOM.z0) * SCALE, CELL * SCALE + 0.5, CELL * SCALE + 0.5);
    }
  }
  return plan;
}

/** A way through `points` (room m) stroked in `colour`. */
function drawWay(pen, points, colour, { wide = 3, dash = [] } = {}) {
  pen.strokeStyle = colour;
  pen.lineWidth = wide;
  pen.setLineDash(dash);
  pen.beginPath();
  points.forEach(([x, z], i) => pen[i ? 'lineTo' : 'moveTo']((x - ROOM.x0) * SCALE, (z - ROOM.z0) * SCALE));
  pen.stroke();
}

/** Every pair of places once (a way back is its way there turned round), drawn; the picture's path. */
export function drawWays(ways, openBoth, fits) {
  const pairs = ways.filter((way) => !ways.some((other) => other.from === way.to && other.to === way.from
    && ways.indexOf(other) < ways.indexOf(way)));
  const rows = Math.ceil(pairs.length / ACROSS);
  const canvas = createCanvas(ACROSS * (WIDE + GAP) + GAP, rows * (HIGH + CAPTION + GAP) + GAP);
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const floor = floorPlan(fits);
  pairs.forEach((way, i) => {
    pen.save();
    pen.translate(GAP + (i % ACROSS) * (WIDE + GAP), GAP + Math.floor(i / ACROSS) * (HIGH + CAPTION + GAP));
    pen.drawImage(floor, 0, 0);
    if (way.left) drawWay(pen, [way.a, ...way.planned.left], COLOURS.left);
    if (way.right) drawWay(pen, [way.a, ...way.planned.right], COLOURS.right);
    drawWay(pen, [way.a, way.b], COLOURS.line, { wide: 1.5, dash: [6, 5] });
    pen.fillStyle = COLOURS.text;
    pen.font = 'bold 17px sans-serif';
    pen.fillText(`${way.from} to ${way.to}`, 0, HIGH + 18);
    pen.font = '16px sans-serif';
    pen.fillStyle = openBoth(way) ? COLOURS.open : COLOURS.text;
    pen.fillText(verdict(way, openBoth), 0, HIGH + 37);
    pen.restore();
  });
  const dir = join(OUT, 'keeperday');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'ways.png');
  writeFileSync(file, canvas.toBuffer('image/png'));
  return file;
}
