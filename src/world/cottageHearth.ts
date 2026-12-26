// Each family made the piece over its own hearth. Nothing below the mantel projects into the walking lane.
import { Mesh, type Material, type Node } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import type { HOUSEHOLDS } from '../data/households';
import { box, drum, framed, onWall, piece, WINDOW, writing, type Mats } from './rooms';

type Cottage = keyof typeof HOUSEHOLDS;
type Brush = CanvasRenderingContext2D;

// A pulled-back curtain on each side of the opening. Pinch the folds at the tie, leaving the sill clear.
function curtains(wall: Node, M: Mats, cloth: Material, low: number, high: number) {
  const top = high + 0.21, drop = top - low + 0.04;
  drum(wall, 0.025, 0.025, 2.04, 0, top - 1.02, 0.17, M.oak, 8).rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) {
    box(wall, 0.065, 0.086, 0.19, side * 0.93, top - 0.05, 0.095, M.iron);
    drum(wall, 0.044, 0.061, 0.095, side * 1.036, top - 0.0475, 0.17, M.brass, 8).rotation.z = -side * Math.PI / 2;
    const fabric = plane(1, 1, 18, 10), p = fabric.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = 0.5 - p.getY(i), u = p.getX(i);
      const gather = Math.pow(Math.sin(Math.PI * t * 0.8), 3);
      const fold = Math.cos(6 * Math.PI * u);
      const x = side * (WINDOW.half + 0.147 + 0.11 * gather) + u * (0.50 - 0.35 * gather);
      p.setXYZ(i, x, top - drop * t + 0.024 * t * fold, 0.198 + (0.047 - 0.025 * gather) * fold);
    }
    fabric.computeVertexNormals();
    const panel = new Mesh(fabric, cloth);
    panel.receiveShadow = true;
    wall.add(panel);
    box(wall, 0.185, 0.055, 0.024, side * 0.706, top - drop * 0.625 - 0.03, 0.231, M.brass);
    drum(wall, 0.012, 0.038, 0.133, side * 0.65, top - drop * 0.625 - 0.14, 0.241, M.wax, 7);
  }
}

function oval(c: Brush, colour: string, x: number, y: number, w: number, h: number, angle = 0) {
  c.fillStyle = colour;
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
  c.fill();
}

// Two small landscapes: the river below the mill, and the orchard in the last light of the day.
function landscape(c: Brush, orchard: boolean) {
  const sky = c.createLinearGradient(0, 0, 0, 156);
  sky.addColorStop(0, orchard ? '#703747' : '#45687b');
  sky.addColorStop(0.68, orchard ? '#ed9559' : '#eac787');
  sky.addColorStop(1, '#ffe6aa');
  c.fillStyle = sky;
  c.fillRect(0, 0, 384, 256);
  oval(c, '#fff1b6', 102, 88, 39, 39);
  for (const [i, ink] of ['#96675e', '#66534b', '#354944', '#8e963e', '#48572d'].entries()) {
    c.fillStyle = ink;
    c.beginPath();
    c.moveTo(0, 256);
    for (let x = 0; x <= 384; x += 4) {
      c.lineTo(x, 116 + 24 * i + 19 * Math.sin(x * 0.017 + i * 4) + 5 * Math.sin(x / 13 + i));
    }
    c.lineTo(384, 256);
    c.fill();
  }
  if (orchard) {
    for (const [x, y, size] of [[61, 145, 0.62], [153, 135, 0.84], [279, 98, 1.3]]) {
      c.save();
      c.translate(x, y);
      c.scale(size, size);
      c.fillStyle = '#392620';
      c.fillRect(-6, 0, 12, 86);
      for (let i = 0; i < 13; i++) {
        oval(c, i < 7 ? '#203629' : '#667637', 39 * Math.sin(i * 2.4), 29 * Math.cos(i * 2.4), 29, 25);
      }
      for (let i = 0; i < 16; i++) {
        const x = 53 * Math.sin(i * 1.75), y = 36 * Math.cos(i * 2.37);
        oval(c, '#c94a27', x, y, 5, 6);
        oval(c, '#ffb74b', x - 1, y - 2, 2, 2);
      }
      c.restore();
    }
  } else {
    c.fillStyle = '#97c4b5';
    c.beginPath();
    c.moveTo(139, 140);
    c.bezierCurveTo(49, 177, 242, 174, 14, 256);
    c.lineTo(135, 256);
    c.bezierCurveTo(267, 161, 74, 176, 139, 140);
    c.fill();
    c.translate(266, 87);
    c.fillStyle = '#f3cf94';
    c.beginPath();
    c.moveTo(-16, -8); c.lineTo(16, -8); c.lineTo(27, 88); c.lineTo(-27, 88); c.fill();
    c.fillStyle = '#632d22';
    c.beginPath();
    c.moveTo(-24, -8); c.lineTo(0, -34); c.lineTo(24, -8); c.fill();
    c.fillRect(-7, 63, 14, 25);
    c.rotate(0.58);
    for (let n = 0; n < 4; n++) {
      c.fillStyle = '#372623';
      c.fillRect(-2, -78, 4, 80);
      c.fillStyle = '#fff2c7';
      c.fillRect(2, -78, 15, 55);
      c.rotate(Math.PI / 2);
    }
  }
}

// The dyers' sampler and the potters' glazed tiles share the village's eight-pointed star.
function pattern(c: Brush, woven: boolean) {
  const count = woven ? 4 : 6, size = 384 / count;
  c.fillStyle = woven ? '#852b46' : '#f8dda9';
  c.fillRect(0, 0, 384, 256);
  for (let y = 128; y < 256 + size; y += size) for (let j = 0; j < count; j++) {
    for (const cy of y === 128 ? [128] : [y, 256 - y]) {
      c.save();
      c.translate((j + 0.5) * size, cy);
      c.scale(size, size);
      c.strokeStyle = woven ? '#d99454' : '#5a8a86';
      c.lineWidth = 0.03;
      c.strokeRect(-0.49, -0.49, 0.98, 0.98);
      for (const [radius, tone] of [[0.35, woven ? '#f0b754' : '#196165'], [0.22, woven ? '#183452' : '#e2a957']] as const) {
        c.fillStyle = tone;
        for (let k = 0; k < 2; k++) {
          c.fillRect(-radius, -radius, radius * 2, radius * 2);
          c.rotate(Math.PI / 4);
        }
      }
      oval(c, woven ? '#ffdf98' : '#90361d', 0, 0, 0.115, 0.115);
      c.restore();
    }
  }
}

/** Dress the windows and mantel without changing the collision footprint of the room. */
export function cottageDetails(id: Cottage, group: Node, M: Mats, colours: Material[]) {
  for (const opening of HOUSES[id].windows ?? []) {
    const wall = onWall(group, id, opening.side, opening.x);
    curtains(wall, M, colours[id === 'gardener' ? 1 : 0], opening.low, opening.high);
  }
  const mount = piece(onWall(group, id, 'back'), 'mantel decoration');
  mount.position.z = 0.635;
  if (id === 'apiary') {
    // A honeycomb of wax-filled wooden frames.
    for (let i = 0; i < 7; i++) {
      const angle = i * Math.PI / 3, radius = i ? 0.529 : 0;
      const x = radius * Math.cos(angle), y = 2.31 + radius * Math.sin(angle);
      for (const [r, z, m] of [[0.30, 0.04, M.oak], [0.265, 0.085, M.brass],
        [0.229, 0.095, i % 2 ? colours[0] : M.wax]] as const) {
        const hex = drum(mount, r, r, 0.04, x, y - 0.02, z, m, 6);
        hex.rotation.x = Math.PI / 2;
      }
    }
  } else {
    const art = writing(M, 384, 256, 1.62, 1.08, true);
    art.write(c => {
      c.save();
      if (id === 'pottery' || id === 'dyehouse') pattern(c, id === 'dyehouse');
      else landscape(c, id === 'orchard');
      c.restore();
      c.strokeStyle = '#e1ab54';
      c.lineWidth = 7;
      c.strokeRect(4, 4, 376, 248);
    });
    framed(mount, M, art, 0, 2.32, 1.62, 1.08);
    if (id === 'dyehouse') {
      for (let i = -8; i <= 8; i++) drum(mount, 0.016, 0.032, 0.144, i * 0.095, 1.57, 0.048, colours[(i + 9) % 3], 6);
    }
  }
}
