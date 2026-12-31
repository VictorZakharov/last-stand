// The library's paintings hung: each in a gilt frame carved in steps, mitred at its corners, with a plate under it that
// says what it is. Both are painted once on one sheet (libraryLake.ts, libraryVale.ts), one material and one draw for the two.
import { floats, Geometry, type LitMaterial, Mesh, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { paintLake } from './libraryLake';
import { paintVale } from './libraryVale';
import { CANVAS } from './oilBrush';
import { box, type Mats } from './rooms';

/** the plates' strip under the paintings on the sheet (px) */
const PLATE = 44;
const SHEET = { w: CANVAS.w * 2, h: CANVAS.h + PLATE };
/** each painting's column on the sheet, how it's painted, and what its plate says */
const PAINTINGS = {
  vale: { column: 0, paint: paintVale, title: 'The Road to Morning' },
  lake: { column: 1, paint: paintLake, title: 'Vespers on the Long Water' },
} as const;

/** The frame's moulding from the picture's edge out: how far out and how far off the wall (m), and its gilding's tone
 *  up to the next (its hollows dark with age). */
const MOULDING: readonly (readonly [number, number, number])[] = [
  [-0.004, 0.012, 0.16], [0, 0.03, 0.85], [0.01, 0.034, 0.32], [0.018, 0.022, 0.62], [0.044, 0.046, 1], [0.056, 0.05, 0.4], [0.06, 0.042, 0.8],
  [0.072, 0.036, 0.3], [0.078, 0, 0],
];
/** how far past its picture a frame reaches (m) */
export const FRAME = MOULDING[MOULDING.length - 1][0];

/** The frame round a picture `w` by `h`, its middle at (0, 0). */
function moulded(w: number, h: number): Geometry {
  const at: number[] = [], tones: number[] = [], uvs: number[] = [], [x, y] = [w / 2, h / 2];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  for (let side = 0; side < 4; side++) {
    const [from, to] = [corners[side], corners[(side + 1) % 4]];
    const point = ([sx, sy]: readonly [number, number], [out, up]: readonly number[]): number[] => [sx * (x + out), sy * (y + out), up];
    for (let k = 1; k < MOULDING.length; k++) {
      const [near, far] = [MOULDING[k - 1], MOULDING[k]], [a, b, c, d] = [point(from, near), point(from, far), point(to, far), point(to, near)];
      at.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let corner = 0; corner < 6; corner++) tones.push(near[2], near[2] * 0.97, near[2] * 0.9);
      uvs.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0);
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(at, 3));
  geometry.setAttribute('uv', floats(uvs, 2));
  geometry.setAttribute('color', floats(tones, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The library's paintings on their sheet, and how to hang one. */
export class LibraryPictures {
  private readonly sheet: LitMaterial;
  private readonly gilt: LitMaterial;
  constructor(private readonly M: Mats) {
    const canvas = canvasOf(SHEET.w, SHEET.h), cx = ctx2d(canvas);
    for (const { column, paint, title } of Object.values(PAINTINGS)) {
      cx.save();
      cx.translate(column * CANVAS.w, 0);
      cx.beginPath();
      cx.rect(0, 0, CANVAS.w, CANVAS.h);
      cx.clip();
      paint(cx);
      cx.restore();
      this.engrave(cx, column * CANVAS.w, title);
    }
    const texture = textureFromCanvas(canvas);
    texture.anisotropy = 8;
    this.sheet = M.paper.clone();
    this.sheet.name = 'library painting';
    this.sheet.map = texture;
    this.sheet.color.set('#ffffff');
    this.sheet.roughness = 0.62;
    // (a little of its own light: by the candles' alone its blues went brown, as the chart's did, knownLands.ts)
    this.sheet.emissive = 0xffffff;
    this.sheet.emissiveMap = texture;
    this.sheet.emissiveIntensity = 0.16;
    this.gilt = M.brass.clone();
    this.gilt.name = 'library gilt';
    this.gilt.color.set('#b59a63');
    this.gilt.metalness = 0.55;
    this.gilt.roughness = 0.5;
    this.gilt.vertexColors = true;
  }

  /** A plate's face at `x` of the strip: brass, its edge and its words cut in. */
  private engrave(cx: CanvasRenderingContext2D, x: number, title: string): void {
    const shine = cx.createLinearGradient(x, CANVAS.h, x + CANVAS.w, SHEET.h);
    for (const [at, tone] of [[0, '#8a6a34'], [0.35, '#d2ac64'], [0.6, '#a98444'], [1, '#7c5c2c']] as const) shine.addColorStop(at, tone);
    cx.fillStyle = shine;
    cx.fillRect(x, CANVAS.h, CANVAS.w, PLATE);
    cx.strokeStyle = '#4a3414';
    cx.lineWidth = 2;
    cx.strokeRect(x + 5, CANVAS.h + 5, CANVAS.w - 10, PLATE - 10);
    cx.fillStyle = '#2e1e0c';
    cx.font = 'italic 25px Georgia, "Times New Roman", serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(title, x + CANVAS.w / 2, CANVAS.h + PLATE / 2 + 1);
  }

  /** A face `w` by `h` of the sheet's px (x0, y0) to (x1, y1), at (x, y, z) of `wall`. */
  private face(wall: Node, w: number, h: number, [x0, y0, x1, y1]: readonly number[], x: number, y: number, z: number): void {
    const plane = shapes.plane(w, h), { uv } = plane.attributes;
    for (let n = 0; n < uv.count; n++) {
      uv.setXY(n, (x0 + (x1 - x0) * uv.getX(n)) / SHEET.w, 1 - (y1 + (y0 - y1) * uv.getY(n)) / SHEET.h);
    }
    const mesh = new Mesh(plane, this.sheet);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    wall.add(mesh);
  }

  /** `what` hung on `wall` (its frame, facing +z), `w` m wide in its frame, its middle at (x, y). */
  hang(wall: Node, what: keyof typeof PAINTINGS, x: number, y: number, w: number): void {
    const { column } = PAINTINGS[what], h = (w * CANVAS.h) / CANVAS.w, left = column * CANVAS.w;
    this.face(wall, w, h, [left + 1, 1, left + CANVAS.w - 1, CANVAS.h - 1], x, y, 0.014);
    const frame = new Mesh(moulded(w, h), this.gilt);
    frame.position.set(x, y, 0);
    frame.castShadow = frame.receiveShadow = true;
    wall.add(frame);
    // (its plate on the frame's foot)
    const [wide, high] = [0.36, 0.036], foot = y - h / 2 - 0.05;
    box(wall, wide, high, 0.02, x, foot - high / 2, 0.044, this.M.brass);
    this.face(wall, wide - 0.004, high - 0.004, [left, CANVAS.h, left + CANVAS.w, SHEET.h], x, foot, 0.0545);
  }
}
