// Lunaveil. Two jointed pairs of scalloped wings with a dark leading edge, radial veins and gold-ringed eyes.
import { Attribute, Color, DoubleSide, Node, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { AnimState, Model } from '../../types';
import { createKit } from '../../core/materials';
import { joint, part } from './rig';

/** u runs out from the thorax, v from the leading edge to the trailing edge. The hindwing has a swallowtail. */
function wing(side: number, hind: boolean): Geometry {
  const width = 72, height = 56;
  const g = shapes.plane(1, 1, width, height);
  const p = g.attributes.position;
  const colors = new Attribute(new Float32Array(p.count * 3), 3);
  const c = new Color();
  for (let i = 0; i < p.count; i++) {
    const u = i % (width + 1) / width, v = Math.floor(i / (width + 1)) / height;
    const lobe = Math.sin(v * Math.PI);
    const vein = Math.sin((v + 0.08 * u * u) * Math.PI * 8);
    const tail = hind ? Math.exp(-100 * (v - 0.78) ** 2) * u ** 4 : 0;
    const reach = u * (1 + 0.026 * vein * vein * u ** 3);
    const x = reach * (hind ? 1.45 + 0.55 * lobe - 0.52 * v : 2.92 - 1.18 * v + 0.25 * lobe);
    const y = hind ? -0.06 - u * (0.14 + 1.15 * v) - 0.78 * tail : u * (1.57 - 1.72 * v + 0.4 * lobe);
    p.setXYZ(i, side * x, y, -0.26 * u - 0.29 * u * lobe + 0.1 * tail - (hind ? 0.12 : 0));
    const eye = Math.hypot((u - 0.69) * 1.25, (v - 0.41) * 0.77);
    const ink = 0x171530, gold = 0xffc76b;
    let color = hind ? 0x8967cc : 0x44caba;
    if (u < 0.35 || u > 0.85) color = hind ? 0x46265c : 0x18536a;
    if (Math.abs(vein) < 0.22 || v < 0.038 || v > 0.96 || u > 0.95) color = ink;
    if (u > 0.9 && u < 0.94 && Math.abs(vein) > 0.61) color = gold;
    if (eye < 0.18) color = eye > 0.154 ? ink : eye > 0.117 ? gold : eye > 0.09 ? 0x44f5eb : ink;
    if (Math.hypot(u - 0.72, v - 0.37) < 0.035) color = 0xfff6c2;
    c.setHex(color);
    const shade = (0.62 + 0.38 * u) * (0.88 + 0.12 * Math.sin(i * 217));
    colors.setXYZ(i, c.r * shade, c.g * shade, c.b * shade);
  }
  g.setAttribute('color', colors);
  g.computeVertexNormals();
  return g;
}

/** A hovering moth whose wings close and heart descends during the damage window. */
export function buildLunaveil(): Model {
  const root = new Node(), body = joint(root, 0, 2.1, 0);
  const kit = createKit(0x80fff2);
  const velvet = kit.std({ color: 0x292340, roughness: 0.94 });
  const fur = kit.std({ color: 0xdab478, roughness: 0.76 });
  const shell = kit.std({ color: 0x247276, roughness: 0.42, metalness: 0.22 });
  const silk = kit.std({ vertexColors: true, side: DoubleSide, roughness: 0.75 });
  const moon = kit.glow(0x82fff1, 1.35), amber = kit.glow(0xffb549, 1.6);
  const oval = (w: number, h: number, d: number) => shapes.sphere(1, 18, 12).scale(w, h, d);
  const head = joint(body, 0, 0.36, 0.27);
  part(oval(0.51, 0.65, 0.46), velvet, body);
  part(oval(0.52, 0.32, 0.48), fur, body, 0, 0.26);
  part(oval(0.38, 0.33, 0.38), shell, head);
  const heart = part(oval(0.2, 0.29, 0.15), amber, body, 0, -0.17, 0.39);
  for (let i = 0; i < 6; i++) {
    const w = 0.44 - i * 0.055;
    part(oval(w, 0.26, w), i % 2 ? shell : velvet, body, 0, -0.5 - 0.17 * i, -0.13 - 0.052 * i);
  }
  const fans = [-1, 1].map((s) => {
    const fore = joint(body, s * 0.18, 0.12), hind = joint(body, s * 0.16, 0.12);
    part(wing(s, false), silk, fore);
    part(wing(s, true), silk, hind);
    part(oval(0.14, 0.185, 0.115), moon, head, s * 0.225, 0, 0.277);
    part(oval(0.034, 0.126, 0.03), velvet, head, s * 0.24, 0, 0.382);
    const feeler = joint(head, s * 0.13, 0.17, 0.16);
    feeler.rotation.z = -s * 0.57;
    part(shapes.cylinder(0.019, 0.044, 0.87, 8), fur, feeler, 0, 0.435);
    part(oval(0.054, 0.13, 0.054), amber, feeler, 0, 0.87);
    for (let i = 0; i < 3; i++) {
      const knee = joint(body, s * 0.32, 0.06 - 0.18 * i, 0.25 - 0.19 * i);
      knee.rotation.z = s * (1.2 - 0.18 * i);
      part(shapes.cylinder(0.065, 0.035, 0.57, 8), shell, knee, 0, -0.285);
      const claw = joint(knee, 0, -0.57);
      claw.rotation.z = -s * 1.57;
      part(shapes.cone(0.062, 0.59, 8).rotateZ(Math.PI), fur, claw, 0, -0.295);
    }
    return { fore, hind, feeler, s };
  });
  function animate({ t, boss, action, dead, hit, move }: AnimState): void {
    const fold = Math.min(1, (boss?.weak ?? 0) * 4), fall = Math.max(dead, 0);
    const pulse = action ? Math.sin(Math.PI * action.t) : 0;
    const beat = t * 6 + pulse * 2;
    const drop = action?.name === 'slam' ? Math.pow(Math.sin(Math.PI * action.t), 8) : 0;
    body.position.y = (2.1 + 0.11 * Math.sin(beat) - fold * 0.56 - drop * 0.65) * (1 - 0.8 * fall);
    body.rotation.x = -0.24 + move * 0.26 + drop * 0.67 - hit * 0.3 - fall * 1.3;
    head.rotation.x = 0.15 - pulse * 0.35;
    heart.scale.setScalar(1 + 0.1 * Math.sin(t * 5) + fold * 0.55);
    for (const { fore, hind, feeler, s } of fans) {
      const sweep = 0.27 + fold * 0.86 + fall * 0.56;
      const flap = (0.48 + move * 0.15) * (1 - fold * 0.7);
      fore.rotation.y = s * (sweep + flap * Math.sin(beat));
      hind.rotation.y = s * (sweep + flap * Math.sin(beat - 0.75));
      fore.rotation.z = s * (0.09 * pulse + 0.04 * Math.cos(beat) + (boss?.phase ?? 0) * 0.12);
      feeler.rotation.x = 0.28 + 0.1 * Math.cos(beat);
    }
  }
  return { root, kit, height: 3.68, head, animate, dispose() { kit.dispose(); } };
}
