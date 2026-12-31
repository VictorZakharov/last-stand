import { Node, PointLight, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { TAU } from '../util';
import { drum, pole } from './castle/kit';
import { block, put } from './castle/wallwork';
import { staticShadow } from './propKit';
import type { RoadMats } from './wagonRoad';

const sides = [-1, 1];
const v = (x: number, y: number, z: number) => new Vec3(x, y, z);

/** A copper-capped six-pane lantern. */
export function roadLight(node: Node, m: RoadMats, x: number, y: number, z: number,
  glow: 'cast' | 'lit' = 'lit') {
  drum(node, 0.19, 0.13, 0.09, x, y, z, m.iron, 6);
  drum(node, 0.168, 0.154, 0.41, x, y + 0.09, z, m.lamp, 6);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    block(node, 0.024, 0.41, 0.024, x + Math.sin(a) * 0.16, y + 0.09, z + Math.cos(a) * 0.16, m.iron, a);
  }
  drum(node, 0.072, 0.224, 0.15, x, y + 0.5, z, m.iron, 6);
  drum(node, 0.025, 0.06, 0.08, x, y + 0.65, z, m.bronze, 6);
  const light = new PointLight(0xffb46e, glow === 'cast' ? 9 : 4.5, 5, 2);
  light.position.set(x, y + 0.29, z);
  if (glow === 'cast') staticShadow(light);
  node.add(light);
}

/** Wardenhollow's standards on the towers and waystones. */
export function standard(node: Node, m: RoadMats, x: number, y: number, z: number, w: number, h: number, fly = false) {
  const panel = shapes.plane(w, h, 8, 10);
  const p = panel.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const u = p.getX(k) / w + 0.5, f = 0.5 - p.getY(k) / h;
    const across = fly ? f : u;
    const fall = fly ? u : f;
    const tail = Math.max(0, fall - 0.8) * (1 - Math.abs(across * 2 - 1));
    // Fly the same embroidered cloth from its short edge without
    // stretching the circular device across the full width of the flag.
    if (fly) panel.attributes.uv.setXY(k, 1 - f, 1 - u);
    p.setXYZ(k, fly ? w * (u - tail) : p.getX(k),
      -h * (fly ? f + 0.14 * u : f - tail), (fly ? 0.17 : 0.058) * Math.sin(13 * u + f) * fall);
  }
  panel.computeVertexNormals();
  put(node, panel, m.banner, x, y, z);
  if (fly) return;
  pole(node, v(x - w * 0.59, y, z), v(x + w * 0.59, y, z), 0.049, m.bronze);
  for (const side of sides) block(node, 0.07, 0.075, 0.37, x + side * w * 0.4, y - 0.04, z - 0.16, m.iron);
}
