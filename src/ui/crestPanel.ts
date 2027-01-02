// The village's crest drawn by the engine (ui/kit; #973): WARDENHOLLOW at the top's middle of the lobby, from
// `_lobby.scss`'s `.menu-crest .logo-art`. Its elements stay on the page, laid out as before and painting nothing
// (`.kit-ghost` on each of the art's parts), because the loading screen's letters gather into them (`logoWind.ts`
// snapshots the letters' markup and lays its picture of them in the art) and the crest blows away from them
// (`crestBlow.ts`). Each frame the panel draws what the art holds as the page would: the picture the letters gathered
// into, or the glow and the steel letters under the art's drop shadow, at the art's opacity and the glow's (both
// eased by the page: a transition, an animation). While the crest blows, the picture it had fades as the art does and
// is cut from its right as the page's clip-path sweeps the letters (the page drew them itself for those moments, a
// little sharper: they changed as they began to go).
import { Panel, LAYERS, layer, onFrame } from './kit/panel';
import { shownOnPage } from './kit/shownOnPage';
import { svgArt } from './kit/svgArt';
import { crestNow } from './crestBlow';
import { G } from '../state';
import { SHORT_OR_UPRIGHT } from './controlsSheet';
import { scalesFor, uiScales } from './scale';

/** how far the art's shadow reaches past what it's cast by (`drop-shadow(0 2px 6px ...)`: three deviations and the
 *  offset), css px of the art */
const REACH = 20;
/** how far past its viewBox each svg is drawn, units of its viewBox: the page's are `overflow: visible`, and the
 *  glow's blur reaches 42 past its words (3 deviations of 14), the steel's own shadow 21 (its offset, 3 of its blur).
 *  Drawn within the viewBox, the glow was cut at the box: 40% of main's red round the letters. */
const MARGIN = 50;
/** a hair under a pixel, taken off a picture's size: the atlas rounds it up to whole pixels, and a size a float's error
 *  over them took one more, the gathered letters squeezed by a pixel across their panel (at 125%, soft on the right) */
const HAIR = 0.01;
const GHOST = 'kit-ghost';
/** the art's copies with the margin, drawn from by the kit alone */
const REACHING = 'crest-reach';

/** A box on the screen's pixels (css px), as the page lays a picture on them. */
const snapped = (css: number): number => Math.round(css * devicePixelRatio) / devicePixelRatio;
function onPixels(box: DOMRect): DOMRect {
  const left = snapped(box.left);
  const top = snapped(box.top);
  return new DOMRect(left, top, snapped(box.right) - left, snapped(box.bottom) - top);
}

/** A key for each canvas the art is given (the gathered letters' picture, one a gathering). */
const canvasKeys = new WeakMap<HTMLCanvasElement, number>();
let canvasCount = 0;
const keyOf = (canvas: HTMLCanvasElement): number => {
  let key = canvasKeys.get(canvas);
  if (key === undefined) canvasKeys.set(canvas, (key = ++canvasCount));
  return key;
};

/** What the panel shows this frame: a picture's key, its box (css px) and its painting; or none. */
interface Shown { key: string; box: DOMRect; paint: (c: CanvasRenderingContext2D) => void }

/** The art's two svgs, each with its copy drawn past its viewBox. */
interface Letters { metal: SVGSVGElement; glow: SVGSVGElement | null; metalPast: SVGSVGElement;
  glowPast: SVGSVGElement | null }

// Decoding the SVG leaves its grain, lighting and blur for the first draw. Keep the two layers
// separately so the glow can still animate without running those filters again (TM2G-6JPJ).
const layers = new WeakMap<HTMLImageElement, OffscreenCanvas>();

function raster(svg: SVGSVGElement): { key: string; image: HTMLCanvasElement | OffscreenCanvas | null } {
  const { key, image } = svgArt(svg);
  if (!image || !(image instanceof HTMLImageElement)) return { key, image };
  const view = svg.viewBox.baseVal;
  // The first click can go full screen at the same time as it chooses the hero. Prepare enough
  // pixels for both, and only grow the picture on a larger display. The art is 300 CSS px at 1x.
  const zoom = Math.max(uiScales.ui, scalesFor(screen.width, screen.height).ui);
  const wanted = 300 * zoom * devicePixelRatio * view.width / (view.width - 2 * MARGIN);
  const width = Math.ceil(wanted / 128) * 128; // leave room for a resize or browser zoom
  let picture = layers.get(image);
  if (!picture || picture.width < width) {
    picture = new OffscreenCanvas(width, Math.ceil(width * view.height / view.width));
    const c = picture.getContext('2d', { willReadFrequently: true })!;
    c.drawImage(image, 0, 0, picture.width, picture.height);
    // Flush deferred canvas commands here, while the loading screen still covers the scene.
    c.getImageData(0, 0, 1, 1);
    layers.set(image, picture);
  }
  return { key, image: picture };
}

/** `svg` copied beside it with its viewBox grown by `MARGIN` each side, a ghost the kit draws from. */
function reaching(svg: SVGSVGElement): SVGSVGElement {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const box = svg.viewBox.baseVal;
  copy.setAttribute('viewBox', [box.x - MARGIN, box.y - MARGIN, box.width + 2 * MARGIN, box.height + 2 * MARGIN]
    .join(' '));
  copy.classList.add(REACHING, GHOST);
  svg.parentElement!.appendChild(copy);
  return copy;
}

/** The share of the letters' width the wind has taken, from their right, as the page's clip on them has it
 *  (`inset(-50% 12% -50% -50%)`, logoWind.ts: under 0 till it reaches them), or null with no clip. */
function takenOf(metal: Element): number | null {
  const inset = /^inset\(\S+ (-?[\d.]+)%/.exec(getComputedStyle(metal).clipPath);
  return inset ? Number(inset[1]) / 100 : null;
}

/** The picture the loading screen's letters gathered into, on its own pixels (its shadow is in it). */
function gathered(canvas: HTMLCanvasElement): Shown {
  const box = onPixels(canvas.getBoundingClientRect());
  return {
    key: `crest picture ${keyOf(canvas)} ${canvas.width}x${canvas.height}`,
    box,
    paint: (c) => c.drawImage(canvas, 0, 0, box.width / uiScales.ui, box.height / uiScales.ui),
  };
}

/** The art's drop shadow as the art's computed filter has it: its colour, its offset and its blur (css px). */
function shadowOf(art: Element): { colour: string; dx: number; dy: number; blur: number } | null {
  const shadow = /^drop-shadow\((.+\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px\)$/.exec(getComputedStyle(art).filter);
  if (!shadow) return null;
  return { colour: shadow[1], dx: Number(shadow[2]), dy: Number(shadow[3]), blur: Number(shadow[4]) };
}

/** The glow and the steel letters under the art's shadow, or none where an svg's picture hasn't loaded yet. */
function lettersShown(art: Element, letters: Letters): Shown | null {
  const steel = raster(letters.metalPast);
  const glowArt = letters.glowPast ? raster(letters.glowPast) : null;
  if (!steel.image || (letters.glowPast && !glowArt?.image)) return null;
  const at = onPixels(letters.metal.getBoundingClientRect());
  const zoom = uiScales.ui;
  const w = at.width / zoom;
  const h = at.height / zoom;
  const view = letters.metal.viewBox.baseVal;
  // (the margin in px of the art, across and down, and the room round the letters: the margin and the shadow's reach)
  const past = [MARGIN * w / view.width, MARGIN * h / view.height];
  const room = [past[0] + REACH, past[1] + REACH];
  const glowAlpha = letters.glow ? Number(getComputedStyle(letters.glow).opacity) : 0;
  const shadow = shadowOf(art);
  const box = new DOMRect(at.left - room[0] * zoom, at.top - room[1] * zoom, at.width + 2 * room[0] * zoom,
    at.height + 2 * room[1] * zoom);
  const paint = (c: CanvasRenderingContext2D): void => {
    // (both drawn first, the shadow then under them together, as CSS's filter on the art: in device pixels, the
    // context's own scale and place taken off)
    const place = c.getTransform();
    const pixels = place.a;
    const parts = new OffscreenCanvas(Math.ceil((w + 2 * room[0]) * pixels), Math.ceil((h + 2 * room[1]) * pixels));
    const drawn = parts.getContext('2d', { willReadFrequently: true })!;
    drawn.scale(pixels, pixels);
    const across = w + 2 * past[0];
    const down = h + 2 * past[1];
    if (glowArt?.image && glowAlpha > 0) {
      drawn.globalAlpha = glowAlpha;
      drawn.drawImage(glowArt.image, REACH, REACH, across, down);
      drawn.globalAlpha = 1;
    }
    drawn.drawImage(steel.image!, REACH, REACH, across, down);
    c.save();
    c.setTransform(1, 0, 0, 1, place.e, place.f);
    if (shadow) {
      const k = pixels * zoom;
      c.filter = `drop-shadow(${shadow.colour} ${shadow.dx * k}px ${shadow.dy * k}px ${shadow.blur * k}px)`;
    }
    c.drawImage(parts, 0, 0);
    c.restore();
  };
  const key = `crest ${steel.key} ${glowArt?.key ?? ''} ${glowAlpha.toFixed(2)} ${w.toFixed(2)}x${h.toFixed(2)} `
    + `${shadow ? `${shadow.dx},${shadow.dy},${shadow.blur},${shadow.colour}` : 'none'}`;
  return { key, box, paint };
}

/** What the art shows now, or none: the gathered picture where it lies in the art, else the letters where shown. */
function shownOf(art: HTMLElement, letters: Letters): Shown | null {
  const canvas = art.querySelector('canvas');
  if (canvas) return gathered(canvas);
  if (letters.metal.style.visibility === 'hidden') return null;
  return lettersShown(art, letters);
}

/** The crest drawn by the engine from now on, where the page lays it out. */
export function drawCrest(): void {
  const crest = document.querySelector<HTMLElement>('.menu-crest');
  const art = crest?.querySelector<HTMLElement>('.logo .logo-art');
  const metal = art?.querySelector<SVGSVGElement>('svg:not(.logo-glow)');
  if (!art || !metal) return;
  const glow = art.querySelector<SVGSVGElement>('svg.logo-glow');
  const letters: Letters = { metal, glow, metalPast: reaching(metal), glowPast: glow && reaching(glow) };
  const room = new Panel(layer(LAYERS.lobby), { position: 'absolute', inset: 0 }, {}, 'ui');
  // (cut from its right while the wind takes it)
  const cut = new Panel(room, { position: 'absolute', overflow: 'hidden' }, {}, 'ui');
  const picture = new Panel(cut, { position: 'absolute', inset: [0, 'auto', 'auto', 0] }, {}, 'ui');
  cut.show(false);
  for (const part of [metal, glow]) part?.classList.add(GHOST);
  const menu = document.getElementById('menu');
  let placed = '';
  /** what was last drawn, and the window it was laid out in: what blows away */
  let last: { shown: Shown; window: string } | null = null;
  /** the gathered picture's key once the kit was asked for its copy */
  let copied = '';
  // (steady-state cache: avoids `getComputedStyle` / `checkVisibility` / `getBoundingClientRect` forcing a Blink
  // style recalc & layout on frames where `#menu` mutated for an inventory swap; kept live while a fade or glow-in
  // transition can be running)
  let steadyKey = '';
  let liveFrames = 0;
  // Start loading the inlined font and both images while the lobby is laid out under the loading screen.
  const prepare = () => {
    const steel = raster(letters.metalPast);
    const glow = letters.glowPast && raster(letters.glowPast);
    return !!steel.image && (!glow || !!glow.image);
  };
  let prepared = prepare();
  const windowNow = (): string => `${innerWidth}x${innerHeight}@${devicePixelRatio}|${uiScales.ui}`;
  /** `shown` drawn at `opacity`, as far as `right` (css px of the window; its whole width with none). */
  const draw = (shown: Shown, opacity: number, right = Infinity): void => {
    const zoom = uiScales.ui;
    const { box } = shown;
    const width = Math.max(0, Math.min(box.width, right - box.left));
    cut.show(true);
    const at = `${box.left},${box.top},${width},${box.width},${box.height},${zoom},${opacity.toFixed(3)}`;
    if (at !== placed) {
      cut.style({ position: 'absolute', inset: [box.top / zoom, 'auto', 'auto', box.left / zoom],
        width: width / zoom, height: box.height / zoom, overflow: 'hidden' });
      picture.style({ position: 'absolute', inset: [0, 'auto', 'auto', 0],
        width: box.width / zoom, height: box.height / zoom });
      picture.look({ opacity });
      placed = at;
    }
    const hair = HAIR / devicePixelRatio;
    picture.picture(shown.key, (box.width - hair) / zoom, (box.height - hair) / zoom, shown.paint);
    last = { shown, window: windowNow() };
  };
  /** The crest as it blows away: the picture it had, painted no more (its glow fades with it), at the art's opacity
   *  and as far as the wind has left it. */
  const drawBlown = (): void => {
    const opacity = Number(getComputedStyle(art).opacity);
    const had = last?.window === windowNow() ? last.shown : null;
    const shown = opacity < 0.01 ? null : had ?? lettersShown(art, letters);
    if (!shown) {
      cut.show(false);
      return;
    }
    const taken = takenOf(metal);
    const { left, width } = metal.getBoundingClientRect();
    draw(shown, opacity, taken === null ? Infinity : left + width * (1 - taken));
  };
  onFrame(() => {
    if (!prepared) prepared = prepare();
    const state = crestNow().state;
    // Reusing the two SVG layers still leaves the expensive composite shadow for the atlas flush.
    // Hold the finished letters across hall visits, releasing their slot at the start of a run.
    const canvas = art.querySelector('canvas');
    const pages = !!canvas && !canvas.classList.contains(GHOST);
    cut.paintedUnshown(G.mode === 'menu' && (!canvas || pages));
    if (state !== 'up') steadyKey = '';
    if (state === 'gone') {
      cut.show(false);
      return;
    }
    // The absolutely positioned crest is independent of the inventory on desktop.
    // Preserve the settled picture across a hidden menu. Reading checkVisibility
    // after the bag's writes forced a style pass over the whole page.
    if (menu?.classList.contains('hidden') || (SHORT_OR_UPRIGHT() && !menu?.classList.contains('stowed'))
      || document.body.hasAttribute('data-kit-screen') || document.body.classList.contains('gear-between')
      // (a tour asked for as the wind takes the crest: the rest of its blow was drawn over the flight)
      || document.body.classList.contains('tour')) {
      cut.show(false);
      return;
    }
    if (canvas) {
      // (a gathered canvas may be replaced by a glow-in animation when removed: keep live for a moment after)
      liveFrames = 90;
    }
    const key = `${state}|${windowNow()}|${crest!.className}|`
      + `${document.body.className}|${letters.metal.style.visibility}|${art.className}|${art.style.cssText}`;
    if (key !== steadyKey) {
      steadyKey = '';
      // (a `.blown` transition runs 1.2 s; any class change may start one)
      if (crest!.classList.contains('blown')) liveFrames = Math.max(liveFrames, 120);
    } else if (!canvas && liveFrames <= 0) {
      cut.show(true);
      return;
    }
    if (!shownOnPage(art)) {
      cut.show(false);
      steadyKey = '';
      return;
    }
    if (state === 'blowing') {
      drawBlown();
      return;
    }
    if (liveFrames > 0) liveFrames--;
    const opacity = Number(getComputedStyle(art).opacity);
    const hidden = opacity < 0.01 || !art.checkVisibility({ visibilityProperty: true });
    const shown = hidden ? null : shownOf(art, letters);
    if (!shown) {
      cut.show(false);
      return;
    }
    draw(shown, opacity);
    if (pages) {
      // (the gathered picture is the page's until the kit's copy is painted, unseen: the one goes as the other comes)
      const painted = copied === shown.key && !cut.waitsPaint;
      copied = shown.key;
      cut.show(painted);
      if (painted) canvas.classList.add(GHOST);
    }
    if (!canvas && !crest!.classList.contains('blown')) steadyKey = key;
  });
}
