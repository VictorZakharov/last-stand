// The Ember & Oak's cloth: its dyed wools and linen, one material a colour, a woven check for its blankets and cloaks;
// curtains gathered at a tie on a pole that stands clear of the window's ledge, a pelmet over them; a towel's folds.
import { DoubleSide, type LitMaterial, Mesh, Node, RepeatWrapping } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { box, WINDOW, type Mats } from './rooms';

/** The dyed cloths and linen of the house, one material a colour, plain or woven in a check. */
export class Cloths {
  private readonly made = new Map<string, LitMaterial>();
  private check: ReturnType<typeof textureFromCanvas> | null = null;
  constructor(private readonly M: Mats) {}
  of(colour: string, checked = false): LitMaterial {
    const key = checked ? `${colour} check` : colour;
    let cloth = this.made.get(key);
    if (!cloth) {
      cloth = this.M.rug.clone();
      cloth.map = checked ? (this.check ??= weave()) : null;
      cloth.side = DoubleSide;
      cloth.color.set(colour);
      this.made.set(key, cloth);
    }
    return cloth;
  }
}

/** A woven check in greys, tinted by the cloth's colour: broad bands crossed, a pale thread down each. */
function weave(): ReturnType<typeof textureFromCanvas> {
  const n = 64, c = canvasOf(n, n), cx = ctx2d(c);
  cx.fillStyle = '#e4e4e4';
  cx.fillRect(0, 0, n, n);
  for (const across of [false, true]) {
    const band = (from: number, wide: number, tone: string): void => {
      cx.fillStyle = tone;
      if (across) cx.fillRect(0, from, n, wide);
      else cx.fillRect(from, 0, wide, n);
    };
    band(6, 20, 'rgba(40,40,40,0.34)');
    band(15, 2, 'rgba(255,255,255,0.7)');
    band(44, 4, 'rgba(255,255,255,0.45)');
  }
  // (the threads themselves)
  for (let k = 0; k < n; k += 2) {
    cx.fillStyle = 'rgba(0,0,0,0.07)';
    cx.fillRect(k, 0, 1, n);
    cx.fillRect(0, k, n, 1);
  }
  const texture = textureFromCanvas(c);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** A cloth hung from its top edge at y 0, `wide` by `long`, in soft folds `deep` m each way. */
export function wavy(wide: number, long: number, deep: number) {
  const geometry = shapes.plane(wide, long, 20, 8).translate(0, -long / 2, 0), at = geometry.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const down = -at.getY(k) / long;
    at.setZ(k, Math.sin((at.getX(k) / wide) * Math.PI * 7) * deep * (0.45 + 0.55 * down));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** how far off the wall the curtains' pole stands (m): the ledge reaches 0.18, the folds 0.035 either way of the pole */
const POLE_OUT = 0.235;
/** a curtain's width at its pole and its tie's height down it (its share) */
const CURTAIN = { wide: 0.3, tie: 0.62, waist: 0.52, folds: 0.034 };

/** One curtain, its outer edge at x 0 reaching in along `s`, gathered at its tie toward its outer edge. */
function gathered(s: number, long: number) {
  const { wide, tie, waist, folds } = CURTAIN;
  const geometry = shapes.plane(wide, long, 22, 14).translate(wide / 2, -long / 2, 0), at = geometry.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const down = -at.getY(k) / long, across = at.getX(k) / wide;
    const near = down < tie ? down / tie : 1 - (down - tie) / (1 - tie) * 0.45;
    const width = wide * (1 - (1 - waist) * near * near);
    at.setX(k, s * across * width);
    at.setZ(k, Math.sin(across * Math.PI * 6.5) * folds * (0.75 + 0.25 * near));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A pair of curtains tied back either side of the window at `x` of a wall's frame, their pole over it on two brackets
 *  and a pelmet along it; `below` how far under the ledge they reach, `glass` half the window's width (m). */
export function curtains(wall: Node, M: Mats, cloth: LitMaterial, x: number, low: number, high: number, below: number,
  glass: number = WINDOW.half): void {
  const y = high + 0.17, long = y - low + below, half = glass + 0.31;
  const add = (geometry: ReturnType<typeof wavy>, m: LitMaterial, px: number, py: number, pz: number): Mesh => {
    const mesh = new Mesh(geometry, m);
    mesh.position.set(px, py, pz);
    mesh.castShadow = mesh.receiveShadow = true;
    wall.add(mesh);
    return mesh;
  };
  add(shapes.cylinder(0.014, 0.014, half * 2, 8).rotateZ(Math.PI / 2), M.iron, x, y, POLE_OUT);
  for (const s of [-1, 1]) {
    const edge = x + s * (half - 0.03);
    add(gathered(-s, long), cloth, edge, y, POLE_OUT);
    // (its tie, a band round the gather, hooked back to the wall)
    const tied = CURTAIN.wide * CURTAIN.waist;
    box(wall, tied + 0.02, 0.035, 0.085, edge - s * tied / 2, y - long * CURTAIN.tie - 0.02, POLE_OUT, M.brass);
    box(wall, 0.02, 0.02, POLE_OUT, x + s * (half - 0.02), y - long * CURTAIN.tie - 0.012, POLE_OUT / 2, M.iron);
    // (the pole's end and its bracket)
    add(shapes.sphere(0.028, 10, 8), M.iron, x + s * (half + 0.015), y, POLE_OUT);
    box(wall, 0.022, 0.022, POLE_OUT, x + s * (half - 0.012), y - 0.03, POLE_OUT / 2, M.iron);
    box(wall, 0.05, 0.12, 0.012, x + s * (half - 0.012), y - 0.08, 0.008, M.iron);
  }
  const pelmet = shapes.plane(half * 2 - 0.06, 0.17, 56, 3).translate(0, -0.085, 0), at = pelmet.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const along = at.getX(k), down = -at.getY(k) / 0.17;
    // (scalloped along its foot)
    at.setY(k, at.getY(k) * (0.78 + 0.22 * Math.abs(Math.sin(along * Math.PI * 4))));
    at.setZ(k, Math.sin(along * 42) * 0.012 * (0.5 + down));
  }
  pelmet.computeVertexNormals();
  add(pelmet, cloth, x, y + 0.02, POLE_OUT + 0.055);
}
