// Worker-safe procedural 2D canvas textures for the village's materials (`makeMatsSteps` in `world/village.ts`):
// cottage/hall windows, chronicle pages, notice board paper, street lamp glass, and the stash chest's hoard maps.
// Painted off-thread in `villagePrebuild.worker.ts` and transferred as `ImageBitmap`s so `makeMatsSteps` does zero
// main-thread 2D canvas work during `Raising the walls`.
import { CanvasTexture, Color, RepeatWrapping, SRGBColorSpace } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry, TAU } from '../util';
import { chased, coinFaces, coinsPile, lockPlate, quiltedLining, type Relief } from './hoardPieces';

/** the hall's windows' glass: how much of what's past it its panes hold back (0 clear, 1 whole), and its tint (old
 *  glass, a little green) */
export const GLASS = { through: 0.12, tint: [70, 84, 76], opacity: 0.99 } as const;

/** how bright a street lamp's panes are drawn by day and by night (their picture's colours times these): drawn in
 *  a lit glowing material with the lamp's light 0.25 m off them, they burned white and the bloom hid the whole
 *  lantern ("lights too bright, can't see geometry even"; `lab village`'s lamps check) */
export const LANTERN_PANE = { day: new Color(0.105, 0.094, 0.077), night: new Color(0.83, 0.57, 0.32) };

/** All procedural 2D canvas textures consumed by `makeMatsSteps`. */
export interface VillageMaterialMaps {
  panes: { glass: CanvasTexture; lit: CanvasTexture; leads: CanvasTexture };
  lining: Relief;
  paperMap: CanvasTexture;
  pagesLeftMap: CanvasTexture;
  pagesRightMap: CanvasTexture;
  pagesEdgeMap: CanvasTexture;
  goldMaps: Relief;
  coinMaps: Relief;
  giltMaps: Relief;
  lockMaps: Relief;
  lanternMap: CanvasTexture;
}

/** Paint every procedural canvas texture needed by `makeMatsSteps` (runs in `villagePrebuild.worker.ts`, or falls back
 *  synchronously on the page when no worker prebuilt them). */
export function buildVillageMaterialMaps(): VillageMaterialMaps {
  return {
    panes: windowPanes(),
    lining: quiltedLining(),
    paperMap: noticePaper(),
    pagesLeftMap: bookPage(78, false),
    pagesRightMap: bookPage(79, true),
    pagesEdgeMap: pageEdges(),
    goldMaps: coinsPile(),
    coinMaps: coinFaces(),
    giltMaps: chased(),
    lockMaps: lockPlate(),
    lanternMap: lanternPane(),
  };
}

/** A page of the chronicle (read from the desk's low edge, its lines running along the canvas's y): a hand's lines of
 *  ink on old paper, a red capital to begin them, and on `drawn` pages a sketch among them. */
export function bookPage(seed: number, drawn: boolean): CanvasTexture {
  const c = canvasOf(256, 256), g = ctx2d(c), rng = mulberry(seed);
  g.fillStyle = '#d8c8a0';
  g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 400; k++) {
    g.fillStyle = `rgba(90,60,30,${0.02 + rng() * 0.05})`;
    g.fillRect(rng() * 256, rng() * 256, 2 + rng() * 6, 1 + rng() * 3);
  }
  // (the page's own way up: x along a line, y down the page)
  g.translate(256, 0);
  g.rotate(Math.PI / 2);
  g.strokeStyle = 'rgba(38,24,14,.85)';
  g.lineWidth = 1.5;
  g.lineCap = 'round';
  const left = 24, right = 232;
  const scrawl = (x0: number, x1: number, y: number): void => {
    let x = x0;
    g.beginPath();
    while (x < x1) {
      const end = Math.min(x1, x + 14 + rng() * 26);
      g.moveTo(x, y);
      const tall = 1.2 + rng() * 2.2, wave = 1.2 + rng() * 1.4;
      for (let at = x; at < end; at += 2.4) {
        // (now and then a stroke up or down out of the line, as a hand's l and g are)
        const reach = rng() < 0.1 ? (rng() < 0.5 ? -6 : 5) : 0;
        g.lineTo(at, y + reach + Math.sin(at * wave + rng()) * tall);
      }
      x = end + 4 + rng() * 5;
    }
    g.stroke();
  };
  const sketchFrom = drawn ? 100 : 999, sketchTo = sketchFrom + 78;
  for (let y = 26, row = 0; y < 236; y += 13, row++) {
    if (y > sketchFrom && y < sketchTo) continue;
    scrawl(row < 3 ? left + 36 : left, right - rng() * (row % 5 === 4 ? 90 : 12), y);
  }
  g.fillStyle = '#7e1f18';
  g.fillRect(left, 16, 28, 36);
  g.strokeStyle = '#d8c8a0';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(left + 7, 46);
  g.lineTo(left + 14, 22);
  g.lineTo(left + 21, 46);
  g.moveTo(left + 9, 37);
  g.lineTo(left + 19, 37);
  g.stroke();
  if (drawn) {
    // (a sketch: a ring of runes round a star, a line off it)
    g.strokeStyle = 'rgba(38,24,14,.85)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(128, 139, 30, 0, Math.PI * 2);
    g.moveTo(158, 139);
    g.arc(128, 139, 22, 0, Math.PI * 2);
    for (let k = 0; k <= 5; k++) {
      const a = -Math.PI / 2 + (k * 4 * Math.PI) / 5;
      if (k) g.lineTo(128 + Math.cos(a) * 22, 139 + Math.sin(a) * 22);
      else g.moveTo(128 + Math.cos(a) * 22, 139 + Math.sin(a) * 22);
    }
    g.stroke();
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** A page block's edge: the leaves' lines, side by side. */
export function pageEdges(): CanvasTexture {
  const c = canvasOf(8, 32), g = ctx2d(c), rng = mulberry(80);
  for (let y = 0; y < 32; y++) {
    const shade = 104 + rng() * 60;
    g.fillStyle = `rgb(${shade},${shade * 0.88},${shade * 0.68})`;
    g.fillRect(0, y, 8, 1);
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return map;
}

/** The notices pinned to the board: a sheet of rough paper, its lines of ink as a hand writes them, a seal or two. */
export function noticePaper(): CanvasTexture {
  const c = canvasOf(256, 256), g = ctx2d(c), rng = mulberry(77);
  g.fillStyle = '#d8c8a0';
  g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 900; k++) {
    g.fillStyle = `rgba(90,60,30,${0.03 + rng() * 0.05})`;
    g.fillRect(rng() * 256, rng() * 256, 2 + rng() * 6, 1 + rng() * 3);
  }
  g.strokeStyle = 'rgba(40,24,12,.75)';
  g.lineWidth = 2;
  for (let y = 28; y < 230; y += 18 + rng() * 6) {
    g.beginPath();
    let x = 18 + rng() * 10;
    g.moveTo(x, y);
    const end = 200 + rng() * 36;
    while (x < end) { x += 4 + rng() * 9; g.lineTo(x, y + (rng() - 0.5) * 3); }
    g.stroke();
  }
  g.fillStyle = '#8a1e14';
  g.beginPath(); g.arc(196, 214, 14, 0, TAU); g.fill();
  return textureFromCanvas(c);
}

/** A street lamp's pane as lit from within (one of six round the lantern, `repeat` 6 across): warm and brightest
 *  low in its middle, where the flame burns, amber to its edges, its frame's dark edge round it. */
export function lanternPane(): CanvasTexture {
  const W = 32, H = 64;
  const c = canvasOf(W, H), g = ctx2d(c);
  const glow = g.createRadialGradient(W / 2, H * 0.62, 2, W / 2, H * 0.55, H * 0.6);
  glow.addColorStop(0, '#ffe7b0');
  glow.addColorStop(0.35, '#f0a850');
  glow.addColorStop(1, '#6a3412');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#1a120c';
  g.lineWidth = 3;
  g.strokeRect(0, 0, W, H);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.repeat.set(6, 1);
  return t;
}

export function windowPanes(): {
  glass: CanvasTexture; lit: CanvasTexture; leads: CanvasTexture;
} {
  const W = 128, H = 112, bar = 8, lead = 1.5;
  const draw = (lit: boolean): CanvasTexture => {
    const c = canvasOf(W, H), g = ctx2d(c), rng = mulberry(lit ? 31 : 37);
    if (lit) {
      const glow = g.createRadialGradient(W / 2, H * 0.8, 4, W / 2, H * 0.7, W * 0.75);
      glow.addColorStop(0, '#fff2d0');
      glow.addColorStop(0.45, '#e09040');
      glow.addColorStop(1, '#5a2a10');
      g.fillStyle = glow;
    } else {
      const sheen = g.createLinearGradient(0, 0, W, H);
      sheen.addColorStop(0, '#5a6066');
      sheen.addColorStop(0.5, '#262a2e');
      sheen.addColorStop(1, '#3a3e42');
      g.fillStyle = sheen;
    }
    g.fillRect(0, 0, W, H);
    // (each pane a shade of its own: old glass is never even)
    for (let px = 0; px < 2; px++) for (let py = 0; py < 2; py++) {
      g.fillStyle = `rgba(0,0,0,${rng() * 0.25})`;
      g.fillRect(px * W / 2, py * H / 2, W / 2, H / 2);
    }
    // the leads: small panes in a grid, and the frame's cross and edge over them
    g.fillStyle = lit ? '#1a0e06' : '#141210';
    for (let x = W / 6; x < W; x += W / 6) g.fillRect(x - lead / 2, 0, lead, H);
    for (let y = H / 5; y < H; y += H / 5) g.fillRect(0, y - lead / 2, W, lead);
    g.fillStyle = '#2a1c12';
    g.fillRect(W / 2 - bar / 2, 0, bar, H);
    g.fillRect(0, H / 2 - bar / 2, W, bar);
    g.lineWidth = bar;
    g.strokeStyle = '#2a1c12';
    g.strokeRect(bar / 2, bar / 2, W - bar, H - bar);
    return textureFromCanvas(c);
  };
  return { glass: draw(false), lit: draw(true), leads: leadsAlpha(W, H, bar, lead) };
}

/** The hall's glass, `W` by `H`, its panes' leads (`lead` wide) and frame (`bar`) dark and whole, the glass between
 *  them tinted and `GLASS.through` of it shown (in its alpha: an alpha map beside no colour map is read as one, a
 *  look the engine never took, and the panes stood whole and pale). */
function leadsAlpha(W: number, H: number, bar: number, lead: number): CanvasTexture {
  const c = canvasOf(W, H), g = ctx2d(c);
  g.fillStyle = `rgba(${GLASS.tint.join(',')},${GLASS.through})`;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#1a1612';
  for (let x = W / 6; x < W; x += W / 6) g.fillRect(x - lead / 2, 0, lead, H);
  for (let y = H / 5; y < H; y += H / 5) g.fillRect(0, y - lead / 2, W, lead);
  g.fillRect(W / 2 - bar / 2, 0, bar, H);
  g.fillRect(0, H / 2 - bar / 2, W, bar);
  g.lineWidth = bar;
  g.strokeStyle = '#1a1612';
  g.strokeRect(bar / 2, bar / 2, W - bar, H - bar);
  return textureFromCanvas(c);
}
