// Painted at the UI scale. Reflections stay in the well so an item's own
// transparent silhouette, pickup mark and upgrade chevron stay legible.
import { cut, fern, metal } from './bookArt';
import { RARITIES } from '../data/items';
import { alpha, mix } from './kit/theme';
import type { Mark, Painted } from './kit/sheetRules';

type Context = CanvasRenderingContext2D;

function glint(c: Context, x: number, y: number, span: number, colour: string) {
  c.save();
  c.translate(x, y);
  c.scale(span, 4);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, '#fff9cb');
  g.addColorStop(0.16, colour);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.globalCompositeOperation = 'lighter';
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

export function engraving(c: Context, w: number, y: number, gem = true) {
  const g = c.createLinearGradient(0, 0, w, 0);
  for (const [t, a] of [[0, 0], [0.24, 0.65], [0.5, 1], [0.76, 0.65], [1, 0]]) g.addColorStop(t, alpha('#eeb75c', a));
  c.fillStyle = g;
  c.fillRect(0, y, w, 1);
  glint(c, w / 2, y, 22, '#ed8426');
  if (!gem) return;
  c.save();
  c.translate(w / 2, y);
  c.fillStyle = '#6b340d';
  c.fill(new Path2D('M-6 0L0 -5L6 0L0 6Z'));
  c.fillStyle = '#f09521';
  c.fill(new Path2D('M-5 0L0 -4L5 0L0 4Z'));
  c.fillStyle = '#fff4b3';
  c.fill(new Path2D('M-5 0L0 -4V0L3 0L0 2Z'));
  c.restore();
}

// Keep the point clear of the cut corner even during grid reflow. A single
// atlas tile sits above every upgrade, including items with wide silhouettes.
export const upgradeMark: Mark = {
  inset: ['72%', '72%', '7%', '7%'],
  picture: {
    key: 'gear-upgrade', size: [14, 14], shared: true,
    paint(c) {
      c.save();
      c.scale(14 / 32, 14 / 32);
      const edge = new Path2D('M16 3L30 24L29 27L16 22L3 27L2 24Z');
      c.lineJoin = 'round';
      c.strokeStyle = '#070905';
      c.lineWidth = 4;
      c.stroke(edge);
      c.fillStyle = '#063821';
      c.fill(edge);
      c.strokeStyle = '#e6b466';
      c.lineWidth = 1.6;
      c.stroke(edge);
      c.fillStyle = '#0fb958';
      c.fill(new Path2D('M16 5L28 24L16 20L4 24Z'));
      c.fillStyle = '#70ff91';
      c.fill(new Path2D('M16 5V20L4 24Z'));
      c.fillStyle = '#e4ffcb';
      c.fill(new Path2D('M16 5L4 24L16 10L24 17Z'));
      c.restore();
    },
  },
};

// The top edge is clear of the pickup dot and upgrade arrow. Keep a dark seat behind
// the stones so the rank also reads on gold items and with colour turned down.
function crown(c: Context, colour: string, rank: number) {
  const light = mix(colour, 0.38, '#ffffff');
  const edge = mix(colour, 0.45, '#130b07');
  const span = rank * 3 + 4;
  c.save();
  c.translate(32, 0);
  c.fillStyle = '#110c09';
  c.strokeStyle = edge;
  c.lineWidth = 1;
  const bezel = new Path2D(`M${-span} 1H${span}L${span - 4} 8H${4 - span}Z`);
  c.fill(bezel);
  c.stroke(bezel);
  for (let i = 0; i < rank; i++) {
    c.save();
    c.translate((i - (rank - 1) / 2) * 6, 4);
    c.fillStyle = colour;
    c.fill(new Path2D('M0 -3.5L2.55 0L0 3.5L-2.55 0Z'));
    c.fillStyle = light;
    c.fill(new Path2D('M0 -3.5V0H-2.55Z'));
    c.fillStyle = edge;
    c.fill(new Path2D('M0 3.5V0H2.55Z'));
    c.restore();
  }
  c.restore();
}

export function slotTrim(element: Element): Painted {
  const worn = element.classList.contains('eslot');
  const empty = element.classList.contains('lifted') || (worn ? element.classList.contains('empty')
    : !element.hasAttribute('data-item') && !element.classList.contains('tt-icon'));
  const colour = empty ? (worn ? '#b58a53' : '#845a35')
    : (element as HTMLElement).style.getPropertyValue('--c').trim() || '#ded8cc';
  const side = 64;
  return {
    key: 'gear-well-' + colour + empty, size: [side, side], shared: true,
    paint(c) {
      const shape = cut(side, side, 2, 5);
      const rank = empty ? 0 : RARITIES.findIndex((r) => r.color === colour) + 1;
      c.save();
      c.fillStyle = '#090606';
      c.fill(shape);
      const pool = c.createRadialGradient(31, 35, 1, 32, 31, 40);
      pool.addColorStop(0, empty ? '#231c16' : mix(colour, 0.24, '#262025'));
      pool.addColorStop(0.72, empty ? '#130f0d' : '#100e0e');
      pool.addColorStop(1, '#030203');
      c.fillStyle = pool;
      c.fill(shape);
      const lip = c.createLinearGradient(16, 0, 46, 64);
      for (const [at, amount] of [[0, 0.85], [0.12, 0.36], [0.22, 0.75], [0.38, 0.23],
        [0.65, 0.42], [0.83, 1], [0.92, 0.55], [1, 0.94]]) {
        lip.addColorStop(at, mix(colour, amount, '#180f0b'));
      }
      c.lineWidth = 3.8;
      c.strokeStyle = '#030203';
      c.stroke(shape);
      c.strokeStyle = lip;
      c.lineWidth = empty ? 1.25 : 1.85;
      c.stroke(shape);
      c.clip(shape);
      if (!empty) {
        const bounce = c.createLinearGradient(0, 44, 0, 64);
        bounce.addColorStop(0, 'transparent');
        bounce.addColorStop(1, alpha(colour, 0.32));
        c.fillStyle = bounce;
        c.fillRect(0, 44, 64, 20);
        glint(c, 44, 62, 18, colour);
      }
      c.restore();
      if (rank) crown(c, colour, rank);
    },
  };
}

export function brassButton(element: Element, w: number, h: number): Painted {
  const lit = element.classList.contains('active') || element.getAttribute('aria-expanded') === 'true';
  return {
    key: 'brass-control-' + lit, shared: true,
    paint(c) {
      c.save();
      c.globalAlpha = lit ? 1 : 0.63;
      c.lineWidth = 1.2;
      c.strokeStyle = metal(c, w, h);
      c.stroke(cut(w, h, 1, 4));
      if (lit) {
        glint(c, w * 0.35, 1, w * 0.29, '#fa861c');
        glint(c, w * 0.6, h - 1, w * 0.4, '#ff961e');
      }
      c.restore();
    },
  };
}

export function storeTitle(_: Element, w: number, h: number): Painted {
  return {
    key: 'inventory-heading',
    shared: true,
    paint(c) {
      c.save();
      c.translate(15, (h - 6) / 2 + 6);
      c.rotate(-2.05);
      c.scale(0.57, 0.57);
      fern(c, 27);
      c.restore();
      engraving(c, w, h - 2);
    },
  };
}

// A shallow enamel inset. Drawn in a fixed box so the crest stays round
// even where the stats column stretches across the whole screen.
const seals: Record<string, [string, string]> = {
  'Beta features': ['#7d5a2c', 'M-2 -7H2V-5H1.2V-1.4L5 4.6Q5.6 7 3.4 7H-3.4Q-5.6 7 -5 4.6L-1.2 -1.4V-5H-2ZM-1.4 1L-3.2 4H3.2L1.4 1Z'],
  Gameplay: ['#aa5b21', 'M0 -7L2 -5L5 -5L5 -2L7 0L5 2V5H2L0 7L-2 5H-5V2L-7 0L-5 -2V-5H-2ZM0 -3A3 3 0 1 0 0 3A3 3 0 1 0 0 -3'],
  Volume: ['#976023', 'M-6 -2H-3L1 -6V6L-3 2H-6ZM3 -4Q7 0 3 4L4 5Q9 0 4 -5Z'],
  Display: ['#9d5e28', 'M-6 -5H6V3H-6ZM-5 -4V2H5V-4ZM-1 3H1V5H4V6H-4V5H-1Z'],
  Graphics: ['#785432', 'M-6 -5H6V3H-6ZM-5 -4V2H5V-4ZM-1 3H1V5H4V6H-4V5H-1Z'],
  'Performance stats': ['#936321', 'M-6 5V0H-3V5ZM-1 5V-5H2V5ZM4 5V-2H6V5Z'],
  'Performance recording': ['#953829', 'M0 -5A5 5 0 1 1 0 5A5 5 0 1 1 0 -5'],
  'Slow-game reports': ['#94613a', 'M-6 -5H6V3H0L-4 6V3H-6ZM-4 -3V-2H4V-3ZM-4 0V1H2V0Z'],
  Profiler: ['#94613a', 'M-2 -7H2V-5H-2ZM0 -5A5.5 5.5 0 1 1 0 6A5.5 5.5 0 1 1 0 -5ZM-1 -3V2H3V0H1V-3Z'],
  Vitals: ['#ba3e32', 'M0 6C-2 4 -9 -1 -5 -5Q-2 -7 0 -3Q2 -7 5 -5C9 -1 2 4 0 6Z'],
  Offense: ['#db8028', 'M-6 4L-3 -1L-2 1L4 -6L6 -6L6 -4L-1 2L1 3L-4 6L-3 3Z'],
  Defense: ['#3b91b9', 'M-5 -4L0 -6L5 -4Q5 3 0 6Q-5 3 -5 -4Z'],
};

export function statHeading(element: Element, w: number, h: number): Painted {
  const title = element.textContent ?? '';
  const seal = element.matches('.dv-help h3')
    ? element.previousElementSibling
      ? ['#955924', 'M-7 -5H-3L-2 -7H2L3 -5H7V5H-7ZM3 0A3 3 0 1 0 -3 0A3 3 0 1 0 3 0']
      : ['#955924', 'M-6 -5L0 0L-6 5L-7 3L-3 0L-7 -3ZM0 3H7V5H0Z']
    : seals[title];
  return {
    key: 'attribute-' + title, shared: true,
    paint(c) {
      c.save();
      const wash = c.createLinearGradient(0, 0, w, 0);
      wash.addColorStop(0, '#4b3018');
      wash.addColorStop(0.55, '#261b11');
      wash.addColorStop(1, 'rgba(37,23,8,0)');
      c.fillStyle = wash;
      c.fill(cut(w, h, 0, 4));
      const rim = c.createLinearGradient(0, 0, w, 0);
      rim.addColorStop(0, '#6e4b29');
      rim.addColorStop(0.23, '#d8a156');
      rim.addColorStop(1, 'transparent');
      c.fillStyle = rim;
      c.fillRect(4, h - 1, w - 8, 1);
      if (seal) {
        c.translate(15, h / 2);
        const light = c.createRadialGradient(-2, -3, 0, 0, 0, 10);
        light.addColorStop(0, seal[0]);
        light.addColorStop(1, '#110a08');
        c.fillStyle = light;
        c.strokeStyle = '#d4a361';
        const bezel = new Path2D('M0 -10 L7 -7 L10 0 L7 7 L0 10 L-7 7 L-10 0 L-7 -7Z');
        c.fill(bezel);
        c.stroke(bezel);
        c.shadowColor = '#100500';
        c.shadowBlur = 2;
        c.shadowOffsetY = 1;
        c.fillStyle = '#ffebbc';
        c.fill(new Path2D(seal[1]), 'evenodd');
      }
      c.restore();
    },
  };
}

export function itemFrame(element: Element): Painted {
  const colour = (element as HTMLElement).style.getPropertyValue('--c').trim() || '#ecd49b';
  return {
    key: 'gear-card-' + colour, shared: true, size: [280, 200],
    paint(c) {
      c.save();
      const rim = c.createLinearGradient(0, 0, 280, 0);
      for (const [x, tone] of [[0, '#80512a'], [0.08, '#efbe6b'], [0.28, colour],
        [0.7, '#76411e'], [0.94, '#f3c777'], [1, '#744321']] as const) rim.addColorStop(x, tone);
      c.strokeStyle = rim;
      c.lineWidth = 1.5;
      c.stroke(cut(280, 200, 1, 6));
      c.strokeStyle = alpha(colour, 0.32);
      c.lineWidth = 0.8;
      c.stroke(cut(280, 200, 4, 5));
      glint(c, 38, 2, 36, colour);
      glint(c, 237, 198, 27, colour);
      c.restore();
    },
  };
}
