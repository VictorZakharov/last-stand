// Limited Vision. The clearing moves through the mist. The clouds themselves move with the wind.
import { Attribute, BackSide, Color, Fog, Mesh, Node, RepeatWrapping, UnlitMaterial } from '../engine/api/index.ts';
import { plane, sphere } from '../engine/api/shapes/index.ts';
import { latticeFbm, latticeNoise, smoothstep } from '../core/patterns';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { onWholeView, wholeView } from '../core/wholeView';
import { seenWithin } from '../core/sight';
import { mistCentre, mistRim, mistView, mistWisps, WIND } from '../core/mist';
import { G } from '../state';
import { outlineShooters } from './overlay/outline';

// Diffuse light through soft pockets of vapour. A directional highlight on each
// ridge reads as a reflection, particularly near eye level.
function mistMap() {
  const size = 256, canvas = canvasOf(size, size), ctx = ctx2d(canvas);
  const pixels = ctx.createImageData(size, size), noise = latticeFbm(5, 5, 397, 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const p = (j * size + i) * 4, u = i / size, v = j / size;
    const density = smoothstep(0.2, 0.8, noise(u, v));
    const light = 72 + 32 * density;
    pixels.data[p] = light * 0.86;
    pixels.data[p + 1] = light;
    pixels.data[p + 2] = light * 1.1;
    pixels.data[p + 3] = 62 + 185 * density;
  }
  ctx.putImageData(pixels, 0, 0);
  const map = textureFromCanvas(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

// The engine darkens everything beyond sight. Keep the mist dimmer on the clear side
// or its lit edge traces a bright loop. Only the faint inner edge wanders.
const fringe = latticeNoise(16, 16, 413);
type Row = [radius: number, alpha: number, light?: number, drift?: number, height?: number];
const blanket: Row[] = [
  [8, 1, 1.65], [1.3, 1, 1.65], [1.07, 0.92, 0.42], [0.71, 0.57, 0.38, 1], [0.38, 0, 0.38, 0.42],
];
const upper: Row[] = [
  [8, 1, 1.8], [3.1, 1, 1.8], [2.5, 1, 1.8], [1.95, 1, 1.8], [1.5, 1, 1.8],
  [1.12, 0.77, 0.46], [0.84, 0.49, 0.42, 0.65], [0.58, 0.21, 0.4, 0.9], [0.37, 0, 0.4, 0.3],
];
// At grazing angles we see into the sides of the same two banks. Rise from their soft
// fronts, thinning out overhead. The tall cylinders used to show their backs during a glide.
const lowerSlope: Row[] = [
  [2.1, 0, 1.65, 0, 7], [1.52, 0.72, 1.65, 0, 4.2], [1.3, 1, 1.65, 0, 2.2],
  [1.07, 0.96, 0.56, 0, 0.92], [0.71, 0, 0.38, 1, 0],
];
const upperSlope: Row[] = [
  [2.35, 0, 1.8, 0, 7], [1.5, 0.64, 1.8, 0, 3.8], [1.12, 0.86, 0.55, 0, 1.75],
  [0.84, 0.68, 0.45, 0.65, 0.4], [0.58, 0, 0.4, 0.9, -1.3],
];

// In close views every surface loses contrast with distance. Keep the arena's
// own fog intact for a return to the village or an unobstructed photo.
const depthFog = new Fog(0);
const moonlight = new Color(0x36435a), daylight = new Color(0x869d94);
let arenaFog: Fog | null = null;

function placeDepthFog(radius: number | null): void {
  if (radius === null && !arenaFog) return;
  if (G.scene.fog === depthFog) G.scene.fog = arenaFog;
  arenaFog = null;
  mistView.depth = 0;
  if (radius === null || !(G.scene.fog instanceof Fog)) return;
  const eye = G.camera.position;
  const depth = 1 - smoothstep(3.5, 11, eye.y);
  if (!depth) return;
  mistView.depth = depth;
  arenaFog = G.scene.fog;
  // Measure out from the hero as the shoulder camera backs away. Interpolate
  // extinction (inverse range) so the fog eases away throughout the glide.
  const behind = Math.hypot(eye.x - G.player.pos.x, eye.z - G.player.pos.z);
  const near = 0.55 + behind;
  const span = 1.16 * radius;
  depthFog.near = near + (arenaFog.near - near) * (1 - depth);
  depthFog.far = depthFog.near + 1 / (depth / span + (1 - depth) / (arenaFog.far - arenaFog.near));
  depthFog.color.lerpColors(arenaFog.color, G.arena.biome === 'crypt' ? moonlight : daylight, depth);
  G.scene.fog = depthFog;
}

function build() {
  const root = new Node(), map = mistMap();
  root.name = 'Limited Vision';
  G.scene.add(root);

  // The arena sky draws beyond the reach of scene fog. Let its stars or sun
  // bleed through overhead, but match the distant walls down at the horizon.
  const dome = sphere(80, 32, 24);
  const points = dome.attributes.position;
  const tint = new Attribute(new Float32Array(points.count * 4), 4);
  for (let i = 0; i < points.count; i++) {
    const elevation = points.getY(i) / 80;
    tint.setXYZW(i, 1, 1, 1, 0.96 - 0.75 * smoothstep(0.12, 0.86, elevation));
  }
  dome.setAttribute('color', tint);
  const sky = new Mesh(dome, new UnlitMaterial({
    side: BackSide, transparent: true, fog: false, depthWrite: false, vertexColors: true,
  }));
  sky.renderOrder = -20;
  root.add(sky);

  // The flats and slopes share their wind, wake and world coordinates.
  function layer(rows: Row[], y: number, opacity: number, wind: 0 | 1, wake: number) {
    const count = mistRim.length;
    const geo = plane(1, 1, count, rows.length - 1);
    const { position, uv } = geo.attributes;
    const color = new Attribute(new Float32Array(position.count * 4), 4);
    geo.setAttribute('color', color);
    const mesh = new Mesh(geo, new UnlitMaterial({
      map, transparent: true, fog: false, depthWrite: false, vertexColors: true, opacity,
    }));
    mesh.position.y = y;
    mesh.frustumCulled = false;
    mesh.renderOrder = -Math.round(10 * opacity);
    root.add(mesh);
    for (let row = 0; row < rows.length; row++) {
      const [, alpha, light = 1] = rows[row];
      for (let i = 0; i <= count; i++) color.setXYZW(row * (count + 1) + i, light, light, light, alpha);
    }

    return (radius: number, share: number) => {
      mesh.material.opacity = opacity * share;
      mesh.visible = share > 0;
      if (!mesh.visible) return;
      const centre = mistCentre(), wisps = mistWisps();
      const ox = centre.x + wake * (wisps.x - centre.x), oz = centre.z + wake * (wisps.z - centre.z);
      mesh.position.x = ox;
      mesh.position.z = oz;
      const span = wind ? 14 : 26;
      const offsetX = ox - G.time * WIND[wind].x, offsetZ = oz - G.time * WIND[wind].z;
      for (let i = 0; i <= count; i++) {
        const ray = mistRim[i % count], reach = radius * ray.reach;
        // Wind carries small irregular patches across the sight boundary. Keep
        // their heights steady so the horizon never rises and falls like surf.
        const air = fringe((offsetX + ray.x * radius) / 40, (offsetZ + ray.z * radius) / 40) - 0.5;
        for (let row = 0; row < rows.length; row++) {
          const index = row * (count + 1) + i;
          const [scale, , , drift = 0, height = 0] = rows[row];
          const distance = reach * scale + drift * air * 0.65;
          const x = ray.x * distance, z = ray.z * distance;
          position.setXYZ(index, x, height, z);
          // Offset the samples up the slope so the two layers have depth at eye level.
          const u = offsetX + x + height * 0.45, v = offsetZ + z - height * 0.3;
          if (wind) uv.setXY(index, 0.37 - v / span, 0.24 + u / span);
          else uv.setXY(index, u / span, v / span);
        }
      }
      position.needsUpdate = true;
    };
  }
  const base = layer(blanket, 0.48, 1, 0, 0);
  const haze = layer(upper, 1.8, 0.8, 1, 0.65);
  const bank = layer(lowerSlope, 0.48, 1, 0, 0);
  const veil = layer(upperSlope, 1.8, 0.8, 1, 0.65);
  function place(radius: number) {
    // The chosen mode changes before the camera even moves. Follow the actual lens through
    // the glide and feather each horizontal layer as the lens passes through its height.
    const eye = G.camera.position.y;
    const side = 1 - smoothstep(3, 15, eye);
    // In the close view these surfaces add only a little moving texture. Opaque
    // sheets slicing through pillars and foes made them pop out of the fog.
    sky.visible = mistView.depth > 0;
    sky.position.copy(G.camera.position);
    sky.material.color.copy(depthFog.color);
    sky.material.opacity = mistView.depth;
    const texture = 1 - 0.76 * mistView.depth;
    base(radius, smoothstep(0.48, 1.6, eye) * texture);
    haze(radius, smoothstep(1.8, 5.8, eye) * texture);
    bank(radius, side * texture);
    veil(radius, side * texture);
  }
  return { root, place };
}

let mist: ReturnType<typeof build> | undefined;
const shooters: Node[] = [];

/** Also called when photo mode takes or returns a frozen view. */
export function placeMist(): void {
  const radius = seenWithin();
  placeDepthFog(G.player && !wholeView() ? radius : null);
  if (radius === null || !G.player) {
    if (mist) mist.root.visible = false;
    if (shooters.length) {
      shooters.length = 0;
      outlineShooters(shooters);
    }
    return;
  }
  const { root, place } = mist ??= build();
  root.visible = !wholeView();
  if (root.visible) place(radius);
  shooters.length = 0;
  for (const foe of G.enemies) {
    if (foe.ally || !foe.hasRig) continue;
    const beyond = root.visible && foe.inMist;
    foe.obj.visible = !beyond || foe.revealedShooter;
    if (beyond && foe.revealedShooter) shooters.push(foe.obj);
  }
  outlineShooters(shooters);
}

onWholeView(placeMist);
