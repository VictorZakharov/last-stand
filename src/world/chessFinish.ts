// Small polished surfaces. A normal lookup adds the window and dark horizon missing in the room's warm light.
// It follows each piece as it moves, with the real highlights still supplied by the lamps.
import { CanvasTexture, LitMaterial, Mesh, SRGBColorSpace, type Node } from '../engine/api/index.ts';
import { canvasOf, ctx2d } from '../core/textures';

export function enamel(canvas: HTMLCanvasElement, color: number, glow: number, roughness: number) {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new LitMaterial({ map, color, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow,
    metalness: 0.32, roughness, envMapIntensity: 0.35 });
}

export function lustre(tint: number, glass = false) {
  const c = canvasOf(128), ctx = ctx2d(c);
  const band = ctx.createLinearGradient(0, 0, 0, 128);
  const stops = glass ? ['#162033', '#eaf6ff', '#7390af', '#122039', '#d6f6ff', '#45556f', '#ffffff', '#162031']
    : ['#35313a', '#ffffff', '#878792', '#120e16', '#24212b', '#acb0bd', '#ffffff', '#29222a'];
  [0, 0.13, 0.34, 0.42, 0.53, 0.67, 0.86, 1].forEach((v, i) => band.addColorStop(v, stops[i]));
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, 128, 128);
  for (const x of [18, 110]) {
    const strip = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
    ['#0000', '#000d', '#fffe', '#fff3', '#0009', '#0000'].forEach((col, i) => strip.addColorStop(i / 5, col));
    ctx.fillStyle = strip;
    ctx.fillRect(x - 16, 0, 32, 128);
  }
  for (const x of [37, 91]) {
    const spot = ctx.createRadialGradient(x, 34, 2, x, 34, 13);
    spot.addColorStop(0, 'white');
    spot.addColorStop(1, '#fff0');
    ctx.fillStyle = spot;
    ctx.fillRect(x - 13, 21, 26, 26);
  }
  const mat = enamel(c, tint, glass ? 0.57 : 0.36, 0.17);
  mat.emissive.set(tint);
  mat.metalness = glass ? 0.16 : 0.78;
  mat.transparent = glass;
  mat.opacity = glass ? 0.72 : 1;
  return mat;
}

/** Called after assembly, before the whole set is batched. Both sides catch the same pair of tall windows. */
export function polishPiece(piece: Node, horse: boolean) {
  for (const child of piece.children) {
    const mesh = child as Mesh;
    if (!mesh.isMesh) continue;
    const normal = mesh.geometry.getAttribute('normal'), uv = mesh.geometry.getAttribute('uv');
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < normal.count; i++) {
      const x = normal.getX(i), y = normal.getY(i);
      // Curve the reflected window across the carved horse's broad cheek.
      if (horse && pos.getY(i) > 0.012 && Math.abs(x) > 0.8) {
        uv.setXY(i, 0.5 + 0.32 * x, 0.18 + 11 * pos.getY(i) + 5 * pos.getZ(i));
      } else uv.setXY(i, 0.5 + 0.46 * x, 0.5 + 0.49 * y);
    }
  }
}
