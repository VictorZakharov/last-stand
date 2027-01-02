// The Ember & Oak's pictures: its twelve paintings (world/tavernPaintings.ts) on one sheet, a draw for them all, each hung
// in a moulded frame of its own, mitred at its corners, a gilt one with a carved bead or a plain oak one, on a nail and
// a cord. From Kenneth's list of 24 Dec 2026: "All pic/painitngs need to look a lot better, upstairs and downstairs".
import { Attribute, Geometry, type LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, readCtx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';
import type { Mats } from './rooms';
import { CELL, PAINTINGS } from './tavernPaintings';

/** the sheet's columns and rows */
const ACROSS = 4, DOWN = 3;
/** what a holder of something hung on a wall is named by, what it is after it (`lab roomsketch tavern --hung`) */
export const HUNG = 'hung ';
/** A holder on `wall` for `what`, hung there, `out` m off it: on the wall's posts where it hangs over one. */
export function hung(wall: Node, what: string, out = 0): Node {
  const holder = new Node();
  holder.position.z = out;
  holder.name = `${HUNG}${what}`;
  wall.add(holder);
  return holder;
}
type Painting = keyof typeof PAINTINGS;
const NAMES = Object.keys(PAINTINGS) as Painting[];

/** A frame's section from its sight edge out ([out from the picture, off the wall], m). */
const GILT = [[-0.004, 0.012], [-0.004, 0.017], [0.004, 0.021], [0.009, 0.019], [0.013, 0.024], [0.03, 0.034], [0.041, 0.043], [0.047, 0.043],
  [0.052, 0.037], [0.056, 0.03], [0.056, 0]] as const;
const PLAIN = [[-0.004, 0.012], [-0.004, 0.018], [0.005, 0.021], [0.01, 0.027], [0.03, 0.03], [0.037, 0.026], [0.041, 0.018], [0.041, 0]] as const;

/** A section run round a picture `w` by `h` m, its corners mitred. */
function moulding(section: readonly (readonly [number, number])[], w: number, h: number): Geometry {
  const at: number[] = [], uv: number[] = [];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  for (let side = 0; side < 4; side++) {
    const [ax, ay] = corners[side], [bx, by] = corners[(side + 1) % 4], long = side % 2 ? h : w;
    for (let k = 0; k + 1 < section.length; k++) {
      const [[o0, z0], [o1, z1]] = [section[k], section[k + 1]];
      const point = (sx: number, sy: number, o: number, z: number): [number, number, number] => [sx * (w / 2 + o), sy * (h / 2 + o), z];
      const [p, q, r, s] = [point(ax, ay, o0, z0), point(bx, by, o0, z0), point(ax, ay, o1, z1), point(bx, by, o1, z1)];
      at.push(...p, ...r, ...q, ...q, ...r, ...s);
      const [u, v, v1] = [long * 4, k * 0.1, k * 0.1 + 0.1];
      uv.push(0, v, 0, v1, u, v, u, v, 0, v1, u, v1);
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(at), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** The house's pictures, painted once onto one sheet, and how to hang one. */
export class Pictures {
  private readonly sheet: LitMaterial;
  private readonly gilt: LitMaterial;
  constructor(private readonly M: Mats) {
    const c = canvasOf(CELL * ACROSS, CELL * DOWN), cx = readCtx2d(c);
    // (each on a canvas of its own: its brushwork reads its scene back)
    NAMES.forEach((name, k) => {
      const one = canvasOf(CELL, CELL);
      PAINTINGS[name](readCtx2d(one), mulberry(311 + k));
      cx.drawImage(one, (k % ACROSS) * CELL, Math.floor(k / ACROSS) * CELL);
    });
    const texture = textureFromCanvas(c);
    texture.anisotropy = 4;
    this.sheet = M.paper.clone();
    this.sheet.map = texture;
    this.sheet.color.set('#ffffff');
    this.sheet.roughness = 0.62;
    this.gilt = M.brass.clone();
    this.gilt.color.set('#b98a3e');
    this.gilt.metalness = 0.55;
    this.gilt.roughness = 0.5;
  }

  /** `what` in a moulded frame `w` by `h` m, its middle at (x, y) on a wall's face at z 0 of `wall`, facing +z. */
  hang(wall: Node, what: Painting, x: number, y: number, w: number, h: number, gilt = false): void {
    const { M } = this, k = NAMES.indexOf(what), frame = gilt ? this.gilt : M.oak, holder = hung(wall, what);
    const add = (geometry: Geometry, m: LitMaterial, px: number, py: number, pz: number, casts = true): Mesh => {
      const mesh = new Mesh(geometry, m);
      mesh.position.set(px, py, pz);
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      holder.add(mesh);
      return mesh;
    };
    add(moulding(gilt ? GILT : PLAIN, w, h), frame, x, y, 0);
    if (gilt) {
      // (a bead round its inner step, and a carved leaf over each corner)
      const pearls = (from: Vec3, to: Vec3): void => {
        const n = Math.round(from.distanceTo(to) / 0.021);
        for (let j = 0; j < n; j++) {
          const p = from.clone().lerp(to, (j + 0.5) / n);
          add(shapes.sphere(0.0052, 6, 4), frame, x + p.x, y + p.y, 0.024, false);
        }
      };
      const [px, py] = [w / 2 + 0.016, h / 2 + 0.016];
      for (const s of [-1, 1]) {
        pearls(new Vec3(-px, s * py, 0), new Vec3(px, s * py, 0));
        pearls(new Vec3(s * px, -py, 0), new Vec3(s * px, py, 0));
        for (const t of [-1, 1]) {
          for (const [a, long] of [[0.785, 0.05], [0.2, 0.04], [1.37, 0.04]]) {
            const lobe = add(shapes.sphere(0.5, 9, 6), frame, x + s * (w / 2 + 0.043 - Math.cos(a) * long * 0.35),
              y + t * (h / 2 + 0.043 - Math.sin(a) * long * 0.35), 0.043, false);
            lobe.scale.set(long, 0.017, 0.014);
            lobe.rotation.z = Math.atan2(-t * Math.sin(a), -s * Math.cos(a));
          }
        }
      }
    }
    const face = shapes.plane(w, h), uv = face.attributes.uv, in_ = 0.02;
    // (cut to the frame's own shape, never stretched to it)
    const [cw, ch] = [Math.min(1, w / h), Math.min(1, h / w)];
    for (let n = 0; n < uv.count; n++) {
      const u = 0.5 + (uv.getX(n) - 0.5) * (cw - in_), v = 0.5 + (uv.getY(n) - 0.5) * (ch - in_);
      uv.setXY(n, ((k % ACROSS) + u) / ACROSS, 1 - (Math.floor(k / ACROSS) + 1 - v) / DOWN);
    }
    add(face, this.sheet, x, y, 0.013, false);
    // (its cord up to a nail)
    const top = h / 2 + (gilt ? 0.05 : 0.036), rise = 0.09;
    for (const s of [-1, 1]) {
      const run = w * 0.3, cord = add(shapes.cylinder(0.0022, 0.0022, Math.hypot(run, rise), 5), M.leather, x + (s * run) / 2, y + top + rise / 2, 0.008, false);
      cord.rotation.z = s * Math.atan2(run, rise);
    }
    add(shapes.sphere(0.008, 8, 6), M.iron, x, y + top + rise, 0.01, false);
  }
}
