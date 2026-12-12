// The clasp's cut diamond, repeated as a spell opens. One transparent plane per impression.
// Its tracery is drawn once per spell. The sparks go into the game's existing GPU pool.
import { Mesh, type Vec3 } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { additive } from '../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { G } from '../state';
import { TAU } from '../util';
import { groundHeight } from '../world/ground';
import { addEffect } from './effects';
import { col, particles } from './particles';

const rays = { cinder: 7, storm: 5, thread: 4, star: 8, void: 5, frost: 6, vortex: 6, veil: 4 };
type Seal = keyof typeof rays;
const plate = plane(2, 2);
const maps = new Map<Seal, ReturnType<typeof textureFromCanvas>>();

// Canvas offsets from the centre, shared by the six etched arms and the spires.
const branches = [[40, 52, 12], [53, 68, 15]] as const;
const point = 101;
export const flakeSpikes = Array.from({ length: rays.frost }, (_, i) => {
  const a = i * TAU / rays.frost, c = Math.cos(a), s = Math.sin(a);
  const at = (along: number, across: number, scale: number) => ({
    x: (along * c - across * s) / 128, z: (along * s + across * c) / 128, scale,
  });
  return [at(34, 0, 0.42), at(78, 0, 0.74), at(point, 0, 1.18),
    ...branches.flatMap(([, end, width], i) => [at(end, width, 0.48 + i * 0.12), at(end, -width, 0.48 + i * 0.12)])];
}).flat();

function inscription(kind: Seal) {
  const cached = maps.get(kind);
  if (cached) return cached;
  const canvas = canvasOf(256, 256), c = ctx2d(canvas);
  c.translate(128, 128);
  c.strokeStyle = '#fff';
  c.lineJoin = c.lineCap = 'round';
  const arc = (r: number, from: number, to: number, width: number) => {
    c.lineWidth = width;
    c.beginPath();
    c.arc(0, 0, r, from, to);
    c.stroke();
  };
  const line = (...xy: number[]) => {
    c.beginPath();
    c.moveTo(xy[0], xy[1]);
    for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
    c.stroke();
  };
  const n = rays[kind], angle = TAU / n;
  for (let j = 0; j < n; j++) {
    c.rotate(angle);
    arc(98, 0.12, angle - 0.12, 2);
    arc(104, angle * 0.24, angle * 0.76, 1);
    c.lineWidth = 2.5;
    line(86, 0, point, -7, 121, 0, point, 7, 86, 0);
    line(99, 0, 105, 0);
    switch (kind) {
      case 'frost':
        line(16, 0, 86, 0);
        for (const [base, end, width] of branches) line(end, -width, base, 0, end, width);
        break;
      case 'storm': line(18, -7, 59, 12, 48, -6, 86, 0); break;
      case 'star': line(27, -11, j % 2 ? 64 : 86, 0, 27, 11); break;
      case 'thread':
        c.beginPath();
        c.ellipse(53, 0, 33, 14, 0, 0, TAU);
        c.stroke();
        line(77, -11, 77, 11);
        break;
      case 'void': line(42, -32, 76, 0, 42, 32); break;
      case 'veil': line(34, -34, 86, 0, 34, 34); line(47, -14, 65, 0, 47, 14); break;
      case 'vortex':
      case 'cinder':
        c.beginPath();
        c.moveTo(20, 0);
        c.bezierCurveTo(56, kind === 'vortex' ? -60 : -22, 56, 20, 86, 0);
        c.quadraticCurveTo(55, 24, 39, 9);
        c.stroke();
        break;
    }
  }
  // A soft falloff around the pen strokes keeps the thin edges visible from above.
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 0.45;
  c.shadowBlur = 6;
  c.shadowColor = '#fff';
  c.drawImage(canvas, 0, 0);
  const map = textureFromCanvas(canvas);
  maps.set(kind, map);
  return map;
}

function sealMesh(kind: Seal, tint: number) {
  const mat = additive(tint, 2, 0);
  mat.map = inscription(kind);
  const mesh = new Mesh(plate, mat);
  mesh.name = 'Mage seal ' + kind;
  return { mesh, mat };
}

export function warmSeal(kind: Seal): Mesh {
  return sealMesh(kind, 0xffffff).mesh;
}

/** The spell's seal rises and fades in place. One swell, no repeated flash. No lights, hit
 * checks or random rolls. Only on the ground. */
export function spellSeal(kind: Seal, at: Vec3, tint: number, radius: number): void {
  const { mesh, mat } = sealMesh(kind, tint);
  const x = at.x, y = groundHeight(at.x, at.z) + 0.064, z = at.z;
  const inward = kind === 'vortex' || kind === 'void' || kind === 'thread';
  const life = kind === 'frost' ? 1.15 : 0.82;
  // Leave the flake at rest once the ice has spread. The sparks still run on the opening clock.
  const hold = 2.3, thaw = 1.5;
  const duration = kind === 'frost' ? hold + thaw : life;
  mesh.position.set(x, y, z);
  G.scene.add(mesh);
  let t = 0;
  const effect = addEffect({
    update(dt: number) {
      t += dt;
      const u = Math.min(1, t / life), open = 1 - (1 - u) ** 4;
      const spin = kind === 'frost' ? 0 : (inward ? -1 : 1) * (0.26 * open + u * 0.32);
      mesh.rotation.set(-Math.PI / 2, 0, spin);
      // The ice grows out of fixed points, so brighten the flake in place.
      mesh.scale.setScalar(radius * (kind === 'frost' ? 1 : inward ? 1 - 0.47 * u : 0.32 + 0.62 * open + 0.06 * u));
      let remaining = 1 - u * u;
      if (kind === 'frost') {
        const melt = Math.max(0, Math.min(1, (t - hold) / thaw));
        remaining = (1 - 0.23 * u) * (1 - melt * melt * (3 - 2 * melt));
      }
      mat.opacity = 0.85 * open * remaining;
      return t < duration;
    },
    dispose() { G.scene.remove(mesh); mat.dispose(); },
  });
  effect.update(0);

  // One spark per point. Embers curl up, ice needles fly out and the pull of a vortex
  // sends sparks spiralling in.
  const color = col(0xfff7df, 2.2), colorEnd = col(tint, 1.3);
  const n = rays[kind];
  for (let j = 0; j < n; j++) {
    const a = j * TAU / n, dx = Math.cos(a), dz = Math.sin(a);
    const r = radius * (inward ? 0.94 : 0.34);
    const speed = (inward ? -0.82 : 1.18) * radius / life;
    const turn = kind === 'frost' ? 0 : kind === 'vortex' ? 1.6 : 0.32;
    particles.glow.spawn({
      x: x + r * dx, y: y + 0.03, z: z + r * dz,
      vx: speed * dx - turn * dz,
      vz: speed * dz + turn * dx,
      vy: kind === 'frost' ? 0.45 : 1.1 + 0.6 * Math.cos(a * 3),
      life: life * (0.6 + 0.15 * (j % 3)), size: 0.11, sizeEnd: 0.015, drag: 0.7, color, colorEnd,
    });
  }
}
