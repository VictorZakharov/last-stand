// A skill bar slot's face painted with the canvas for the engine's kit (#973, `hotbarPanel.ts`): what `.slot` and
// its `.icon` drew on the page (_hud.scss), inside its 1 px border: the skill's painted icon over the slot, or its
// glyph glowing in its colour over a radial shade of it, the frame's line and the dark shade round its edge (the
// slot's inset box-shadow), and the icon dimmed and greyed as a lack of energy or a held-up action dims it. A cast
// draws a gold ring in place of the line and shade. Painted again only as one of those changes. It's painted in px
// of its art (the atlas's context is scaled to the screen already), `scale` for the shadows alone.
import { fontOf } from './overlay/paint';
import { BAKED_ART_PX, artBaked, artPicture } from './skillArt';

/** What a slot's face shows: its skill's art or glyph (none: an empty slot), and its state. */
export interface SlotFace {
  /** its painted icon's address, if it has one */
  art?: string;
  /** its glyph and colour, where it has no art */
  glyph?: string;
  color?: string;
  /** short of energy (`.nomana`), being cast (`.active`), held up by another action (`.busy`) */
  nomana: boolean;
  active: boolean;
  busy: boolean;
}

/** the slot's face inside its border (px) and its corners' radius there */
export const FACE = 60;
const FACE_RADIUS = 2;
/** the theme's frame line and highlight (`$frame`, `$highlight`) */
const FRAME_LINE = 'rgba(160, 124, 70, .7)';
const NOMANA_LINE = 'rgba(40, 90, 200, .9)';
const HIGHLIGHT = '#f0c860';
/** the dark shade round its edge (`inset 0 0 12px rgba(0,0,0,.9)`) */
const SHADE_BLUR = 12;
const SHADE = 'rgba(0, 0, 0, .9)';
/** the glyph's size and glow (`.slot .icon`: 33 px, `drop-shadow(0 0 6px currentColor)`) */
const GLYPH_SIZE = 33;
const GLYPH_GLOW = 6;

const pictures = new Map<string, HTMLImageElement>();

/** The painted icon at `art`, once it has loaded (none till then: `loaded` is called as it does). */
export function artLoaded(art: string, loaded: () => void): HTMLImageElement | null {
  let image = pictures.get(art) ?? artPicture(art);
  if (!image) {
    image = new Image();
    image.decoding = 'async';
    image.src = art;
  }
  pictures.set(art, image);
  if (image.complete && image.naturalWidth > 0) return image;
  image.addEventListener('load', loaded, { once: true });
  return null;
}

/** The key a face is painted again by: whatever it shows. */
export function faceKey(face: SlotFace, artReady: boolean): string {
  const looks = `${face.nomana ? 'n' : ''}${face.active ? 'a' : ''}${face.busy ? 'b' : ''}`;
  return `${face.art ?? ''}|${artReady ? 1 : 0}|${face.glyph ?? ''}|${face.color ?? ''}|${looks}`;
}

/** The icon's filter as the state's (`.slot.nomana .icon`, `.slot.busy .icon`, the later rule winning). */
function iconFilter(face: SlotFace): string {
  if (face.busy) return 'grayscale(.85) brightness(.4)';
  if (face.nomana) return 'grayscale(1) brightness(.5)';
  return 'none';
}

/** A rounded box's path, `w` by `h` from (`x`, `y`). */
function roundedPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

/** Cached inset shade + frame border per `(scale, nomana, round)`: the inset uses a `shadowBlur = 12 * scale`
 *  evenodd blur on a CPU 2D canvas, which cost ~1.5 ms per slot (9 ms across 6 Warrior slots on a style swap). */
const insetCache = new Map<string, HTMLCanvasElement>();

/** Build (or fetch) the pre-rendered non-active inset shade + 1 px frame border for `(scale, nomana, round)`. */
function cachedInset(scale: number, nomana: boolean, round: boolean, radius: number): HTMLCanvasElement {
  const key = `${scale}|${nomana ? 1 : 0}|${round ? 1 : 0}`;
  const hit = insetCache.get(key);
  if (hit) return hit;
  const size = FACE;
  const px = Math.max(1, Math.ceil(size * scale));
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const oc = canvas.getContext('2d', { willReadFrequently: true })!;
  oc.setTransform(scale, 0, 0, scale, 0, 0);
  roundedPath(oc, 0, 0, size, size, radius);
  oc.clip();
  // (the shade: a frame round the box, its blurred shadow falling inside it, the frame itself clipped away)
  oc.save();
  oc.shadowColor = SHADE;
  oc.shadowBlur = SHADE_BLUR * scale;
  oc.fillStyle = '#000';
  oc.beginPath();
  oc.rect(-size, -size, size * 3, size * 3);
  oc.roundRect(0, 0, size, size, radius);
  oc.fill('evenodd');
  oc.restore();
  oc.lineWidth = 1;
  oc.strokeStyle = nomana ? NOMANA_LINE : FRAME_LINE;
  roundedPath(oc, 0.5, 0.5, size - 1, size - 1, radius - 0.5);
  oc.stroke();
  insetCache.set(key, canvas);
  return canvas;
}

/** The slot's inset shadows over what's painted: the frame's 1 px line (or a cast's 2 px gold ring) and its shade. */
function paintInset(c: CanvasRenderingContext2D, face: SlotFace, scale: number, radius: number, round = false): void {
  const size = FACE;
  if (face.active) {
    c.lineWidth = 2;
    c.strokeStyle = HIGHLIGHT;
    roundedPath(c, 1, 1, size - 2, size - 2, Math.max(0, radius - 1));
    c.stroke();
    return;
  }
  c.drawImage(cachedInset(scale, face.nomana, round, radius), 0, 0, size, size);
}

/** the glyph's shade's strength at its middle (CSS's `c40`: 0x40 of 0xff) */
const GLYPH_SHADE = 0x40 / 0xff;

/** `colour` at `alpha`, whichever way it's written: a skill's `#rrggbb` or `#rgb`, or the page's `rgb(r, g, b)`, as
 *  a slot's icon reads it back (`faceOf`). With `40` put after it, the page's form threw in `addColorStop`, and the
 *  bar kept the face before (Moonleap's slot showed Snarebloom's, the first skill with no painted icon in a while). */
export function faded(colour: string, alpha: number): string {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(colour);
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour);
  const listed = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(colour);
  const channels = short ? short.slice(1).map((digit) => parseInt(digit + digit, 16))
    : long ? long.slice(1).map((pair) => parseInt(pair, 16))
    : listed ? listed.slice(1).map(Number)
    : null;
  return channels ? `rgba(${channels.join(', ')}, ${alpha.toFixed(3)})` : colour;
}

/** The glyph's slot: a shade of its colour round a point 40% down (`radial-gradient(circle at 50% 40%, c40,
 *  #0b0a0c 75%)`), the glyph glowing over it. */
function paintGlyph(c: CanvasRenderingContext2D, face: SlotFace, scale: number, radius: number, round = false): void {
  const size = FACE;
  const x = size / 2;
  const y = size * 0.4;
  const farthest = Math.hypot(size / 2, size * 0.6);
  const shade = c.createRadialGradient(x, y, 0, x, y, farthest * 0.75);
  shade.addColorStop(0, faded(face.color ?? '#fff', GLYPH_SHADE));
  shade.addColorStop(1, '#0b0a0c');
  c.fillStyle = shade;
  c.fillRect(0, 0, size, size);
  paintInset(c, face, scale, radius, round);
  c.save();
  c.filter = iconFilter(face);
  c.font = fontOf({ face: 'body', size: GLYPH_SIZE, color: face.color ?? '#fff' });
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = face.color ?? '#fff';
  c.shadowColor = face.color ?? '#fff';
  c.shadowBlur = GLYPH_GLOW * scale;
  c.fillText(face.glyph ?? '', x, size / 2);
  c.restore();
}

/** Paints `face` (its painted icon `image`, if loaded) at `scale` canvas pixels a px, its top left at the origin;
 *  `round`, as a touch button is (`border-radius: 50%`), its inset line and shade round with it. */
export function paintFace(c: CanvasRenderingContext2D, face: SlotFace, image: HTMLImageElement | null,
  scale: number, round = false): void {
  const size = FACE;
  const radius = round ? size / 2 : FACE_RADIUS;
  c.save();
  roundedPath(c, 0, 0, size, size, radius);
  c.clip();
  if (face.art) {
    if (image) {
      c.save();
      c.filter = iconFilter(face);
      const baked = size * scale <= BAKED_ART_PX ? artBaked(face.art) : undefined;
      if (baked) {
        c.drawImage(baked, 0, 0, size, size);
      } else {
        // (centred and covering the slot, as `background: center / cover`)
        const fit = Math.max(size / image.naturalWidth, size / image.naturalHeight);
        const w = image.naturalWidth * fit;
        const h = image.naturalHeight * fit;
        c.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
      }
      c.restore();
    }
    paintInset(c, face, scale, radius, round);
  } else if (face.glyph) {
    paintGlyph(c, face, scale, radius, round);
  } else {
    paintInset(c, face, scale, radius, round);
  }
  c.restore();
}
