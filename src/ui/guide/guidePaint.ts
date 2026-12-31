// The guide's pictures as the kit paints them (#973, `guideSheet.ts`): a foe's or hero's portrait from its canvas
// (and the spinner standing in its place till it's drawn), a skill's art framed as the hotbar frames it, a heading's
// gilt rules either side of its words. Sizes are px of the art.
import { highlight } from '../pauseArt';
import { cut, metal } from '../bookArt';
import { lit, type Mark } from '../kit/sheetRules';
import { colourOf } from './guideRoom';
import { artLoaded } from '../slotFace';
import { drawText, measure, type TextStyle } from '../overlay/paint';
import { FRAME, alpha } from '../kit/theme';
import type { Painted } from '../kit/sheet';
import { reducedMotion, spinTurn } from '../kit/motion';
import { runsOnTheClock } from '../kit/sheetDirty';
import { portraitLook, portraitMade, type Who } from './portraits';

/** the spinner's side, a share of its box's (`--spin`), and its ring's width (px) */
const SPIN = { mini: 0.4, portrait: 0.28 };
/** the frame the hotbar draws over a slot's art (`.gd-kart::after`: black, a gilt line, a shade inward) */
const ART_FRAME = { line: alpha(FRAME, 0.7), shade: 'rgba(0,0,0,.8)', shadeReach: 10 };

/** The spinner's ring at the middle of a `w` by `h` box, its lit quarter `turn` round from the top. */
export function spinner(c: CanvasRenderingContext2D, w: number, h: number, share: number, width: number,
  turn: number): void {
  const r = (Math.min(w, h) * share - width) / 2;
  c.lineWidth = width;
  c.strokeStyle = alpha(FRAME, 0.25);
  c.beginPath();
  c.arc(w / 2, h / 2, r, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = '#f0c860';
  c.beginPath();
  c.arc(w / 2, h / 2, r, turn - Math.PI * 0.75, turn - Math.PI * 0.25);
  c.stroke();
}

/** A radial glow behind a picture: `inner` at its middle (`y` of the way down) to `outer` `stop` of the way out. */
function glow(c: CanvasRenderingContext2D, w: number, h: number, y: number, inner: string, outer: string,
  stop: number): void {
  const reach = Math.hypot(w, h) / 2;
  const fill = c.createRadialGradient(w / 2, h * y, 0, w / 2, h * y, reach);
  fill.addColorStop(0, inner);
  fill.addColorStop(stop, outer);
  fill.addColorStop(1, outer);
  c.fillStyle = fill;
  c.fillRect(0, 0, w, h);
}

// A relief frame and compass ticks belong to the sitting, so the same
// portrait bitmap can still be used at a smaller size in the index.
function mount(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(w / 160, h / 160);
  const gilt = metal(c, 155, 150);
  c.strokeStyle = '#9b6d37';
  c.lineWidth = .7;
  for (const r of [63, 70]) {
    c.beginPath();
    c.arc(0, 0, r, 0, 2 * Math.PI);
    c.stroke();
  }
  for (let n = 0; n < 48; n++) {
    c.fillStyle = n % 6 ? '#c39150' : '#ffdc8c';
    if (n % 6 === 0) c.fill(new Path2D('M0 -75L2 -68L0 -60L-2 -68Z'));
    else c.fillRect(-.4, -69, .8, n % 3 ? 2 : 4);
    c.rotate(Math.PI / 24);
  }
  c.translate(-80, -80);
  c.strokeStyle = gilt;
  c.lineWidth = 1.2;
  c.stroke(cut(160, 160, 2, 11));
  c.restore();
}

// Size and tint come from each stat. The highlights are baked into
// the short fill, so even a 100% bar keeps its end inside the well.
export function gauge(element: Element): Mark[] {
  // Give the picture a size on its first frame, before the layout of
  // the new entry returns the width. Each colour shares one short strip.
  const w = 320, h = 10;
  const colour = colourOf(element, '#ebb754');
  return [{ inset: 0, picture: { key: 'guide-gauge-' + colour, size: [w, h], shared: true, paint(c) {
    c.save();
    const glass = c.createLinearGradient(0, 0, 0, h);
    glass.addColorStop(0, lit(colour, .65));
    glass.addColorStop(.22, lit(colour, 1.26));
    glass.addColorStop(.42, colour);
    glass.addColorStop(1, lit(colour, .43));
    c.fillStyle = glass;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff9d687';
    c.fillRect(0, 1, w, 1);
    const cap = c.createLinearGradient(w - 18, 0, w, 0);
    cap.addColorStop(0, 'transparent');
    cap.addColorStop(1, '#fff6bbbc');
    c.fillStyle = cap;
    c.fillRect(w - 18, 0, 18, h);
    c.restore();
  } } }];
}

/** A foe's or hero's picture (`.gd-pic`): its glow, the picture made of it (`portraitMade`: copied into a canvas of
 *  the page's first, each a fresh 320 px canvas, a hero's page's click was 30 to 70 ms of `drawImage`), the spinner
 *  while it waits; round for the list's (`.gd-mini`, cut by its panel's corners), square for a page's. */
export function portrait(element: Element, w: number, h: number): Painted {
  const waiting = element.classList.contains('waiting');
  const none = element.classList.contains('none');
  const mini = element.classList.contains('gd-mini');
  const who = (element as HTMLElement).dataset.foe ?? '';
  // (turning on the page's clock while it waits; still under reduced motion, as `_guide.scss` has it)
  const light = waiting || none ? 0 : highlight(element.closest('.gd-entry') ?? element);
  const lift = reducedMotion() ? 0 : light;
  const turn = waiting ? spinTurn(1) : 0;
  if (waiting && !reducedMotion()) runsOnTheClock();
  return {
    key: `guide pic ${who} ${mini ? 'mini' : 'big'} ${waiting ? `waiting ${turn.toFixed(2)}` : none ? 'none' : 'drawn'} `
      + `${w}x${h} light ${light.toFixed(3)} lift ${lift.toFixed(3)} ${portraitLook(who as Who)}`,
    paint: (c) => {
      if (mini) glow(c, w, h, 0.4, alpha(FRAME, 0.3), 'rgba(0,0,0,.5)', 0.7);
      else {
        c.save();
        c.clip(cut(w, h, 1, 12));
        glow(c, w, h, .45, '#57391a', '#0b0806', .78);
        mount(c, w, h);
        c.restore();
      }
      const made = waiting || none ? null : portraitMade(who as Who);
      if (made) {
        c.save();
        if (mini) {
          c.beginPath();
          c.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
          c.clip();
        } else c.clip(cut(w, h, 3, 11));
        if (light) {
          c.globalAlpha = light;
          glow(c, w, h, .48, '#ffcc68cb', 'transparent', .78);
          c.globalAlpha = 1;
        }
        const pad = w * (mini ? -.075 * lift : .038 - .042 * lift);
        c.drawImage(made, pad, pad - h * .024 * lift, w - pad * 2, h - pad * 2);
        c.restore();
      }
      if (waiting) spinner(c, w, h, mini ? SPIN.mini : SPIN.portrait, mini ? 2 : 3, turn);
    },
  };
}

/** A skill's painted art (`i.art`'s background, cut to its square as `center / cover`), and the hotbar's frame over
 *  it where `framed`; none till its picture has loaded. */
export function skillArt(framed: boolean) {
  return (element: Element, w: number, h: number): Painted | null => {
    const art = (element as HTMLElement).style.backgroundImage;
    const url = art ? /url\(["']?([^"')]+)["']?\)/.exec(art)?.[1] : undefined;
    if (!url) return null;
    const image = artLoaded(url, () => undefined);
    if (!image) return null;
    return {
      key: `guide art ${url} ${framed} ${w}x${h}`,
      paint: (c) => {
        const side = Math.max(w, h);
        c.drawImage(image, (w - side) / 2, (h - side) / 2, side, side);
        if (framed) frameArt(c, w, h);
      },
    };
  };
}

/** The hotbar's frame over a slot's art: black at its edge, a gilt line inside, a shade inward. */
function frameArt(c: CanvasRenderingContext2D, w: number, h: number): void {
  const reach = ART_FRAME.shadeReach;
  for (const [x0, y0, x1, y1] of [[0, 0, 0, reach], [0, h, 0, h - reach], [0, 0, reach, 0], [w, 0, w - reach, 0]]) {
    const shade = c.createLinearGradient(x0, y0, x1, y1);
    shade.addColorStop(0, ART_FRAME.shade);
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  }
  c.strokeStyle = '#000';
  c.lineWidth = 1;
  c.strokeRect(0.5, 0.5, w - 1, h - 1);
  c.strokeStyle = ART_FRAME.line;
  c.strokeRect(1.5, 1.5, w - 3, h - 3);
}

/** A heading (`.gd-h`): its words `lead` + `gap` px in, half way down its box, and its rules (`::before`, `::after`),
 *  one fading in to its words, `lead` px wide, and one fading out from them to the box's end, `gap` px clear of the
 *  words each side. Painted whole: laid out as runs, its words stood a word a line in the boss's page. */
export function headRules(styleOf: () => TextStyle, lead: number, gap: number) {
  return (element: Element, w: number, h: number): Painted => {
    const style = styleOf();
    const words = measure(element.textContent ?? '', style);
    const end = lead + gap + words.w + gap;
    const y = Math.round(h / 2);
    return {
      key: `guide head ${words.text} ${style.size} ${style.color} ${w}x${h}`,
      paint: (c, scale) => {
        const into = c.createLinearGradient(0, 0, lead, 0);
        into.addColorStop(0, alpha(FRAME, 0));
        into.addColorStop(1, alpha(FRAME, 0.8));
        c.fillStyle = into;
        c.fillRect(0, y, lead, 1);
        c.fillStyle = '#f9c575';
        c.beginPath();
        c.moveTo(lead - 10, y);
        c.lineTo(lead - 5, y - 3);
        c.lineTo(lead, y);
        c.lineTo(lead - 5, y + 3);
        c.fill();
        drawText(c, words, lead + gap, (h - words.h) / 2, style, scale);
        if (end >= w) return;
        const out = c.createLinearGradient(end, 0, w, 0);
        out.addColorStop(0, alpha(FRAME, 0.8));
        out.addColorStop(1, alpha(FRAME, 0));
        c.fillStyle = out;
        c.fillRect(end, y, w - end, 1);
      },
    };
  };
}
