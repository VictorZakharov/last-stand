// The arrow flies point first. Its wake follows the path it took through the world,
// so a tight turn leaves a loop hanging in the air behind it.
import { DoubleSide, LitMaterial, Mesh, Vec3 } from '../engine/api/index.ts';
import { ARROW, arrowGeometry } from '../entities/models/bow';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { reducedMotion } from '../ui/kit/motion';
import { G } from '../state';
import { lightStrip } from './lightStrip';

const FORWARD = new Vec3(0, 0, 1);
const red = new LitMaterial({ vertexColors: true, side: DoubleSide, emissive: 0xf92619, emissiveIntensity: 1.6 });
let ribbon: ReturnType<typeof textureFromCanvas> | undefined;

/** The ribbon's light: white-hot down its middle, blood red to its edges, going out along it. */
export function crimsonGlow() {
  if (ribbon) return ribbon;
  const c = canvasOf(128), ctx = ctx2d(c);
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  for (const [at, colour] of [[0, '#ffe4bd'], [0.027, '#ff7160'], [0.085, '#ff1322'],
    [0.18, '#ff0013ab'], [0.48, '#e800133e'], [1, '#bd001000']] as const) {
    g.addColorStop(0.5 - at / 2, colour);
    g.addColorStop(0.5 + at / 2, colour);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  const tail = ctx.createLinearGradient(0, 0, c.width, 0);
  tail.addColorStop(0, '#fff');
  tail.addColorStop(0.44, '#ffffffce');
  tail.addColorStop(1, '#ffffff00');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = tail;
  ctx.fillRect(0, 0, c.width, c.height);
  return ribbon = textureFromCanvas(c);
}

export function crimsonSamples() {
  const strip = lightStrip('crimson-wake', 2, 1, true, crimsonGlow());
  strip.mesh.visible = true;
  return [new Mesh(arrowGeometry(), red), strip.mesh];
}

export function crimsonArrow(origin: Vec3) {
  const shaft = new Mesh(arrowGeometry(), red);
  shaft.name = 'crimson-arrow';
  shaft.scale.set(3.1, 3.1, 1.08);
  shaft.position.copy(origin);
  const calm = reducedMotion();
  const path = Array.from({ length: calm ? 19 : 63 }, () => origin.clone());
  const trail = lightStrip('crimson-wake', path.length, 1, true, crimsonGlow());
  G.scene.add(shaft, trail.mesh);
  let fade = 0;
  return {
    sample(p: Vec3) { path.unshift(path.pop()!.copy(p)); },
    show(p: Vec3, dir: Vec3, done: boolean, dt: number) {
      if (done) fade = Math.min(1, fade + dt / 0.26);
      shaft.visible = !done;
      shaft.position.copy(p).addScaledVector(dir, -ARROW * shaft.scale.z / 2);
      shaft.quaternion.setFromUnitVectors(FORWARD, dir);
      trail.mesh.visible = true;
      trail.mat.opacity = (1 - fade) * (calm ? 0.5 : 1);
      trail.lay(path, 0, 0.21 * (1 - fade), 0);
      return fade < 1;
    },
    dispose() { G.scene.remove(shaft); trail.dispose(); },
  };
}
