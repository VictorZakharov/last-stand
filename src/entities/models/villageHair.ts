// Root the hairline on the face's own surface. Long sections lie on the chest
// so they stay behind the shoulders as the head turns to its listener.
import { LitMaterial, Node, Vec3, mergeGeometries, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shape from '../../engine/api/shapes/index.ts';
import { felt, pbrMaterialMaps, cloth } from '../../core/textures';
import type { Resident } from '../../data/neighbourTalk';
import { mulberry } from '../../util';
import { hairCard, type Head } from '../../world/castle/folkHead';
import { part, type Joints } from './rig';
import { lathe } from './shapes';
import { sleeve } from './villageFolds';

type Person = Resident | 'linnet' | 'hob';
const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const band = (r: number, thick: number) => shape.torus(r, thick, 6, 32).rotateX(Math.PI / 2);
const petal = (x: number, y: number, z: number) => shape.sphere(1, 9, 6).scale(x, y, z);
const palette: Partial<Record<Person, [number, number, number]>> = {
  bram: [0.177, 0.075, 0.033], hob: [0.107, 0.062, 0.035], orrin: [0.251, 0.112, 0.05],
  fenn: [0.338, 0.308, 0.265], linnet: [0.285, 0.118, 0.056],
};

export function villageHair(j: Joints, head: Head, id: Person, ribbon: Material, gold: Material) {
  const tint = palette[id];
  if (tint) head.setHair(tint);
  const material = head.hair[1].material as Material, centre = V(0, 0.12, -0.022);
  const rand = mulberry(id.charCodeAt(0) * 721 + id.charCodeAt(1) * 57);
  const long = id === 'ena' || id === 'linnet' || id === 'nessa' || id === 'mara' || id === 'lark';
  const curls = id === 'pip' || id === 'bram', little = id === 'lark';
  const locks: Geometry[] = [];
  const tuft = (p: Vec3[], width: number, twist: number) => {
    const light = 0.73 + rand() * 0.69;
    locks.push(hairCard(p, t => width * (1 - t ** 3 * 0.977), centre, 10, twist, t => light * (1 - 0.27 * t)));
  };
  // Split the temple into narrow locks and feather the hair behind the ears.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 40; i++) {
      const u = i / 40, a = side * ((long ? 0.91 : 1.23) + u * (long ? 2.26 : 1.91));
      const h = u < 0.22 ? 0.015 : 0.017;
      const end = (long ? -0.034 : curls ? 0.048 : 0.025) + 0.038 * rand() + h * Math.sin(u * Math.PI);
      const start = head.surface(a, 0.65 + rand() * 0.23, 4);
      const mid = head.surface(a + 0.08 * side, 0.17, 8 + rand() * 6);
      const x = Math.sin(a) * (0.086 + rand() * 0.011);
      const z = Math.cos(a) * 0.119 - 0.026;
      tuft([start, mid, V(x + side * 0.003, (end + mid.y) * 0.5, z + 0.006),
        V(x - side * (curls ? 0.012 : 0.007), end, z - 0.015 + rand() * 0.021)], 0.016 + rand() * 0.012, side * 0.68);
    }
    if (long) {
      for (let k = 0; k < 12; k++) {
        const spill = 0.007 * Math.sin(k * 1.9), len = (id === 'ena' ? 0.122 : 0.066) * (0.44 + rand() * 0.58);
        tuft([head.surface(side * 0.8, 0.679, 6), V(side * (0.078 + spill), 0.137, 0.061),
          V(side * (0.092 + spill), 0.079, 0.047), V(side * (0.088 + spill), 0.031, 0.059),
          V(side * (0.105 + spill), -len * 0.4, 0.049), V(side * 0.092, -len, 0.033 + spill)],
        0.009 + rand() * 0.008, side * 1.16);
      }
    }
  }
  if (curls || id === 'hob' || id === 'linnet' || little) {
    // Overlapping arcs follow the brow, stopping above the eyes.
    for (let n = 0; n < 44; n++) {
      const a = n * 0.037 - 0.813, len = (curls ? 0.374 + 0.073 * Math.sin(a * 11) : 0.47) + rand() * 0.099 + Math.abs(a) * 0.074;
      tuft([head.surface(a - 0.36, 1.02, 8), head.surface(a - 0.199, 0.76, 10 + rand() * 5),
        head.surface(a, 0.57, 11), head.surface(a + (id === 'bram' ? -0.11 : 0.18), len, 6)], 0.016 + rand() * 0.013, a * 0.58);
    }
  }
  part(mergeGeometries(locks), material, head.group);
  if (long) {
    const mantle: Geometry[] = [];
    const loose = id === 'ena', twins = little, tied = id === 'mara';
    const length = { linnet: 0.456, ena: 0.533, mara: 0.438, lark: 0.338, nessa: 0.489 }[id];
    for (const s of twins ? [-1, 1] : [0]) {
      const x0 = s * 0.105, top = id === 'linnet' ? 0.477 : 0.415;
      for (let k = 0; k < (twins ? 50 : 98); k++) {
        const x = rand() * 2 - 1, phase = k % 3 * Math.PI * 2 / 3;
        const d = rand(), len = length * (loose ? 0.768 + rand() * 0.232 : 0.94 + rand() * 0.063);
        const points = Array.from({ length: 22 }, (_, n) => {
          const u = n / 21, f = Math.min(1, 3.4 * u), wave = Math.sin(x * 2 + u * 14);
          const cx = x0 * (0.38 + 0.62 * f) + (tied ? 0.046 * Math.sin(5 * u) : 0);
          // Follow the nape before clearing the collar. A braid has weight
          // against the back and curves in again below the shoulder blades.
          const across = 1 - Math.exp(-4.9 * u);
          const depth = 0.073 + 0.121 * across - 0.026 * u * u;
          const w = loose ? 0.059 + 0.089 * f : tied ? 0.065 - 0.011 * f : twins ? 0.026 - 0.013 * f : 0.063 - 0.039 * f;
          const a = phase + u * (twins ? 20 : 25);
          const braid = loose || tied ? 0 : f * (twins ? 0.016 : 0.027);
          return V(cx + w * x + braid * Math.sin(a) + (loose ? 0.016 : 0.005) * wave,
            top - u * len, -depth - d * 0.034 + braid * Math.sin(a * 2) * 0.59 + wave * 0.009);
        });
        mantle.push(hairCard(points, t => (twins ? 0.021 : 0.031) * (1 - 0.956 * t ** 6),
          V(0, 0.23, 0), 22, x * 0.52, t => (0.64 + d * 0.71) * (1 - 0.16 * t),
          (_, n) => n.set(x * 0.37, 0, -1).normalize()));
      }
      if (!loose) {
        const y = top - length * (tied ? 0.42 : 0.8), x = x0 + (tied ? 0.039 : 0);
        const radius = tied ? 0.053 : twins ? 0.03 : 0.044;
        const back = tied ? -0.19 : -0.192;
        part(band(radius, 0.009).scale(1, 1, 0.8), ribbon, j.chest, x, y, back);
        for (const sign of [-1, 1]) {
          part(shape.torus(0.019, 0.005, 6, 14).scale(1.31, 0.79, 1).rotateZ(sign * 0.48), ribbon, j.chest,
            x + 0.022 * sign, y, back - radius * 0.77);
        }
      }
    }
    part(mergeGeometries(mantle), material, j.chest).name = 'long hair';
  }
  const worn = new Node();
  head.group.add(worn);
  if (id === 'fenn' || id === 'orrin') {
    const straw = id === 'fenn';
    const clothHat = new LitMaterial({ color: straw ? 0xd09646 : 0x693e20,
      ...pbrMaterialMaps(straw ? cloth() : felt(), 1.7, 0.68), roughness: 0.89 });
    const brim = straw ? 0.216 : 0.161;
    const hat = new Node();
    worn.add(hat);
    hat.position.set(0, 0.18, -0.024);
    hat.rotation.z = straw ? 0.05 : -0.096;
    const g = lathe([[0.096, -0.008], [brim, -0.024], [brim + 0.002, -0.018], [0.119, 0],
      [0.116, 0.032], [0.096, 0.086], [0.071, 0.097], [0.045, 0.082], [0, 0.086]], 44);
    const p = g.attributes.position;
    for (let n = 0; n < p.count; n++) {
      const x = p.getX(n), z = p.getZ(n), r = Math.hypot(x, z);
      const y = p.getY(n) + Math.max(0, r - 0.115) * (straw ? 0.092 * Math.cos(3 * Math.atan2(x, z)) : 0.45 * x / brim);
      p.setXYZ(n, x, y, z * 1.132);
    }
    g.computeVertexNormals();
    part(g, clothHat, hat);
    part(sleeve([[0.122, 0], [0.119, 0.024], [0.115, 0.034]], 0.02, 7).scale(1, 1, 1.135), ribbon, hat);
    const plait = [];
    for (let i = 0; i < 36; i++) {
      const a = Math.PI * i / 18;
      plait.push(shape.box(0.013, 0.003, 0.003).rotateZ(i % 2 ? 0.68 : -0.68).rotateY(a)
        .translate(0.121 * Math.sin(a), 0.016, 0.137 * Math.cos(a)));
    }
    part(mergeGeometries(plait), gold, hat);
  }
  if (long || id === 'orrin') {
    const side = id === 'mara' || id === 'linnet' ? -1 : 1;
    const pin = new Node();
    worn.add(pin);
    pin.position.copy(head.surface(side * 1.069, id === 'orrin' ? 0.76 : 0.53, id === 'orrin' ? 36 : 21));
    pin.rotation.y = side * 0.97;
    const blooms = little || id === 'ena' ? 3 : 1;
    for (let i = 0; i < blooms; i++) {
      const x = (i - (blooms - 1) / 2) * 0.035, y = i * 0.006;
      const petals = Array.from({ length: 6 }, (_, k) =>
        petal(0.006, 0.011, 0.003).translate(0, 0.011, 0).rotateZ(k * 1.047));
      part(mergeGeometries(petals), ribbon, pin, x, y, 0);
      part(petal(0.007, 0.007, 0.005), gold, pin, x, y, 0.005);
    }
    if (!little) for (const s of [-1, 1]) {
      const ear = head.surface(1.56 * s, -0.331, 8);
      part(shape.torus(0.012, 0.0025, 5, 16).rotateY(s * 0.91), gold, worn, ear.x, ear.y - 0.006, ear.z);
    }
  }
  return [worn];
}
