// One shared mesh per shape. The middle ridge catches the light, the two
// sides fall away at different rates. No extra lights or shader variants.
import { floats, Geometry, Mesh, Vec3, type Node } from '../engine/api/index.ts';
import { additive } from '../core/materials';
import type { Player } from '../entities/player';
import { G } from '../state';
import { mulberry, TAU } from '../util';
import { groundHeight } from '../world/ground';
import { addEffect } from './effects';

type Shape = 'sun' | 'quake' | 'rush' | 'claw' | 'fist' | 'steel' | 'gather' | 'rage';
const forms = new Map<Shape, Geometry>();
function forge(shape: Shape): Geometry {
  const old = forms.get(shape);
  if (old) return old;
  const xyz: number[] = [], rgb: number[] = [], indices: number[] = [];
  const random = mulberry(371);
  // Polar strips. Width is tangential, depth is along the radius.
  type Section = [angle: number, radius: number, y: number, width: number, depth: number, heat: number];
  function strip(segments: number, section: (t: number) => Section) {
    for (let j = 0; j <= segments; j++) {
      const [a, r, y, w, d, heat] = section(j / segments);
      const sn = Math.sin(a), cs = Math.cos(a), k = xyz.length / 3;
      for (const edge of [-1, 0, 1]) {
        const u = edge === -1 ? -0.4 : edge;
        xyz.push(sn * (r + d * u) + cs * w * u, y, cs * (r + d * u) - sn * w * u);
        const power = heat * (edge === 0 ? 1 : edge < 0 ? 0.16 : 0);
        rgb.push(power, power * (edge === 0 ? 1 : 0.56), power * (edge === 0 ? 1 : 0.32));
      }
      if (j) for (let n = k; n < k + 2; n++) indices.push(n - 3, n, n + 1, n - 3, n + 1, n - 2);
    }
  }
  if (shape === 'sun') {
    // The same sixteen hammered points as the shield. Split the perimeter at every ray.
    for (let i = 0; i < 16; i++) {
      const a = TAU * i / 16;
      strip(4, t => [a, 0.17 + t * (i % 2 ? 0.41 : 0.78), 0, 0.078 * (1 - t), 0, 2.5 - t]);
      for (const r of [0.3, 0.65, 0.71]) {
        strip(5, t => [a + (0.04 + 0.92 * t) * TAU / 16, r, 0, 0, 0.019, 1.8]);
      }
    }
  } else if (shape === 'gather' || shape === 'rage') {
    const up = shape === 'rage';
    for (let i = 0; i < 9; i++) {
      const a = TAU * i / 9, len = 0.6 + 0.4 * random();
      strip(12, t => {
        const k = Math.sin(t * Math.PI);
        return [a + t * (up ? 1.4 : 3.3), up ? 0.37 + t * 0.31 : 0.06 + 0.93 * t * t,
          up ? t * len : t * len - 0.4, k * 0.059, k * 0.052, 2.6 * k];
      });
    }
  } else {
    const air = shape === 'steel' || shape === 'fist';
    const wide = shape === 'quake';
    const count = wide ? 26 : air ? 12 : 9;
    for (let i = 0; i < count; i++) {
      const a = wide || air ? (i + random() * 0.63) * TAU / count : (i - 4) * (shape === 'claw' ? 0.135 : 0.275);
      const len = 0.47 + random() * 0.53, bend = (random() - 0.5) * 0.34;
      const rise = air ? random() * 1.65 - 0.72 : 0.07 + random() ** 3 * 0.5;
      strip(6, t => {
        const arc = Math.sin(t * Math.PI), w = (shape === 'claw' ? 0.086 : 0.056) * (1 - t);
        return [a + bend * t + (shape === 'claw' ? 0.47 * t : 0),
          0.065 + t * len, (air ? t : arc * 0.8 + t * 0.2) * rise, w, w * 0.42, 3.1 * (1 - t * t)];
      });
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(xyz, 3));
  g.setAttribute('color', floats(rgb, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.userData.shared = true;
  forms.set(shape, g);
  return g;
}

export function warLight(shape: Shape, tint = 0xffffff) {
  const mat = additive(tint, 1, 0);
  mat.vertexColors = true;
  const mesh = new Mesh(forge(shape), mat);
  mesh.name = 'Warrior ' + shape;
  return mesh;
}

// Bound concurrent contact flashes even if a sweep finds an entire wave.
let contacts = 0;
type Point = Pick<Vec3, 'x' | 'z'>;
/** A burst of light from `at`, thrown on along `heading`, `across` its share of its width and height (a line's, little). */
export function warBurst(shape: Exclude<Shape, 'gather'>, at: Point, tint: number, size: number, heading = 0, height?: number, on?: Node,
  across = 1) {
  const touch = height !== undefined;
  if (touch && contacts >= 6) return;
  if (touch) contacts++;
  const mesh = warLight(shape, tint);
  mesh.position.set(at.x, height ?? groundHeight(at.x, at.z) + 0.055, at.z);
  mesh.rotation.y = heading;
  G.scene.add(mesh);
  // (a blow's mark goes with the body it's on: left where it landed, it hung in the air beside a foe knocked away)
  const from = on?.getWorldPosition(new Vec3()), now = new Vec3();
  const life = touch ? 0.14 : shape === 'sun' ? 1.12 : shape === 'rage' ? 0.81 : 0.53;
  let elapsed = 0;
  const effect = addEffect({
    update(dt: number) {
      elapsed += dt;
      const t = Math.min(1, elapsed / life), push = 1 - (1 - t) ** 4;
      const r = size * (0.19 + 0.81 * push);
      if (on && from && height !== undefined) {
        on.getWorldPosition(now).sub(from);
        mesh.position.set(at.x + now.x, height + now.y, at.z + now.z);
      }
      mesh.scale.set(r * across, shape === 'rage' ? size * push : r * across, r);
      if (shape === 'rage') mesh.rotation.y = heading + t * 1.64;
      mesh.material.opacity = shape === 'sun' ? 0.76 * push * (1 - t * t)
        : (touch ? 0.61 : 0.94) * (1 - t) * (0.52 + 0.48 * push);
      return t < 1;
    },
    dispose() {
      if (touch) contacts--;
      G.scene.remove(mesh);
      mesh.material.dispose();
    },
  });
  effect.update(0);
}

/** A single vortex winds tight on the raised hand or the ground under the
 * stance. Follow the actual cast clock, including interruption and haste. */
export function warCharge(player: Player, tint: number, stance = false) {
  const cast = player.casting;
  if (!cast) return;
  const mesh = warLight('gather', tint);
  G.scene.add(mesh);
  const effect = addEffect({
    update() {
      if (player.casting !== cast || cast.fired) return false;
      const k = Math.min(1, cast.t / Math.max(0.001, cast.fireAt));
      const at = stance ? player.pos : player.castPoint;
      mesh.position.copy(at);
      const r = stance ? 2.3 - k : 0.72 - 0.5 * k;
      if (stance) mesh.position.y = groundHeight(at.x, at.z) + 0.41 * r;
      mesh.rotation.y = -k * (3 + k * 4);
      mesh.scale.setScalar(r);
      mesh.material.opacity = (player.eyes && !stance ? 0.24 : 0.6) * k;
      return true;
    },
    dispose() { G.scene.remove(mesh); mesh.material.dispose(); },
  });
  effect.update();
}
