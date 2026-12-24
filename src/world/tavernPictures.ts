// The Ember & Oak's pictures: eight small paintings, samplers and charts on one sheet, each hung in a frame of its own
// (one material and one draw for them all).
import { type LitMaterial, Mesh, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';
import { box, type Mats } from './rooms';

/** a picture's pixels on the sheet, the sheet's columns and rows */
const CELL = 192, ACROSS = 4, DOWN = 2;
type Paint = (cx: CanvasRenderingContext2D, rng: () => number) => void;

/** Hills one behind another under a sky, `far` to `near`. */
function hills(cx: CanvasRenderingContext2D, rng: () => number, sky: readonly [string, string], tones: readonly string[]): void {
  const n = CELL, air = cx.createLinearGradient(0, 0, 0, n * 0.7);
  air.addColorStop(0, sky[0]);
  air.addColorStop(1, sky[1]);
  cx.fillStyle = air;
  cx.fillRect(0, 0, n, n);
  tones.forEach((tone, k) => {
    const base = n * (0.45 + (k / tones.length) * 0.42), phase = rng() * 6;
    cx.fillStyle = tone;
    cx.beginPath();
    cx.moveTo(0, n);
    for (let x = 0; x <= n; x += 4) cx.lineTo(x, base + Math.sin(x * 0.03 + phase) * 11 + Math.sin(x * 0.071 + phase * 2) * 5);
    cx.lineTo(n, n);
    cx.fill();
  });
}

function pine(cx: CanvasRenderingContext2D, x: number, foot: number, high: number, tone: string): void {
  cx.fillStyle = tone;
  for (let k = 0; k < 4; k++) {
    const y = foot - high * (0.15 + k * 0.21), half = high * 0.24 * (1 - k * 0.21);
    cx.beginPath();
    cx.moveTo(x - half, y); cx.lineTo(x, y - high * 0.34); cx.lineTo(x + half, y);
    cx.fill();
  }
}

const PAINTINGS: readonly Paint[] = [
  // the valley at dawn
  (cx, rng) => {
    hills(cx, rng, ['#5a7ba0', '#f0c890'], ['#8a92a4', '#5f7a6a', '#3d5a3a', '#2c4028']);
    for (let k = 0; k < 9; k++) pine(cx, 12 + k * 21 + rng() * 8, 168 + rng() * 14, 34 + rng() * 22, '#1e3020');
  },
  // the tavern itself by night, its windows lit
  (cx, rng) => {
    hills(cx, rng, ['#101a34', '#2c3a5c'], ['#1c2840', '#182420']);
    cx.fillStyle = '#e8e4c8';
    cx.beginPath(); cx.arc(148, 38, 13, 0, 7); cx.fill();
    cx.fillStyle = '#4a3626'; cx.fillRect(48, 92, 92, 62);
    cx.fillStyle = '#251a16';
    cx.beginPath(); cx.moveTo(36, 96); cx.lineTo(94, 48); cx.lineTo(152, 96); cx.fill();
    cx.fillStyle = '#ffc860';
    for (const [x, y] of [[60, 104], [88, 104], [116, 104], [60, 128], [116, 128]]) cx.fillRect(x, y, 13, 14);
    cx.fillStyle = '#6a3a1c'; cx.fillRect(86, 126, 17, 28);
  },
  // a jug of poppies
  (cx, rng) => {
    cx.fillStyle = '#3a2c22'; cx.fillRect(0, 0, CELL, CELL);
    cx.fillStyle = '#6e4a2c'; cx.fillRect(0, 142, CELL, 50);
    cx.fillStyle = '#c8b898';
    cx.beginPath(); cx.ellipse(96, 134, 27, 32, 0, 0, 7); cx.fill();
    cx.fillRect(83, 92, 26, 20);
    for (let k = 0; k < 14; k++) {
      const x = 96 + (rng() - 0.5) * 104, y = 66 + (rng() - 0.5) * 62;
      cx.strokeStyle = '#4e6a34'; cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo(96, 96); cx.lineTo(x, y); cx.stroke();
      cx.fillStyle = ['#c03a22', '#d86a2c', '#e8c060'][k % 3];
      cx.beginPath(); cx.arc(x, y, 8 + rng() * 5, 0, 7); cx.fill();
      cx.fillStyle = '#2a1812';
      cx.beginPath(); cx.arc(x, y, 2.6, 0, 7); cx.fill();
    }
  },
  // a sampler in cross-stitch: a border, a tree, two birds
  (cx) => {
    cx.fillStyle = '#e2d6b8'; cx.fillRect(0, 0, CELL, CELL);
    const stitch = (x: number, y: number, tone: string): void => { cx.fillStyle = tone; cx.fillRect(x * 8 + 1, y * 8 + 1, 6, 6); };
    for (let k = 1; k < 23; k++) for (const [x, y] of [[k, 1], [k, 22], [1, k], [22, k]]) stitch(x, y, k % 2 ? '#9a3224' : '#34567a');
    for (let y = 5; y < 16; y++) for (let x = 12 - Math.floor((y - 4) / 2); x <= 11 + Math.floor((y - 4) / 2); x++) stitch(x, y, (x + y) % 5 ? '#4a6e3a' : '#b03a28');
    for (let y = 16; y < 19; y++) for (const x of [11, 12]) stitch(x, y, '#6a4428');
    for (const [x, s] of [[4, 1], [19, -1]]) for (const [dx, dy] of [[0, 14], [s, 14], [s, 13], [2 * s, 13], [0, 15], [-s, 14]]) stitch(x + dx, dy, '#34567a');
  },
  // a chart of the roads
  (cx, rng) => {
    cx.fillStyle = '#d8c294'; cx.fillRect(0, 0, CELL, CELL);
    for (let k = 0; k < 240; k++) { cx.fillStyle = `rgba(90,56,24,${rng() * 0.08})`; cx.fillRect(rng() * CELL, rng() * CELL, 9, 5); }
    cx.strokeStyle = '#3e5f78'; cx.lineWidth = 5;
    cx.beginPath(); cx.moveTo(0, 60); cx.bezierCurveTo(70, 30, 70, 130, 192, 150); cx.stroke();
    cx.strokeStyle = '#6a3018'; cx.lineWidth = 2; cx.setLineDash([6, 4]);
    cx.beginPath(); cx.moveTo(22, 168); cx.quadraticCurveTo(90, 120, 120, 40); cx.stroke();
    cx.setLineDash([]);
    cx.fillStyle = '#4a3018';
    for (let k = 0; k < 12; k++) {
      const x = 118 + (k % 4) * 17, y = 70 + Math.floor(k / 4) * 17;
      cx.beginPath(); cx.moveTo(x - 7, y); cx.lineTo(x, y - 13); cx.lineTo(x + 7, y); cx.fill();
    }
    cx.fillStyle = '#a02a18'; cx.fillRect(16, 162, 11, 11); cx.fillRect(114, 34, 11, 11);
    cx.strokeStyle = '#4a3018'; cx.strokeRect(6, 6, 180, 180);
  },
  // a stag at the wood's edge
  (cx, rng) => {
    hills(cx, rng, ['#8a6a4a', '#e0b878'], ['#7a7048', '#4e5230']);
    for (let k = 0; k < 5; k++) pine(cx, 8 + k * 17, 150 + rng() * 12, 76, '#2a3420');
    cx.fillStyle = '#4a2c1a';
    cx.beginPath(); cx.ellipse(130, 126, 27, 13, 0, 0, 7); cx.fill();
    for (const x of [110, 118, 142, 150]) cx.fillRect(x, 132, 4, 32);
    cx.beginPath(); cx.moveTo(108, 122); cx.lineTo(98, 92); cx.lineTo(108, 90); cx.lineTo(122, 118); cx.fill();
    cx.fillRect(88, 86, 20, 10);
    cx.strokeStyle = '#d8c090'; cx.lineWidth = 2.5;
    for (const s of [-1, 1]) { cx.beginPath(); cx.moveTo(102, 87); cx.lineTo(102 + s * 13, 68); cx.lineTo(102 + s * 8, 50); cx.moveTo(102 + s * 13, 68); cx.lineTo(102 + s * 23, 57); cx.stroke(); }
  },
  // an old innkeeper's likeness
  (cx) => {
    const dim = cx.createRadialGradient(96, 84, 20, 96, 96, 130);
    dim.addColorStop(0, '#6a5034'); dim.addColorStop(1, '#1c1410');
    cx.fillStyle = dim; cx.fillRect(0, 0, CELL, CELL);
    cx.fillStyle = '#5a2620'; cx.beginPath(); cx.ellipse(96, 190, 66, 62, 0, 0, 7); cx.fill();
    cx.fillStyle = '#e4d8bc'; cx.beginPath(); cx.moveTo(78, 134); cx.lineTo(96, 166); cx.lineTo(114, 134); cx.fill();
    cx.fillStyle = '#c89a74'; cx.beginPath(); cx.ellipse(96, 88, 27, 35, 0, 0, 7); cx.fill();
    cx.fillStyle = '#9a8c7c';
    cx.beginPath(); cx.ellipse(96, 112, 25, 23, 0, 0, Math.PI); cx.fill();
    cx.beginPath(); cx.ellipse(96, 64, 30, 19, 0, Math.PI, 0); cx.fill();
    cx.fillStyle = '#2a1c14'; cx.fillRect(83, 83, 6, 4); cx.fillRect(103, 83, 6, 4); cx.fillRect(88, 109, 16, 3);
  },
  // a boat on the lake at sunset
  (cx) => {
    const air = cx.createLinearGradient(0, 0, 0, CELL);
    air.addColorStop(0, '#34406a'); air.addColorStop(0.5, '#e08a4a'); air.addColorStop(0.52, '#7a5a5c'); air.addColorStop(1, '#22304a');
    cx.fillStyle = air; cx.fillRect(0, 0, CELL, CELL);
    cx.fillStyle = '#ffd890'; cx.beginPath(); cx.arc(128, 90, 13, 0, 7); cx.fill();
    for (let k = 0; k < 8; k++) cx.fillRect(116 - k, 104 + k * 9, 24 + k * 2 - (k % 3) * 6, 2);
    cx.fillStyle = '#2a1a14';
    cx.beginPath(); cx.moveTo(38, 122); cx.lineTo(92, 122); cx.lineTo(82, 136); cx.lineTo(48, 136); cx.fill();
    cx.fillStyle = '#d8c8a4'; cx.beginPath(); cx.moveTo(66, 62); cx.lineTo(66, 116); cx.lineTo(94, 116); cx.fill();
  },
];
/** what each picture shows, by its place on the sheet */
export const PICTURES = { valley: 0, tavern: 1, poppies: 2, sampler: 3, chart: 4, stag: 5, keeper: 6, lake: 7 } as const;

/** The house's pictures, painted once onto one sheet, and how to hang one. */
export class Pictures {
  private readonly sheet: LitMaterial;
  constructor(private readonly M: Mats) {
    const c = canvasOf(CELL * ACROSS, CELL * DOWN), cx = ctx2d(c);
    PAINTINGS.forEach((paint, k) => {
      cx.save();
      cx.beginPath();
      cx.rect((k % ACROSS) * CELL, Math.floor(k / ACROSS) * CELL, CELL, CELL);
      cx.clip();
      cx.translate((k % ACROSS) * CELL, Math.floor(k / ACROSS) * CELL);
      paint(cx, mulberry(311 + k));
      cx.restore();
    });
    const texture = textureFromCanvas(c);
    texture.anisotropy = 4;
    this.sheet = M.paper.clone();
    this.sheet.map = texture;
    this.sheet.color.set('#ffffff');
  }

  /** `what` in a moulded frame `w` by `h` m, its middle at (x, y) on a wall's face at z 0 of `wall`, facing +z. */
  hang(wall: Node, what: keyof typeof PICTURES, x: number, y: number, w: number, h: number, gilt = false): void {
    const { M } = this, edge = 0.045, frame = gilt ? M.brass : M.oak, k = PICTURES[what];
    for (const s of [-1, 1]) {
      box(wall, w + edge * 2, edge, 0.034, x, y + s * (h + edge) / 2 - edge / 2, 0.019, frame);
      box(wall, edge, h, 0.03, x + s * (w + edge) / 2, y - h / 2, 0.017, frame);
    }
    const face = shapes.plane(w, h), uv = face.attributes.uv, in_ = 0.02;
    // (cut to the frame's own shape, never stretched to it)
    const [cw, ch] = [Math.min(1, w / h), Math.min(1, h / w)];
    for (let n = 0; n < uv.count; n++) {
      const u = 0.5 + (uv.getX(n) - 0.5) * (cw - in_), v = 0.5 + (uv.getY(n) - 0.5) * (ch - in_);
      uv.setXY(n, ((k % ACROSS) + u) / ACROSS, 1 - (Math.floor(k / ACROSS) + 1 - v) / DOWN);
    }
    const mesh = new Mesh(face, this.sheet);
    mesh.position.set(x, y, 0.014);
    mesh.receiveShadow = true;
    wall.add(mesh);
  }
}
