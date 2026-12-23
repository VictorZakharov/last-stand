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

export function lustre(tint: number, glass = false, satin = false) {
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
  // A satin glaze scatters the reflection under the crown. Keep the
  // army colour visible even where a polished metal would mirror black.
  if (satin) {
    ctx.fillStyle = '#fff6';
    ctx.fillRect(0, 0, 128, 128);
  }
  const mat = enamel(c, tint, glass ? 0.45 : 0.32, glass ? 0.31 : 0.35);
  mat.emissive.set(tint);
  mat.metalness = glass ? 0.16 : 0.78;
  mat.transparent = glass;
  mat.opacity = glass ? 0.72 : 1;
  return mat;
}

// The stair shades the sides of the black pieces. Reflect a broad, cool pane
// and a narrower return from the window, leaving the underside dark.
export function ebonyLacquer() {
  const canvas = canvasOf(128), ctx = ctx2d(canvas);
  const sky = ctx.createLinearGradient(0, 128, 0, 0);
  sky.addColorStop(0, '#39302f');
  sky.addColorStop(0.42, '#4e4541');
  sky.addColorStop(0.54, '#69605e');
  sky.addColorStop(0.75, '#9f9b9d');
  sky.addColorStop(1, '#84848a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 128, 128);
  for (const [x, width] of [[24, 23], [116, 12]]) {
    const pane = ctx.createLinearGradient(x - width, 0, x + width, 0);
    pane.addColorStop(0, '#bcd6ff00');
    pane.addColorStop(0.56, '#cddfff99');
    pane.addColorStop(1, '#bcd6ff00');
    ctx.fillStyle = pane;
    ctx.fillRect(x - width, 0, 2 * width, 128);
  }
  const mat = enamel(canvas, 0x373341, 0.115, 0.34);
  mat.metalness = 0.09;
  return mat;
}

/** Called after assembly, before the whole set is batched. Both sides catch the same pair of tall windows. */
export function polishPiece(piece: Node, horse: boolean, only?: LitMaterial) {
  for (const child of piece.children) {
    const mesh = child as Mesh;
    if (!mesh.isMesh || (only && mesh.material !== only)) continue;
    const normal = mesh.geometry.getAttribute('normal'), uv = mesh.geometry.getAttribute('uv');
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < normal.count; i++) {
      const x = normal.getX(i), y = normal.getY(i);
      // (a carved horse turns its face a hundred ways in a few millimetres: over the whole of the window its mane
      // flashed from white to black lock by lock, like crumpled foil. It sees the middle of it, softened)
      if (horse && pos.getY(i) > 0.012) uv.setXY(i, 0.5 + 0.2 * x, 0.6 + 0.3 * y);
      else uv.setXY(i, 0.5 + 0.46 * x, 0.5 + 0.49 * y);
    }
  }
}
