// `lab village --only grassStillAcrossZoom`: from above on High, zooming out from the lobby zoom to full zoom-out
// must not thin the grass (from play, "we should also not thin the grass depending on zoom level, if possible (if we
// can afford it in performance)"). Samples the same 5 m world disk of open meadow on High at lobbyZoom, 1.0, and
// maxZoom, checking that grass coverage and luminance stay steady while total shaded grass vertices stay within the
// High budget even at max zoom-out. `canary` restores distance thinning on zoom-out, which must be caught.
import { InstancedGeometry, Mesh, Ray, Vec3 } from './sceneApi.ts';
import { holdGrassSubpixel } from '../../../src/world/meadow';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { faceCamera, holdAdaptation, setZoom, viewMode } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { qualityLevel, useQuality } from '../../../src/core/quality';
import { ONE_GRASS } from '../../../src/world/meadowOne';
import { RUST } from '../../../src/engine';
import { drawFrame, drawNow, type Canvas } from './light';
import { tileOf } from './ladderLook';
import { viewBy } from './villageHallCull';
import { groundUnder, hiddenAround } from './villageGrassRing';
import { countRead, grassShaded, grassVertices } from './grassCount';
import { costInTurns, fenced, sure } from './gpuTurns';
import type { LightsChecked } from './villageLights';

/** open meadow beside the cottages, facing east */
const STAND = new Vec3(10, 0, 4);
const FACING = Math.PI / 2;
const HOUR = 12;
const SETTLE = 45;
/** world disk around STAND read at every zoom (m), and pixel stride */
const DISK_RADIUS = 4.5;
const STEP = 2;
/** a pixel showing a blade (on black) */
const LIT = 0.004;
/** the zooms tested from above, and the least factor High's shaded grass vertices must grow over lobbyZoom at each
 *  zoom-out (under thinning to 0.25x they shrink to 0.51x at zoom 1.0 and only 1.31x at zoom 1.7) */
const ZOOMS: [number, number][] = [[CAMERA.lobbyZoom, 1], [1.0, 1.5], [CAMERA.maxZoom, 3.5]];
/** the most a zoomed-out view's blade luminance on the same disk may drop below lobby zoom's */
const LEAST_LIGHT_SHARE = 0.7;
/** the most grass vertices High may shade even at max zoom-out (under the 1M-tri frame budget) */
const MOST_VERTICES = 750_000;
/** Former WebGL2 limit on High, shared by the paired timings and the moving comparison. */
const OLD_CAP = 0.25;

/** The share of `DISK_RADIUS` around `STAND` showing grass blades, and its mean blade light, drawn alone on black. */
function diskGrass(lab: Lab): { cover: number; light: number; pixels: number } {
  const meadow = G.scene.getObjectByName('meadow');
  if (!meadow) throw new Error('lab: village: no meadow in the scene');
  const hidden = hiddenAround(meadow);
  // (also hide non-instanced ground meshes inside `meadow` so only the grass blades draw on black)
  meadow.traverse((part) => {
    const mesh = part as Mesh;
    if (mesh.isMesh && mesh.visible && !(mesh.geometry as InstancedGeometry).isInstancedGeometry) hidden.push(mesh);
  });
  const background = G.scene.background;
  const turns = RUST.tune.shadowTurns;
  for (const o of hidden) o.visible = false;
  G.scene.background = null;
  RUST.tune.shadowTurns = 0;
  let frame: Canvas;
  try {
    drawFrame(lab);
    frame = drawFrame(lab);
  } finally {
    RUST.tune.shadowTurns = turns;
    for (const o of hidden) o.visible = true;
    G.scene.background = background;
  }
  const ray = new Ray();
  const ground = new Vec3();
  let pixels = 0;
  let blades = 0;
  let sumLight = 0;
  for (let y = 0; y < frame.height; y += STEP) {
    for (let x = 0; x < frame.width; x += STEP) {
      if (!groundUnder(frame, x, y, ray, ground)) continue;
      if (Math.hypot(ground.x - STAND.x, ground.z - STAND.z) > DISK_RADIUS) continue;
      pixels++;
      const i = (y * frame.width + x) * 4;
      const light = (frame.pixels[i] + frame.pixels[i + 1] + frame.pixels[i + 2]) / 3;
      if (light > LIT) {
        blades++;
        sumLight += light;
      }
    }
  }
  if (pixels < 100) throw new Error(`lab: village: grassStillAcrossZoom sampled only ${pixels} disk pixels`);
  return { cover: blades / pixels, light: sumLight / pixels, pixels };
}

/** WebGL2 has no placement pass to count. It shades every listed vertex, including those on cards
 *  the vertex shader will reject. Compare the old cap and the shared High setting at the same instant. */
async function webglDensity(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const full = ONE_GRASS.leastTufts;
  const change = (on: boolean): void => { ONE_GRASS.leastTufts = on && !canary ? full : OLD_CAP; };
  const moments: Pictured[] = [];
  const lines: string[] = [];
  const problems: string[] = [];
  const engine = RUST.bridge!.handle;
  const draw = (): void => drawNow(lab);
  const sample = (on: boolean) => {
    change(on);
    // Clear the other side's history and cover one jitter cycle before reading the same sample on both sides.
    engine.set_temporal_aa(true, true);
    for (let i = 0; i < 9; i++) draw();
    const frame = drawFrame(lab);
    if (!engine.temporal_resolved()) throw new Error('lab: WebGL2 density comparison requires High TAA');
    return { vertices: grassVertices(), frame };
  };
  holdAdaptation(true);
  try {
    for (const view of [CAMERA.lobbyZoom, 1, CAMERA.maxZoom, 'third', 'first'] as const) {
      const top = typeof view === 'number';
      await viewBy(lab, top ? 'top' : view);
      if (top) setZoom(view);
      G.player.walkTo = null;
      G.player.place(STAND, FACING);
      faceCamera(FACING);
      await lab.step(SETTLE * 2);
      const name = top ? `zoom ${view}` : view;
      const before = sample(false);
      const after = sample(true);
      if (!before.vertices || !after.vertices) throw new Error(`lab: no meadow at ${name}`);
      lines.push(`WebGL2 High ${name}, cap to full: ${before.vertices} to ${after.vertices} grass vertices`);
      if (view === CAMERA.maxZoom && after.vertices <= before.vertices) {
        problems.push('WebGL2 High still draws the capped grid at maximum zoom-out');
      }
      if (canary) continue;
      moments.push({
        label: `WebGL2 High, ${name}`,
        notes: ['TAA on throughout', 'Old cap at left, full density at right'],
        tiles: [tileOf(before.frame, 'screen'), tileOf(after.frame, 'screen'),
          centreDetail(before.frame, 'Old cap'), centreDetail(after.frame, 'Full density')],
      });
      const time = G.time;
      if (fenced()) {
        lines.push('  GPU timestamps unavailable');
        continue;
      }
      const cost = await costInTurns(change, draw, { rounds: 16, renders: 6 });
      if (G.time !== time || !engine.temporal_resolved()) throw new Error('lab: scene or TAA changed during timing');
      if (!cost) throw new Error('lab: no WebGL2 GPU times');
      lines.push(`  GPU frame ${cost.off.toFixed(2)} to ${cost.on.toFixed(2)} ms, paired difference `
        + `${cost.takes.toFixed(2)} ± ${cost.error.toFixed(2)} ms (${cost.renders} frames each)`
        + (sure(cost) ? '' : ', within noise'));
    }
  } finally {
    ONE_GRASS.leastTufts = full;
    holdAdaptation(false);
    engine.set_temporal_aa(true, true);
  }
  if (canary) return { lines, problems: [], caught: problems.length > 0, moments: [] };
  return { lines, problems, caught: null, moments };
}

/** High grass coverage and vertex count across top-down zoom levels. */
export async function grassStillAcrossZoom(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const keptView = viewMode();
  const keptLevel = qualityLevel();
  const keptGrass = { ...ONE_GRASS };
  const moments: Pictured[] = [];
  const problems: string[] = [];
  const readings: { zoom: number; leastGrowth: number; light: number; vertices: number }[] = [];
  holdHour(HOUR);
  useQuality('high');
  try {
    if (RUST.backend === 'webgl2') return await webglDensity(lab, canary);
    await viewBy(lab, 'top');
    G.player.walkTo = null;
    G.player.place(STAND, FACING);
    faceCamera(FACING);
    for (const [zoom, leastGrowth] of ZOOMS) {
      if (canary && zoom > CAMERA.lobbyZoom) {
        ONE_GRASS.leastTufts = 0.25;
        ONE_GRASS.reach = 10;
      } else {
        Object.assign(ONE_GRASS, keptGrass);
      }
      setZoom(zoom);
      await lab.step(SETTLE);
      const since = countRead();
      drawFrame(lab);
      const { vertices } = await grassShaded(lab, since);
      if (!canary) moments.push(await lab.screen(`top: High, zoom ${zoom}`, []));
      G.player.obj.visible = false;
      let read: { cover: number; light: number; pixels: number };
      try {
        read = diskGrass(lab);
      } finally {
        G.player.obj.visible = true;
      }
      readings.push({ zoom, leastGrowth, light: read.light, vertices });
    }
  } finally {
    Object.assign(ONE_GRASS, keptGrass);
    setZoom(CAMERA.lobbyZoom);
    useQuality(keptLevel);
    holdHour(null);
    await viewBy(lab, keptView);
  }
  const base = readings[0];
  let thinned = false;
  for (const r of readings.slice(1)) {
    const share = r.light / Math.max(base.light, 1e-4);
    if (share < LEAST_LIGHT_SHARE) {
      thinned = true;
      problems.push(`grassStillAcrossZoom: at zoom ${r.zoom} grass light dropped to ${(share * 100).toFixed(0)}% `
        + `of lobby zoom (${r.light.toFixed(3)} vs ${base.light.toFixed(3)}, `
        + `least ${(LEAST_LIGHT_SHARE * 100).toFixed(0)}%)`);
    }
    const growth = r.vertices / Math.max(base.vertices, 1);
    if (growth < r.leastGrowth) {
      thinned = true;
      problems.push(`grassStillAcrossZoom: at zoom ${r.zoom} High shades only ${growth.toFixed(2)}x lobby zoom's `
        + `vertices (${r.vertices} vs ${base.vertices}, least ${r.leastGrowth}x: grass thinned on zoom-out)`);
    }
    if (r.vertices > MOST_VERTICES) {
      problems.push(`grassStillAcrossZoom: at zoom ${r.zoom} High shades ${r.vertices} grass vertices `
        + `(at most ${MOST_VERTICES})`);
    }
  }
  const summary = readings.map((r) => `zoom ${r.zoom}: light ${r.light.toFixed(3)}, ${r.vertices} verts`).join('; ');
  const line = `grass across top-down zooms: ${summary}`;
  if (canary) return { lines: [line], problems: [], caught: thinned, moments: [] };
  return { lines: [line], problems, caught: null, moments };
}

/** world-space points sampled on the open meadow during a top-down walk (`x`, `z` bounds and spacing in m) */
const WALK_PATCH = { x0: 6, x1: 14, z0: -3, z1: 4, step: 0.25 };
/** consecutive walking frames read at each zoom, and distance walked north per frame (m, ~7 m/s at 60 fps) */
const WALK_FRAMES = 17;
const WALK_STEP_M = 0.12;
/** zooms tested for walking shimmer */
const WALK_ZOOMS = [CAMERA.lobbyZoom, 1.0];
/** the most a world-tracked 3x3 px patch or 1px sample of grass may change frame to frame while walking (over bare) */
const MOST_WALK_SHIMMER = 0.025;
const MOST_WALK_PIX_SHIMMER = 0.04;

/** The meadow's blades shown or hidden (its ground stays). */
function showBlades(shown: boolean): void {
  G.arena.village!.meadow.traverse((part) => {
    const mesh = part as Mesh;
    if (mesh.isMesh && (mesh.geometry as InstancedGeometry).isInstancedGeometry) mesh.visible = shown;
  });
}

/** Luminance of an integer pixel at (x, y) in `canvas`. */
function lumAt(canvas: Canvas, x: number, y: number): number {
  const i = (y * canvas.width + x) * 4;
  return 0.2126 * canvas.pixels[i] + 0.7152 * canvas.pixels[i + 1] + 0.0722 * canvas.pixels[i + 2];
}

/** Bilinearly interpolated luminance at exact floating-point pixel coordinates `(fx, fy)` in `canvas`, eliminating
 *  nearest-pixel rounding jitter (`+-0.5 px`) so frame-to-frame change isolates true temporal aliasing / shimmer. */
function lumBilinear(canvas: Canvas, fx: number, fy: number): number {
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0;
  const l00 = lumAt(canvas, x0, y0), l10 = lumAt(canvas, x0 + 1, y0);
  const l01 = lumAt(canvas, x0, y0 + 1), l11 = lumAt(canvas, x0 + 1, y0 + 1);
  return (l00 * (1 - tx) + l10 * tx) * (1 - ty) + (l01 * (1 - tx) + l11 * tx) * ty;
}

/** Mean bilinear luminance of a 3x3 pixel patch centered at exact `(fx, fy)`. */
function patchLum(canvas: Canvas, fx: number, fy: number): number {
  let sum = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) sum += lumBilinear(canvas, fx + dx, fy + dy);
  }
  return sum / 9;
}

/** Frame-to-frame shimmer of fixed world points in `WALK_PATCH` while the hero and camera walk smoothly in top-down
 *  view: both per-pixel (`pixel`) and 3x3-pixel patch (`patch`) mean relative luminance change across consecutive
 *  frames at exact bilinearly tracked screen positions. Sub-pixel cutout blades alias in and out as the pixel grid
 *  slides over the meadow, spiking both numbers. */
async function measureWalkShimmer(lab: Lab, zoom: number, bladesShown: boolean) {
  setZoom(zoom);
  G.player.walkTo = null;
  G.player.place(STAND, FACING);
  faceCamera(FACING);
  await lab.step(SETTLE * 2);
  showBlades(bladesShown);
  G.player.obj.visible = false;
  const points: Vec3[] = [];
  for (let z = WALK_PATCH.z0; z <= WALK_PATCH.z1; z += WALK_PATCH.step) {
    for (let x = WALK_PATCH.x0; x <= WALK_PATCH.x1; x += WALK_PATCH.step) points.push(new Vec3(x, 0.15, z));
  }
  const bridge = RUST.bridge!;
  const stamps = new Set<number>();
  let last: Canvas | undefined;
  const prevPix = new Float32Array(points.length).fill(-1);
  const prevPatch = new Float32Array(points.length).fill(-1);
  let pixDiff = 0, pixSum = 0, patchDiff = 0, patchSum = 0, pairs = 0;
  const proj = new Vec3();
  const drawing = lab.drawing;
  try {
    // One render per step. Start each pass with its own history and settle one full jitter cycle,
    // so the first frames with blades never borrow light from the bare meadow.
    lab.drawing = false;
    const temporal = RUST.tune.temporalAA > 0;
    if (temporal) bridge.handle.set_temporal_aa(true, true);
    for (let warm = 0; warm < 9; warm++) drawNow(lab);
    if (bridge.handle.temporal_resolved() !== temporal) throw new Error('lab: wrong TAA state on walk');
    if (bladesShown) bridge.levels.clockTimes();
    for (let f = 0; f < WALK_FRAMES; f++) {
      G.player.place(new Vec3(STAND.x, 0, STAND.z - (f + 1) * WALK_STEP_M), FACING);
      await lab.step(1);
      const frame = drawFrame(lab);
      if (bladesShown) last = frame;
      const stamp = bridge.levels.gpuClock().frame;
      if (stamp) stamps.add(stamp);
      for (let i = 0; i < points.length; i++) {
        proj.copy(points[i]).project(G.camera);
        const fx = (proj.x * 0.5 + 0.5) * frame.width - 0.5;
        // (canvas pixels are bottom-up in drawFrame)
        const fy = (proj.y * 0.5 + 0.5) * frame.height - 0.5;
        if (proj.z < -1 || proj.z > 1 || fx < 2 || fx >= frame.width - 3 || fy < 2 || fy >= frame.height - 3) {
          prevPix[i] = -1;
          continue;
        }
        const p = lumBilinear(frame, fx, fy);
        const p3 = patchLum(frame, fx, fy);
        if (prevPix[i] >= 0) {
          pixDiff += Math.abs(p - prevPix[i]);
          pixSum += 0.5 * (p + prevPix[i]);
          patchDiff += Math.abs(p3 - prevPatch[i]);
          patchSum += 0.5 * (p3 + prevPatch[i]);
          pairs++;
        }
        prevPix[i] = p;
        prevPatch[i] = p3;
      }
      // Yield after tracking the frame. WebGL timer queries return on the next browser turn.
      // Give bare ground and grass the same cadence, even without a GPU timer.
      await window.__labClock.realFrame();
    }
  } finally {
    G.player.walkTo = null;
    G.player.obj.visible = true;
    lab.drawing = drawing;
    showBlades(true);
  }
  if (pairs < 200) throw new Error(`lab: village: grassSteadyWalkAbove tracked only ${pairs} world-point pairs`);
  // Time only the drawn frames we actually read, excluding the warm-up and bare-ground pass.
  const times = bladesShown ? bridge.levels.clockTimes().filter(([id]) => stamps.has(id))
    .map(([, ms]) => ms).sort((a, b) => a - b) : [];
  const gpu = times.length >= 5 ? `${times[Math.floor(times.length / 2)].toFixed(2)} ms (${times.length})` : 'untimed';
  return {
    pixel: pixDiff / Math.max(pixSum, 1e-6),
    patch: patchDiff / Math.max(patchSum, 1e-6),
    tracked: pairs, gpu, last,
  };
}

/** The sheet scales the whole view down. Keep the same central patch at the scene's own pixels too. */
function centreDetail(frame: Canvas, name: string) {
  const width = Math.min(frame.width, 340);
  const height = Math.min(frame.height, 560);
  const x = Math.floor((frame.width - width) / 2);
  const y = Math.floor((frame.height - height) / 2);
  const pixels = new Float32Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const from = ((y + row) * frame.width + x) * 4;
    pixels.set(frame.pixels.subarray(from, from + width * 4), row * width * 4);
  }
  return tileOf({ pixels, width, height, hdr: frame.hdr }, name);
}

/** Walk the same route with the bare ground and with the meadow. Report the flicker the blades add. */
async function grassFlicker(lab: Lab, zoom: number) {
  const bare = await measureWalkShimmer(lab, zoom, false);
  const shown = await measureWalkShimmer(lab, zoom, true);
  return {
    bare,
    shown,
    gpu: shown.gpu,
    last: shown.last!,
    netPix: Math.max(0, shown.pixel - bare.pixel),
    netPatch: Math.max(0, shown.patch - bare.patch),
  };
}

/** Top-down High grass must not shimmer when walking around (from play, "redraw is fixed, but now there is shimmer,
 *  esp when walking around in top down view"). */
export async function grassSteadyWalkAbove(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const keptView = viewMode();
  const keptLevel = qualityLevel();
  holdHour(HOUR);
  useQuality('high');
  const lines: string[] = [];
  const problems: string[] = [];
  const temporal = RUST.tune.temporalAA;
  const full = ONE_GRASS.leastTufts;
  const moments: Pictured[] = [];
  let shimmered = false;
  try {
    await viewBy(lab, 'top');
    // Remove both forms of blade antialiasing in the canary. TAA can mask the material fault alone.
    if (canary) RUST.tune.temporalAA = 0;
    holdGrassSubpixel(canary);
    for (const zoom of WALK_ZOOMS) {
      const { bare, shown, netPix, netPatch, gpu, last } = await grassFlicker(lab, zoom);
      if (!canary && temporal > 0) {
        if (RUST.backend === 'webgl2') {
          ONE_GRASS.leastTufts = OLD_CAP;
          const capped = await measureWalkShimmer(lab, zoom, true);
          ONE_GRASS.leastTufts = full;
          lines.push(`zoom ${zoom} median walking GPU, TAA on, cap to full: ${capped.gpu} to ${gpu}`);
        }
        const samples = RUST.bridge!.handle.scene_samples();
        RUST.tune.temporalAA = 0;
        const off = await grassFlicker(lab, zoom);
        RUST.tune.temporalAA = temporal;
        if (RUST.bridge!.handle.temporal_resolved()) throw new Error('lab: baseline walk still used TAA');
        const percent = (n: number) => (n * 100).toFixed(2) + '%';
        lines.push(`zoom ${zoom} raw 1px change, TAA off to on: `
          + `bare ${percent(off.bare.pixel)} to ${percent(bare.pixel)}, `
          + `with grass ${percent(off.shown.pixel)} to ${percent(shown.pixel)}`);
        lines.push(`${RUST.backend} High ${samples}x zoom ${zoom} TAA off to on: `
          + `1px ${percent(off.netPix)} to ${percent(netPix)}, 3x3 ${percent(off.netPatch)} to ${percent(netPatch)}`);
        lines.push(`zoom ${zoom} median whole frame GPU, TAA off to on: ${off.gpu} to ${gpu}`);
        moments.push({
          label: `${RUST.backend} High, zoom ${zoom}`,
          notes: ['Walking, final frame', 'TAA off on the left, on at right', 'Centre detail at full resolution'],
          tiles: [tileOf(off.last, 'screen'), tileOf(last, 'screen'),
            centreDetail(off.last, 'TAA off'), centreDetail(last, 'TAA on')],
        });
        // Subtracting the bare baseline alone can hide an error affecting the whole screen.
        if (shown.pixel > off.shown.pixel * 1.1) {
          problems.push(`TAA increased total 1px shimmer by over 10% at zoom ${zoom}`);
        }
        if (off.netPix > 0.01 && netPix > 0.9 * off.netPix) {
          problems.push(`TAA did not reduce 1px shimmer by 10% at zoom ${zoom}`);
        }
      }
      lines.push(`walk shimmer top zoom ${zoom}: 3x3 patch ${(netPatch * 100).toFixed(1)}% `
        + `over bare ${(bare.patch * 100).toFixed(1)}% (at most ${(MOST_WALK_SHIMMER * 100).toFixed(1)}%), `
        + `1px ${(netPix * 100).toFixed(1)}% over bare ${(bare.pixel * 100).toFixed(1)}% `
        + `(at most ${(MOST_WALK_PIX_SHIMMER * 100).toFixed(1)}%)`);
      if (netPatch > MOST_WALK_SHIMMER || netPix > MOST_WALK_PIX_SHIMMER) {
        shimmered = true;
        problems.push(`grassSteadyWalkAbove: top zoom ${zoom} shimmers ${(netPatch * 100).toFixed(1)}% (3x3) / `
          + `${(netPix * 100).toFixed(1)}% (1px) per frame (at most ${(MOST_WALK_SHIMMER * 100).toFixed(1)}% / `
          + `${(MOST_WALK_PIX_SHIMMER * 100).toFixed(1)}%)`);
      }
    }
  } finally {
    ONE_GRASS.leastTufts = full;
    RUST.tune.temporalAA = temporal;
    holdGrassSubpixel(false);
    setZoom(CAMERA.lobbyZoom);
    useQuality(keptLevel);
    holdHour(null);
    await viewBy(lab, keptView);
  }
  if (canary) return { lines, problems: [], caught: shimmered, moments: [] };
  return { lines, problems, caught: null, moments };
}
