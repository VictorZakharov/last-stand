// The minimap's zoom controls (`minimapZoom.ts`): the - and the + are bosses of the sculpted bezel itself, low on its
// moulding either side of its foot (`BEZEL_FORM.zoom`, from the owner: "plus and minus keys need to be part of the
// minimap visuals, not an after thought"), and the engine lays over each a panel standing for the page's
// `#mm-zoom-out` or `#mm-zoom-in` (out of sight in `#minimap-wrap`, as the column's other elements are): pressed by
// the mouse or a finger, lit as it's hovered, shaded where it can't zoom further. Where there's no sculpted bezel
// (a short screen's thin line, or before its worker has made it) each panel draws a small disc with its sign at the
// same place on the round's edge. The wheel over the round zooms too. Where the minimap can't zoom (a house's rooms)
// both are held off and shaded: hidden there, the bezel's bosses showed as if they'd zoom.
import { Panel } from './kit/panel';
import { pressable, type PressState } from './kit/press';
import { HIGHLIGHT, alpha } from './kit/theme';
import { BEZEL_FORM } from './minimapBezelSculpt';
import { canZoom, MINIMAP_VIEW, zoomStep } from './minimapZoom';

/** a drawn disc's size across where there's no sculpted bezel (px of the column's layout), with the mouse and on
 *  touch */
const DRAWN = { mouse: 22, touch: 30 };
/** the least a press lands in across (px of the column's layout), with the mouse and a finger's on touch: a boss
 *  alone, 18 across, was 12 css px at 1024 by 700 */
const HIT = { mouse: 24, touch: 30 };
const GLYPH = { ink: '#f0e2c0', dim: 'rgba(240,226,192,.35)', line: 2.4, reach: 0.27 };
const FACE = { fill: 'rgba(16,13,10,.86)', lit: 'rgba(58,44,26,.95)', rim: '#a07c46', rimLit: HIGHLIGHT };
/** over a sculpted boss: its light as it's hovered, and the shade over it where it can't zoom further */
const OVER = { lit: alpha(HIGHLIGHT, 0.2), ring: HIGHLIGHT, held: 'rgba(10,8,6,.62)' };
const RAD = Math.PI / 180;

/** A button: its panel (where it's pressed), its face over the boss or its drawn disc, its sign (drawn on the disc
 *  alone), the page's button it stands for, which way it zooms, and how it shows now. */
interface ZoomButton {
  panel: Panel;
  face: Panel;
  sign: Panel;
  mirror: HTMLButtonElement;
  dir: 1 | -1;
  state: PressState;
  shown: string;
}

/** The two buttons, made by `makeZoomButtons`. */
export interface ZoomButtons { buttons: ZoomButton[] }

/** The minimap as the buttons follow it: whether it shows, its disk across (px of the column's layout), whether the
 *  sculpted bezel lies over it, the column's zoom, and whether the screen is touched. */
export interface ZoomShown {
  shown: boolean;
  disk: number;
  sculpted: boolean;
  z: number;
  touch: boolean;
}

/** A + (`dir` 1) or a - painted in `ink`, `size` px across. */
function paintGlyph(dir: 1 | -1, ink: string, size: number) {
  return (c: CanvasRenderingContext2D): void => {
    const half = size / 2;
    const reach = size * GLYPH.reach;
    c.strokeStyle = ink;
    c.lineWidth = GLYPH.line;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(half - reach, half);
    c.lineTo(half + reach, half);
    if (dir > 0) {
      c.moveTo(half, half - reach);
      c.lineTo(half, half + reach);
    }
    c.stroke();
  };
}

/** One button made in `ring` (the panel round the disk), standing for the page's `id`. */
function makeButton(ring: Panel, id: string, dir: 1 | -1): ZoomButton | null {
  const mirror = document.getElementById(id);
  if (!(mirror instanceof HTMLButtonElement)) return null;
  const panel = new Panel(ring, { position: 'absolute', alignItems: 'center', justify: 'center' });
  const face = new Panel(panel, { alignItems: 'center', justify: 'center', shrink: 0 });
  const sign = new Panel(face);
  const button: ZoomButton = { panel, face, sign, mirror, dir, state: 'none', shown: '' };
  // (set, not added: the column is built again for another screen, and each build's listener stepped it again)
  mirror.onclick = () => zoomStep(dir);
  pressable({ panel, mirror, shows: (state) => { button.state = state; } });
  return button;
}

/** The - and + made in the minimap's `ring` (the panel round its disk). */
export function makeZoomButtons(ring: Panel): ZoomButtons {
  const made = [makeButton(ring, 'mm-zoom-out', -1), makeButton(ring, 'mm-zoom-in', 1)];
  return { buttons: made.filter((button): button is ZoomButton => button !== null) };
}

/** A button's face over its sculpted boss, `size` across: lit as it's hovered, shaded where it can't zoom. */
function overBoss(button: ZoomButton, size: number, can: boolean, lit: boolean, z: number): void {
  button.face.style({ width: size, height: size, border: lit ? 1.2 * z : 0 });
  const fill = lit ? OVER.lit : can ? 'transparent' : OVER.held;
  button.face.look({ fill, border: OVER.ring, radius: size / 2, shadow: undefined });
  button.sign.show(false);
}

/** A button's drawn disc, `size` across, its sign on it. */
function drawnDisc(button: ZoomButton, size: number, can: boolean, lit: boolean, z: number): void {
  button.face.style({ width: size, height: size, border: 1.5 * z });
  button.face.look({
    fill: lit ? FACE.lit : FACE.fill, border: lit ? FACE.rimLit : alpha(FACE.rim, can ? 1 : 0.5), radius: size / 2,
    shadow: { blur: 4 * z, y: 1 * z, color: 'rgba(0,0,0,.8)' },
  });
  const inner = size - 3 * z;
  button.sign.show(true);
  button.sign.picture(`mm-zoom|${button.dir}|${can}|${inner}`, inner, inner,
    paintGlyph(button.dir, can ? GLYPH.ink : GLYPH.dim, inner));
}

/** The buttons brought up to the minimap: shown with it, over the bezel's bosses or drawn on the round's edge, a
 *  finger's size to press on touch, each held off where it can't zoom further (both in a house's rooms). */
export function followZoomButtons(zoom: ZoomButtons, at: ZoomShown): void {
  const show = at.shown;
  const { z } = at;
  const scale = at.disk / BEZEL_FORM.disk;
  const face = at.sculpted ? 2 * BEZEL_FORM.zoom.rim * scale : (at.touch ? DRAWN.touch : DRAWN.mouse) * z;
  const hit = Math.max(face, (at.touch ? HIT.touch : HIT.mouse) * z);
  const radius = at.sculpted ? BEZEL_FORM.zoom.at * scale : at.disk / 2 + face * 0.2;
  for (const button of zoom.buttons) {
    button.panel.show(show);
    if (!show) continue;
    const can = canZoom(button.dir);
    button.mirror.disabled = !can;
    const lit = can && button.state !== 'none';
    const look = `${at.disk}|${at.sculpted}|${hit}|${can}|${lit}`;
    if (look === button.shown) continue;
    button.shown = look;
    const degrees = button.dir > 0 ? BEZEL_FORM.zoom.degrees.in : BEZEL_FORM.zoom.degrees.out;
    const x = at.disk / 2 + Math.cos(degrees * RAD) * radius;
    const y = at.disk / 2 + Math.sin(degrees * RAD) * radius;
    button.panel.style({ width: hit, height: hit, inset: [y - hit / 2, 'auto', 'auto', x - hit / 2] });
    if (at.sculpted) overBoss(button, face, can, lit, z);
    else drawnDisc(button, face, can, lit, z);
  }
}

/** The wheel over the round (`over`, the page's css px), or anywhere with Ctrl held (from Kenneth: "should be able to
 *  zoom in and out of it, holding cntl and scrooling"), zooms the minimap, not the camera nor the page: taken on the
 *  window as it captures, before the canvas's own listener (`core/input.ts`) hears it. */
export function listenZoomWheel(over: (x: number, y: number) => boolean): void {
  // (the key itself, not the wheel's `ctrlKey`: a trackpad's pinch says that with no key down, and stays the camera's)
  let ctrl = false;
  window.addEventListener('keydown', (e) => { if (e.key === 'Control') ctrl = true; }, true);
  window.addEventListener('keyup', (e) => { if (e.key === 'Control') ctrl = false; }, true);
  window.addEventListener('blur', () => { ctrl = false; });
  window.addEventListener('wheel', (e) => {
    if (MINIMAP_VIEW.whole <= 0 || e.deltaY === 0 || !(ctrl || over(e.clientX, e.clientY))) return;
    e.preventDefault();
    e.stopPropagation();
    zoomStep(e.deltaY < 0 ? 1 : -1);
  }, { capture: true, passive: false });
}
