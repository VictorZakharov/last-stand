// The loading screen's exit: a gust from the right blows the logo's letters away to the left as
// dust and snow, then the swirl gathers again into the lobby's logo (top left) and becomes it.
// The painted shield or the steel letters (SVG) are snapshotted into points. A point is only drawn
// once the wind has picked it up: the real letters stay on screen and are wiped away just behind the
// wind front, so no copy of them at rest is ever seen (a coarser snapshot would show as a swap).
// The glows stay live and fade. Motion is closed-form in the vertex shader (hundreds of thousands
// of points, no CPU work a point) and driven by smooth noise of each point's starting position,
// so neighbours move together in streaks and eddies, like real wind.
//
// The points land into the lobby logo's own picture: a snapshot of it on the screen's pixels, which takes each point's
// pixel over as it lands, and which the logo is then shown as, on the same pixels, till it moves or changes size.
// (Landed points that faded over the logo the browser paints showed it jump as it took over, a pixel down and aside
// at some sizes: the browser paints its SVG a little otherwise than its snapshot, and points landing on one pixel
// added up to a darker rim and shadow.)
//
// Every point is kept as its place in the letters, never as a place on the screen, and the letters, the lobby's
// logo and the canvas are measured again on every frame of the exit: it follows the window however often it
// changes (full screen and back, a phone turned, the zoom). (Placed once, as the lobby was laid out, a window resized
// on the loading screen had the letters blow from where they had been and gather where the lobby's logo had been.)
//
// It is heavy (up to 1.5M points while the lobby renders behind), so it scales to the device:
// phones and low-end machines snapshot the letters at a lower resolution to stay within a much
// smaller point budget, and a watchdog cuts the exit short (and remembers not to run it again on
// this device) when it still can't keep up. loading.ts falls back to a plain fade then. It's drawn by the engine
// (Bulwark's wind.rs) with its own device, on a canvas laid over the page: no context of its own, so it blows at
// every quality level, Low and Very low with fewer points.

import { prepareWindOnEngine, windFieldOn } from '../engine';
import { qualityLevel } from '../core/quality';
import { fontRule } from './kit/inlineFonts';

const SWEEP = 1.1;                 // s for the wind front to cross the letters, right to left
export const REVEAL_AT = 1.2;      // s: the loading backdrop starts fading to the lobby
const GATHER = 1.45;               // s: points start flying to the lobby logo...
const GATHER_SPREAD = 0.65;        // ...staggered left to right across it...
const GATHER_TIME = 0.85;          // ...each taking this long
const LAND_SPREAD = 0.2;           // ...the points of a column landing this far apart, evenly
// the handoff to the lobby logo: every point of a column (x 0..1 across the letters) has landed by
// LANDED + GATHER_SPREAD * x, each into the logo's picture, which shows a pixel as its points land
const LANDED = GATHER + LAND_SPREAD + GATHER_TIME;
/** s: every point has landed, and the lobby logo shows as their picture from the next frame */
const GATHERED = LANDED + GATHER_SPREAD + 0.05;
const GLOW_IN = GATHER_SPREAD + 0.3;   // s: the lobby logo's glow fades in as the points land
// the wind front (as in the shader): a point at x (0..1 across the letters, right = 0 s) starts
// moving at (1 - x + tear) / OVER * SWEEP, the tear being up to TEAR
const TEAR = 0.07, OVER = 1.07;
/** When the points landing in column `x` of the lobby logo (0..1 across its letters) are all at rest there, and when
 *  the logo takes the column over from them, s into the exit (tools/lab `wind` reads them then) */
export function restOf(x: number): { from: number; to: number } {
  return { from: LANDED + GATHER_SPREAD * Math.min(Math.max(x, 0), 1), to: GATHERED };
}
/** the letters are wiped this far (fraction of their width) behind the front, where every point there has lifted */
const WIPE_LAG = TEAR + 0.02;
const MAX_POINTS = 1_500_000;      // point budget of a capable desktop
const LOW_POINTS = 120_000;        // ...and of a phone, tablet or low-end machine, or at Low
const LEAST_POINTS = 60_000;       // ...and at Very low
/** the watchdog: below this frame rate over the first frames of the wind (their median: a stall among them, the
 *  GPU busy elsewhere a moment, is no slow device), the exit is cut short */
const SLOW_FRAME_MS = 50, SLOW_SAMPLES = 10;
/** the launches in a row whose exit the watchdog cut short; at SLOW_LAUNCHES, the device gets the plain fade */
const SLOW_KEY = 'last-stand.logo-wind-slow';
const SLOW_LAUNCHES = 2;
/** the switch it replaced: one launch cut short turned the blow off for good (a stall did it on a fast machine) */
const OLD_OFF_KEY = 'last-stand.logo-wind-off';
/** s: the loading backdrop's fade (#loading.done in index.html) */
const BACKDROP_FADE = 0.9;

/** Whether this device showed it can't run the exit smoothly (cut short on the last SLOW_LAUNCHES launches). */
export function logoWindOff(): boolean {
  try {
    localStorage.removeItem(OLD_OFF_KEY);
    return Number(localStorage.getItem(SLOW_KEY)) >= SLOW_LAUNCHES;
  } catch { return false; }
}
/** The watchdog's judgement of this launch: a slow one counted, one that kept up clearing the count. */
function judged(slow: boolean): void {
  try {
    if (slow) localStorage.setItem(SLOW_KEY, String((Number(localStorage.getItem(SLOW_KEY)) || 0) + 1));
    else localStorage.removeItem(SLOW_KEY);
  } catch { /* ignore */ }
}

/** How many points the device can move smoothly: touch devices, small or low-memory machines and the low levels get
 *  far fewer. */
function pointBudget(): number {
  const level = qualityLevel();
  if (level === 'verylow') return LEAST_POINTS;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const small = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 || mem <= 4;
  return small || level === 'low' ? LOW_POINTS : MAX_POINTS;
}
const PAD_X = 0.12, PAD_Y = 0.22;  // the letters' rim and drop shadow reach this far outside their box

export interface LogoBlow {
  /** Run the exit; `reveal` fires at REVEAL_AT, `done` once the lobby logo has taken over. */
  start(reveal: () => void, done: () => void): void;
  /** Not running after all: put the lobby logo back. */
  cancel(): void;
}

const letters = (logo: Element): SVGSVGElement | null => logo.querySelector('svg:not(.logo-glow)');

/** Snapshot the letters of `logo` into a particle field that will gather into `target` (both .logo-art), drawn
 *  with `own` (a context made ahead for it: `windAhead`), else the loading screen's made ahead or a new one. */
export async function prepareBlow(logo: HTMLElement, target: HTMLElement | null,
  own: WindContext | null = null): Promise<LogoBlow | null> {
  const shield = logo.querySelector<HTMLCanvasElement>('.ld-shield');
  if (shield && !logo.closest('.painted')) return null;
  const metal = shield ? logo : letters(logo), glow = logo.querySelector<SVGSVGElement>('svg.logo-glow');
  if (!metal) return null;
  const box = metal.getBoundingClientRect();
  const tMetal = target && letters(target);
  const dst = tMetal?.getBoundingClientRect();
  if (box.width < 10) return null;
  const budget = pointBudget();
  // the canvas: device pixels, up to 3x, whatever the budget (a small one coarsens the snapshot's grid alone). At 2x
  // on a 3x phone the points landed resampled and the logo's picture, of another ratio, couldn't take their place
  // (`lab wind --boot verylow --screen 844x390@3`: 80% of the logo's pixels apart); drawn by the engine, a point is a
  // few of the canvas's pixels and the logo's box a fifth of a phone's screen
  const most = 3;
  const dpr = canvasScale(most);
  // the snapshot grid: device pixels when the budget allows (every point lands exactly on the pixel it
  // copies), else coarser, sized from the letters' area (about 45% of their padded box is lit)
  const area = box.width * (1 + 2 * PAD_X) * box.height * (1 + 2 * PAD_Y) * 0.45;
  const grid = shield ? Math.min(dpr, shield.width / box.width, Math.sqrt(budget / (box.width * box.height * .25)))
    : Math.max(1, Math.min(dpr, Math.sqrt(budget / area)));
  const padX = shield ? 0 : PAD_X, padY = shield ? 0 : PAD_Y;
  const x0 = Math.floor((box.left - box.width * padX) * grid), y0 = Math.floor((box.top - box.height * padY) * grid);
  const pw = Math.ceil((box.right + box.width * padX) * grid) - x0, ph = Math.ceil((box.bottom + box.height * padY) * grid) - y0;
  let px: Pixels | null;
  let lit = 0;
  if (metal instanceof SVGSVGElement) {
    const vb = metal.viewBox.baseVal, k = box.width / vb.width;
    const view = [vb.x + (x0 / grid - box.left) / k, vb.y + (y0 / grid - box.top) / k, pw / grid / k, ph / grid / k];
    px = await snapshot(metal, view, pw, ph);
    if (!px) return null;
    for (let i = 3; i < px.length; i += 4) if (px[i] > 0) lit++;
  } else {
    // The gust is prepared before the last step. Scatter the fully lit staff and stone.
    const cv = document.createElement('canvas');
    cv.width = pw; cv.height = ph;
    const ctx = cv.getContext('2d', { willReadFrequently: true })!;
    ctx.translate(box.left * grid - x0, box.top * grid - y0);
    ctx.scale(box.width * grid / shield!.width, box.height * grid / shield!.height);
    ctx.drawImage(shield!, 0, 0);
    ctx.drawImage(logo.querySelector<HTMLCanvasElement>('.ld-window canvas')!, 295, 445);
    ctx.drawImage(logo.querySelector<HTMLCanvasElement>('.ld-crystal')!, 1383, 445);
    px = ctx.getImageData(0, 0, pw, ph).data;
    // Only lit metal, cloth and tracery become dust, never the dark sky between them.
    for (let i = 0; i < px.length; i += 4) {
      if (px[i] < 42) px[i + 3] = 0;
      else if (px[i + 3] > 0) lit++;
    }
  }
  const { pos, col, rnd, count: c, step } = pointsOf(px, pw, ph, grid, x0, y0, box, budget, lit);
  // (the lobby logo's letters, where the points gather: none where it isn't laid out)
  const into = tMetal && dst && dst.width > 10 ? tMetal : null;
  // the lobby logo is drawn at its own size (its rim, shadow and shine don't simply scale), so the
  // points land into its own picture: a snapshot of it on the canvas's pixel grid (none to land in, they blow away)
  const home = into && dst ? await homeOf(into, dst, dpr) : null;
  const gather = home !== null;
  // a point covers its cell of the grid (CSS px, at the letters' size then)
  const field = createField(pos, col, rnd, c, { box, dst: gather ? dst! : null, cell: step / grid, most, home, own });
  if (import.meta.env.DEV) console.info(`logo wind: ${c} points (budget ${budget}), grid ${grid.toFixed(2)}x, canvas ${dpr}x`);
  if (!field) return null;
  // the lobby logo is made of the particles until they have settled. It stays on its own layer at
  // a (not quite zero) opacity so the browser keeps it painted: repainting its SVG filters when it
  // reappears would stall that frame
  const hide = (on: boolean): void => {
    target!.style.willChange = on ? 'opacity' : '';
    target!.style.opacity = on ? '0.001' : '';
  };
  if (gather) hide(true);
  // the letters and the lobby logo where they are now, and the logo's picture taken again where it has moved or
  // changed size or the screen its pixel ratio (till it comes, the picture before is read where the logo is now).
  // Re-measure only when the viewport, pixel ratio, resize observer or scroll says layout may have moved: calling
  // getBoundingClientRect() unconditionally on every frame of the exit forced ~150 ms of layout reflows.
  let homeAt = home && { left: dst!.left, top: dst!.top, width: dst!.width, px: dpr };
  let latest = home;
  let dirty = true, lastW = -1, lastH = -1, lastDpr = -1;
  const markDirty = (): void => { dirty = true; };
  const watch = new ResizeObserver(markDirty);
  watch.observe(metal);
  if (into) watch.observe(into);
  addEventListener('resize', markDirty);
  addEventListener('scroll', markDirty, true);
  const stopWatch = (): void => {
    watch.disconnect();
    removeEventListener('resize', markDirty);
    removeEventListener('scroll', markDirty, true);
  };
  const cancel = (): void => { stopWatch(); if (gather) hide(false); field.dispose(); };
  /** the sand shown, or for the crest's own blow while its letters are: its canvas lies over the whole page, and a card
   *  opened over the village hid the letters and not their sand */
  const showSand = (): void => {
    const seen = !own || logo.checkVisibility({ visibilityProperty: true }) ? 'visible' : 'hidden';
    if (field.canvas.style.visibility !== seen) field.canvas.style.visibility = seen;
  };
  const place = (): void => {
    const w = innerWidth, ht = innerHeight, scale = canvasScale(most);
    if (!dirty && w === lastW && ht === lastH && scale === lastDpr) return;
    dirty = false;
    lastW = w; lastH = ht; lastDpr = scale;
    const box = metal.getBoundingClientRect(), now = gather ? into!.getBoundingClientRect() : null;
    // (a window moved to another monitor can be 0 px for a moment: the last real place is kept)
    if (w < 1 || ht < 1 || box.width < 1 || (now && now.width < 1)) { dirty = true; return; }
    field.fit({ box, dst: now });
    if (!homeAt || !now || sameSpot(homeAt, now, scale)) return;
    const asked = homeAt = { left: now.left, top: now.top, width: now.width, px: scale };
    void homeOf(into!, now, scale).then((taken) => {
      if (!taken || asked !== homeAt) return;
      latest = taken;
      field.home(taken);
    });
  };
  return {
    cancel,
    start(reveal, done) {
      let revealed = false, handed = false, swapped = false, glowing = false;
      const tGlow = gather ? target!.querySelector<SVGSVGElement>('svg.logo-glow') : null;
      dirty = true;
      field.follow(place);
      showSand();
      if (own) field.canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 550, fill: 'forwards' });
      field.run((t) => {
        if (own) showSand();
        if (!swapped) {
          swapped = true;
          // the letters are cut away right to left, following the front (a straight line trailing
          // its torn edge): what has gone is dust by then. The clip runs from beyond the letters'
          // right edge (their rim and shadow) to beyond the left one
          const at = (s: number): string => `inset(-50% ${((s * OVER / SWEEP - WIPE_LAG) * 100).toFixed(2)}% -50% -50%)`;
          const end = (1 + PAD_X + WIPE_LAG) * SWEEP / OVER;
          metal.animate([{ clipPath: at(0) }, { clipPath: at(end) }], { duration: end * 1000, easing: 'linear', fill: 'forwards' });
          // the glow has nothing left to light: it fades as the front crosses
          glow?.animate([{ opacity: getComputedStyle(glow).opacity }, { opacity: 0 }], { duration: SWEEP * 1000, easing: 'ease-in', fill: 'forwards' });
        }
        if (!revealed && t >= REVEAL_AT) { revealed = true; reveal(); }
        if (gather && !glowing && t >= LANDED - 0.1) {
          glowing = true;
          // the logo shows from here, its letters hidden (the swarm is them, then their picture)
          into!.style.visibility = 'hidden';
          target!.style.opacity = '';
          tGlow?.animate([{ opacity: 0 }, { opacity: getComputedStyle(tGlow).opacity }], { duration: GLOW_IN * 1000, easing: 'ease-in', fill: 'backwards' });
        }
      }, () => {
        stopWatch();
        // every point landed: the logo shows as their picture, on the same pixels, in the frame the field goes
        // (as itself where the picture isn't of it where it is now: a window changed, its picture still to come)
        if (gather && !handed) {
          handed = true;
          if (!showPicture(into!, latest!)) into!.style.visibility = '';
          target!.style.willChange = '';
        }
        field.dispose();
        done();
      }, () => {
        stopWatch();
        // too slow for this device: the lobby (and its logo) take over now (and after SLOW_LAUNCHES launches like
        // this, later ones use the plain fade)
        if (!revealed) { revealed = true; reveal(); }
        if (gather && !handed) {
          handed = true;
          into!.style.visibility = '';
          target!.style.transition = 'opacity .3s linear'; target!.style.opacity = ''; target!.style.willChange = '';
        }
      });
    },
  };
}

/** Turn the rendered letters into points relative to the full title, including any padded rim. */
function pointsOf(px: Pixels, pw: number, ph: number, grid: number, x0: number, y0: number, box: DOMRect, budget: number, lit: number) {
  // should the estimate have been low, sample every step-th pixel to stay within the budget
  const step = Math.max(1, Math.ceil(Math.sqrt(lit / budget)));
  const n = Math.ceil(lit / (step * step)) + 16;
  const pos = new Float32Array(n * 2), col = new Uint8Array(n * 4), rnd = new Uint8Array(n * 4);
  const px32 = new Uint32Array(px.buffer, px.byteOffset, px.byteLength >>> 2);
  const col32 = new Uint32Array(col.buffer);
  const rnd32 = new Uint32Array(rnd.buffer);
  let seed = (Math.random() * 0xffffffff) >>> 0 || 0x9e3779b9;
  const invGridW = 1 / (grid * box.width), invGridH = 1 / (grid * box.height);
  const offX = x0 + step * 0.5 - box.left * grid, offY = y0 + step * 0.5 - box.top * grid;
  let c = 0;
  for (let y = 0; y < ph; y += step) {
    const py = (offY + y) * invGridH;
    const row = y * pw;
    for (let x = 0; x < pw; x += step) {
      const pi = row + x;
      if (px[(pi << 2) + 3] === 0 || c >= n) continue;
      // its pixel's centre, as a place in the letters' box (0..1 across it): wherever the box is as it's drawn
      pos[c * 2] = (offX + x) * invGridW;
      pos[c * 2 + 1] = py;
      col32[c] = px32[pi];
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      rnd32[c] = seed;
      c++;
    }
  }
  return { pos, col, rnd, count: c, step };
}

// No gathering for a title that blows away completely. Allow the last flakes to leave the screen.
const BLOW_END = SWEEP + 3.2;

/** The tour uses the kit's exact picture, including the small gold lettering. Its own clock advances
 *  both the wind and the clip on the intact title, even when a frame takes longer or the window turns. */
export function titleWind(image: HTMLImageElement | HTMLCanvasElement | OffscreenCanvas, box: DOMRect) {
  if (!box.width || !box.height) return null;
  const budget = pointBudget();
  const grid = Math.min(canvasScale(3), Math.sqrt(budget / (box.width * box.height * 0.45)));
  const w = Math.ceil(box.width * grid), h = Math.ceil(box.height * grid);
  const context = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, w, h);
  const px = context.getImageData(0, 0, w, h).data;
  let lit = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 0) lit++;
  const { pos, col, rnd, count, step } = pointsOf(px, w, h, grid, 0, 0, new DOMRect(0, 0, w / grid, h / grid), budget, lit);
  if (!count) return null;
  const field = createField(pos, col, rnd, count, { box, dst: null, cell: step / grid, most: 3, home: null, own: makeContext() });
  if (!field) return null;
  field.canvas.classList.add('tour-wind');
  return {
    /** The fraction of the intact title still to show on the left. */
    frame(progress: number, place: DOMRect): number {
      field.canvas.style.visibility = progress > 0 && progress < 1 ? 'visible' : 'hidden';
      if (progress <= 0) return 1;
      if (progress >= 1) return 0;
      field.fit({ box: place, dst: null });
      const t = progress * BLOW_END;
      field.draw(t);
      return Math.min(1, Math.max(0, 1 + WIPE_LAG - t * OVER / SWEEP));
    },
    dispose: field.dispose,
  };
}

/** The canvas's pixels a CSS px: the screen's, but no more than `most`. */
const canvasScale = (most: number): number => Math.min(window.devicePixelRatio || 1, most);

/** A snapshot of the lobby logo's letters `tMetal` where they are (`dst`, CSS px), `dpr` texels a CSS px. */
async function homeOf(tMetal: SVGSVGElement, dst: DOMRect, dpr: number): Promise<HomeTex | null> {
  const vb = tMetal.viewBox.baseVal;
  const hx = Math.floor((dst.left - dst.width * PAD_X) * dpr), hy = Math.floor((dst.top - dst.height * PAD_Y) * dpr);
  const hw = Math.ceil((dst.right + dst.width * PAD_X) * dpr) - hx, hh = Math.ceil((dst.bottom + dst.height * PAD_Y) * dpr) - hy;
  const tk = dst.width / vb.width;
  const drawn = await snapshot(tMetal, [vb.x + (hx / dpr - dst.left) / tk, vb.y + (hy / dpr - dst.top) / tk, hw / dpr / tk, hh / dpr / tk], hw, hh);
  const data = drawn && withArtsShadow(drawn, hw, hh, tMetal.parentElement, dpr);
  return data && {
    data, w: hw, h: hh, x: hx / dpr - dst.left, y: hy / dpr - dst.top,
    px: dpr, left: dst.left, top: dst.top, width: dst.width,
  };
}

/**
 * The lobby logo's snapshot `data` (`w` by `h`) with its art's CSS drop shadow drawn into it, as the page draws it
 * round the letters (the village's `.logo-art`), at `dpr` texels a CSS px and the art's zoom; as it is where the art
 * has none. The picture shown in the letters' place is in the art, so the art's own filter is set aside while it
 * shows (`showPicture`): the points landed without it, and the shadow came in round the letters as they handed over
 * (`lab wind`: 8% of the village's logo's pixels apart past 8 levels).
 */
function withArtsShadow(data: Pixels, w: number, h: number, art: HTMLElement | null, dpr: number): Pixels {
  const filter = art ? getComputedStyle(art).filter : 'none';
  const shadow = /^drop-shadow\((.+\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px\)$/.exec(filter);
  if (!art || !shadow) return data;
  const zoom = art.offsetWidth ? art.getBoundingClientRect().width / art.offsetWidth : 1;
  const scale = dpr * zoom;
  const [, colour, dx, dy, blur] = shadow;
  // (both canvases kept in the page's own memory, `willReadFrequently`: with the letters' on the GPU, drawing it into
  // the other read it back from there, the page's thread waiting on the GPU's process for it, 430 ms of a return's
  // boot behind the lobby's compiles; `npm run stalls -- --scenario boot` lists such waits by step)
  const letters = new OffscreenCanvas(w, h);
  letters.getContext('2d', { willReadFrequently: true })!.putImageData(new ImageData(data, w, h), 0, 0);
  const shaded = new OffscreenCanvas(w, h);
  const ctx = shaded.getContext('2d', { willReadFrequently: true })!;
  ctx.filter = `drop-shadow(${colour} ${+dx * scale}px ${+dy * scale}px ${+blur * scale}px)`;
  ctx.drawImage(letters, 0, 0);
  return ctx.getImageData(0, 0, w, h).data;
}

/** Whether the lobby logo's letters are `now` where `at` says they were (CSS px), on a screen of `px` px a CSS px. */
function sameSpot(at: Spot, now: DOMRect, px: number): boolean {
  const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.01;
  return at.px === px && near(at.left, now.left) && near(at.top, now.top) && near(at.width, now.width);
}

/**
 * The lobby logo's letters `tMetal` shown as their picture `h` (the snapshot the points landed into) on the same
 * pixels, a canvas in their place, till the logo moves or changes size or the screen its pixel ratio: then as
 * themselves again. False, and nothing shown, where the picture isn't of the logo where it is now on this screen.
 */
function showPicture(tMetal: SVGSVGElement, h: HomeTex): boolean {
  const now = tMetal.getBoundingClientRect();
  const art = tMetal.parentElement;
  if (!art || !sameSpot(h, now, window.devicePixelRatio)) return false;
  const picture = document.createElement('canvas');
  picture.width = h.w;
  picture.height = h.h;
  picture.getContext('2d')?.putImageData(new ImageData(h.data, h.w, h.h), 0, 0);
  picture.setAttribute('aria-hidden', 'true');
  const size = { width: h.w / h.px, height: h.h / h.px };
  Object.assign(picture.style, {
    position: 'absolute', left: '0', top: '0', width: `${size.width}px`, height: `${size.height}px`,
    imageRendering: 'pixelated', pointerEvents: 'none',
  });
  art.appendChild(picture);
  // (placed in the panel's own CSS px: the lobby's panels are zoomed with the UI's scale, measured here)
  const laid = picture.getBoundingClientRect();
  const zoom = laid.width / size.width;
  Object.assign(picture.style, {
    left: `${(now.left + h.x - laid.left) / zoom}px`, top: `${(now.top + h.y - laid.top) / zoom}px`,
    width: `${size.width / zoom}px`, height: `${size.height / zoom}px`,
  });
  tMetal.style.visibility = 'hidden';
  // (the art's shadow is in the picture: withArtsShadow)
  art.style.filter = 'none';
  const spot = { left: now.left, top: now.top, width: now.width, px: h.px };
  const back = (): void => {
    if (sameSpot(spot, tMetal.getBoundingClientRect(), window.devicePixelRatio)) return;
    picture.remove();
    tMetal.style.visibility = '';
    art.style.filter = '';
    watch.disconnect();
    removeEventListener('resize', back);
    removeEventListener('scroll', back, true);
  };
  const watch = new ResizeObserver(back);
  watch.observe(tMetal);
  addEventListener('resize', back);
  addEventListener('scroll', back, true);
  return true;
}

/** RGBA pixels as a 2D canvas reads them */
type Pixels = Uint8ClampedArray<ArrayBuffer>;

/** Render the letters' SVG (with the font embedded, which an SVG image can't load) to RGBA pixels. */
async function snapshot(metal: SVGSVGElement, view: number[], w: number, h: number): Promise<Pixels | null> {
  const defs = document.querySelector('.svg-defs defs');
  if (!defs) return null;
  // (fetched once, shared with the kit's pictures of the logo: kit/inlineFonts.ts)
  const font = await fontRule('Cinzel', 900);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view.join(' ')}" preserveAspectRatio="none">`
    + `<style>${font}</style>${new XMLSerializer().serializeToString(defs)}${metal.innerHTML}</svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}


/** the numbers a field's frame hands the engine (Bulwark's wind.wgsl `Wind`): the window, a point's side and the
 *  canvas's pixels a CSS px; the letters' box; the lobby logo's place; its picture's texel at a place; the time and
 *  the timings above, which the engine's shader reads from here */
const WIND_FLOATS = 24;
const AT = { view: 0, letters: 4, dst: 8, homeAt: 12, time: 16, timings: 17 } as const;
const TIMINGS = [SWEEP, TEAR, OVER, GATHER, GATHER_SPREAD, GATHER_TIME, LAND_SPREAD];

/** A blow's canvas, laid over the page for the engine to draw its field on (Bulwark's wind.rs), with the engine's
 *  own device: no context or programs of its own. The WebGL2 field this replaced made a context and linked two
 *  programs for each blow, and every read of them waited behind the game's compiles on the GPU's process (3.7 to
 *  7.4 s on a laptop's Radeon and an Adreno 810, traces EP2G-9M10, 4NA2-KWVF; 13 s to let one go, DMDE-1E1R), so
 *  the loading screen's exit and the crest's blow faded at Low and Very low. */
interface Context { canvas: HTMLCanvasElement }
/** the loading screen's exit's canvas, made at the boot's start (`prepareWind`) */
let ahead: Context | null = null;
/** the lobby crest's first blow's, made with it (`prepareCrestWind`) */
let crestAhead: Context | null = null;
/** A blow's canvas, made ahead of it (`windAhead`). */
export type WindContext = Context;

/** A canvas for a field, out of sight till its exit runs. */
function makeContext(): Context {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  return { canvas };
}

/** The engine's wind pipelines asked for at the boot's start, as it starts (each a pipeline compiled on the GPU's
 *  process, which never holds the page), and the exit's canvas made. */
export function prepareWind(): void {
  prepareWindOnEngine();
  ahead ??= makeContext();
}

/** The lobby crest's first blow's canvas made at the boot's start too (ui/crestBlow.ts). */
export function prepareCrestWind(): void {
  prepareWindOnEngine();
  crestAhead ??= makeContext();
}

/** A canvas of the field's own made ahead of a blow other than the loading screen's (the lobby's crest:
 *  ui/crestBlow.ts). The first is the one the boot made (`prepareCrestWind`). */
export function windAhead(): WindContext | null {
  const made = crestAhead ?? makeContext();
  crestAhead = null;
  return made;
}

/** Whether the loading screen's exit has a canvas made ahead (`prepareWind`), not yet taken or let go. */
export const exitWindAhead = (): boolean => ahead !== null;

/** Whether the crest's canvas made at the boot is still waiting for its first blow. */
export const crestWindAhead = (): boolean => crestAhead !== null;

/** The crest's canvas made at the boot let go, where its blow is a fade. */
export function dropCrestWind(): void {
  crestAhead = null;
}

/** Whether a blow on `made` waits on nothing: it never does, its pipelines being the engine's (a WebGL2 context's
 *  programs linked on the GPU's process, and a blow waited for them). */
export const windLinked = (made: WindContext): boolean => made.canvas !== null;

/** The canvas made ahead let go, where the exit is a plain fade. */
export function dropWind(): void {
  ahead = null;
}

/** A harness's view of the fields (`lab wind`): how many of the lobby logo's pictures were handed to a field, and
 *  what's called with a field's canvas as each frame is drawn on it, in that task (a WebGPU canvas is read in the
 *  task that drew it: after it, the browser has taken the frame). */
export const WIND_WATCH = { homes: 0, drawn: null as ((canvas: HTMLCanvasElement) => void) | null };

/** Where the lobby logo's letters are (their corner and width, CSS px), on a screen of `px` pixels a CSS px. */
interface Spot { left: number; top: number; width: number; px: number }
/** A snapshot of the lobby logo: RGBA, `w` by `h`, taken with its letters at `left`, `top` and `width` CSS px wide,
 *  `px` texels a CSS px; its top left `x`, `y` CSS px from the letters' corner. */
interface HomeTex extends Spot { data: Pixels; w: number; h: number; x: number; y: number }
/** Where the letters (`box`) and the lobby logo's (`dst`: none where the points don't gather) are, CSS px. */
interface Place { box: DOMRect; dst: DOMRect | null }
/** The field as it's made: where things are then, the CSS px a point covers with the letters that size, the most
 *  canvas pixels a CSS px, and the lobby logo's snapshot. */
interface FieldOpts extends Place { cell: number; most: number; home: HomeTex | null; own: Context | null }

function createField(pos: Float32Array, col: Uint8Array, rnd: Uint8Array, count: number, o: FieldOpts) {
  const made = o.own ?? ahead ?? makeContext();
  if (!o.own) ahead = null;
  const { canvas } = made;
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', zIndex: '101', pointerEvents: 'none', visibility: 'hidden',
  });
  const field = windFieldOn(canvas, pos.subarray(0, count * 2), col.subarray(0, count * 4),
    rnd.subarray(0, count * 4));
  if (!field) return null;
  let h = o.home;
  const upload = (): void => {
    if (!h) return;
    field.home(new Uint8Array(h.data.buffer, h.data.byteOffset, h.data.length), h.w, h.h);
    WIND_WATCH.homes++;
  };
  upload();
  const numbers = new Float32Array(WIND_FLOATS);
  numbers.set(TIMINGS, AT.timings);
  let placed: Place = o, sized = '';
  /** the canvas fitted to the window, and the numbers to `placed` (the lobby logo's snapshot read where it is now) */
  const fit = (): void => {
    const dpr = canvasScale(o.most);
    // a whole number of device pixels, shown unscaled: any resampling would soften the letters
    const w = Math.floor(innerWidth * dpr), ht = Math.floor(innerHeight * dpr);
    if (sized !== `${w}x${ht}@${dpr}`) {
      sized = `${w}x${ht}@${dpr}`;
      canvas.width = w;
      canvas.height = ht;
      Object.assign(canvas.style, { width: `${w / dpr}px`, height: `${ht / dpr}px` });
    }
    const { box, dst } = placed;
    const k = h && dst ? h.px * h.width / dst.width : 0;
    // (a point covers its cell with the letters as large as they are now, in canvas pixels)
    numbers.set([w / dpr, ht / dpr, o.cell * box.width / o.box.width * dpr, dpr], AT.view);
    numbers.set([box.left, box.top, box.width, box.height], AT.letters);
    numbers.set([dst?.left ?? 0, dst?.top ?? 0, dst ? dst.width / box.width : 1, dst ? 1 : 0], AT.dst);
    numbers.set([h ? h.x * h.px : 0, h ? h.y * h.px : 0, k, h && dst ? 1 : 0], AT.homeAt);
  };
  fit();
  const draw = (t: number): void => {
    numbers[AT.time] = t;
    // the lobby logo's picture under the points, from the first of them landing
    field.draw(numbers, Boolean(o.dst && h && t >= GATHER + GATHER_TIME));
    WIND_WATCH.drawn?.(canvas);
  };
  draw(0);   // its buffers written and the canvas configured now, not on the first frame of the exit
  document.body.appendChild(canvas);
  // gathering: settled and handed over; otherwise the last flakes (released at SWEEP) fade by then
  const END = o.dst ? GATHERED : o.own ? 0.6 : BLOW_END;
  let disposed = false;
  /** where things are, asked as the exit starts and on each of its frames (`follow`) */
  let measure: (() => void) | null = null;
  return {
    canvas, draw,
    /** Placed where `place` says: the letters and the lobby logo where they are now. */
    fit(place: Place): void { placed = place; fit(); },
    /** The lobby logo's colours taken again (`homeOf`), read from now on. */
    home(taken: HomeTex): void {
      if (disposed) return;
      h = taken;
      upload();
      fit();
    },
    /** `place` asked now and on every frame of the exit before it's drawn (it calls `fit`). */
    follow(place: () => void): void { measure = place; place(); },
    /** `tick` gets the exit's time: seconds since the wind started. */
    /** `slow` fires if the watchdog cuts the exit short; `done` still follows once the backdrop has faded. */
    run(tick: (t: number) => void, done: () => void, slow: () => void): void {
      const t0 = performance.now();
      let last = t0, judging = true;
      const samples: number[] = [];
      const frame = (now: number): void => {
        if (disposed) return;
        const t = (now - t0) / 1000;
        // the watchdog: the first frames of the wind show whether the device keeps up
        if (judging && t > 0) samples.push(now - last);
        if (judging && samples.length === SLOW_SAMPLES) {
          judging = false;
          const sorted = samples.sort((a, b) => a - b);
          const isSlow = (sorted[SLOW_SAMPLES / 2 - 1] + sorted[SLOW_SAMPLES / 2]) / 2 > SLOW_FRAME_MS;
          judged(isSlow);
          if (isSlow) {
            slow();
            canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
            setTimeout(done, BACKDROP_FADE * 1000);
            return;
          }
        }
        last = now;
        measure?.();
        draw(t);
        tick(t);
        if (t < END) requestAnimationFrame(frame); else done();
      };
      draw(0);
      requestAnimationFrame(frame);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      // hidden first, taken away a little later: a full-window canvas removed in the frame it last drew can flash
      // the page in some browsers. Its points' buffers go with the field.
      canvas.style.display = 'none';
      setTimeout(() => {
        canvas.remove();
        field.free();
      }, 500);
    },
  };
}
