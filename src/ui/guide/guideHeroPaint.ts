// What's painted on a hero's page of the guide (`guideHeroSheet.ts`): the page's ground and the scene he stands in
// (`heroScene.ts`) with himself in it, and the skills' paintings that fill a tile of the wall, the card's head and a
// combo's step. Each is one picture of the kit's, painted again only as its key changes.
import { CLASSES } from '../../data/classes/index';
import { reducedMotion, spinTurn } from '../kit/motion';
import { runsOnTheClock } from '../kit/sheetDirty';
import { uiScales } from '../scale';
import { artLoaded } from '../slotFace';
import type { Painted } from '../kit/sheet';
import { spinner } from './guidePaint';
import { colourOf } from './guideRoom';
import { heldOf, isHeroArt } from './heroArt';
import { paintFoot, paintGround, paintStage, type SceneColours } from './heroScene';
import { portraitMade, standIn, type Who } from './portraits';

/** how much smaller the ground is painted than it shows: it's light and smoke alone */
const GROUND_SHARE = 1 / 5;
/** the most pixels down a picture is painted at, stretched past it on a large screen: a skill's painting is 384 px
 *  itself, and the scene is held under the atlas's tallest slot */
const MOST = { art: 420, scene: 940 };

/** the share of its size a picture `h` px tall (of the lobby's scale) is painted at, `most` pixels tall at most */
const shareOf = (h: number, most: number): number => Math.min(1, most / (h * uiScales.ui * devicePixelRatio));

/** The scene's colours on the page `element` is in: his banner's, and the light of the way chosen (`--c`). */
function coloursOf(element: Element): SceneColours {
  const page = element.closest<HTMLElement>('.gh');
  const cls = CLASSES[page?.dataset.c ?? ''] ?? Object.values(CLASSES)[0];
  return { banner: cls.hall?.banner ?? [90, 60, 40], accent: colourOf(page, cls.accent) };
}

/** The page's ground, its light behind him: `across` px from its left. */
export const ground = (across: (w: number) => number) => (element: Element, w: number, h: number): Painted => {
  const colours = coloursOf(element);
  return {
    key: `guide ground ${colours.banner} ${colours.accent} ${Math.round(w)}x${Math.round(h)}`,
    size: [Math.ceil(w * GROUND_SHARE), Math.ceil(h * GROUND_SHARE)],
    paint: (c) => paintGround(c, w, h, GROUND_SHARE, across(w), colours),
  };
};

/** Where he stands in his scene (px of it): how far across his middle is, how far down the ring's is, the room over,
 *  under and beside him, how tall the shade over his feet is, and whether his blade too is kept under his name
 *  (`whole`: on a phone it stood through it). */
export interface Stand {
  across: number; ring: number; top: number; bottom: number; side: number; shade: number; whole?: boolean;
}

const figures = new WeakMap<Element, { key: number; picture: HTMLCanvasElement }>();
let serial = 0;

/** Only pages that actually show the Hall get two layers. Their opacities change without repainting the scene. */
export function showStanding(place: HTMLElement, picture: HTMLCanvasElement): void {
  figures.set(place, { key: ++serial, picture });
  place.innerHTML = '<i class="gh-standing"></i><i class="gh-pose"></i>';
}

/** The scene holds the Hall picture through a failed draw, otherwise the requested pose or the last one shown. */
export function heroShown(element: Element): Who | 'hall' | null {
  const who = (element as HTMLElement).dataset.foe as Who;
  if (figures.has(element) && element.matches('.waiting, .none')) return 'hall';
  return element.classList.contains('waiting') ? standIn(who) : who;
}

/** The spinner in his place till his picture's made: a picture of its own over the scene, which painted again at each
 *  of its steps took all a frame may paint, and the page's tiles waited behind it (`lab ui --states guideSwitch`). */
export function heroSpinner(element: Element, across: number, h: number): Painted | null {
  const his = element.previousElementSibling;
  if (!his || heroShown(his)) return null;
  // (followed till he's made, with reduced motion too: nothing else says so to this one)
  runsOnTheClock();
  const turn = reducedMotion() ? 0 : spinTurn(1);
  return { key: `guide hero spinner ${turn.toFixed(2)}`, paint: (c) => {
    c.save();
    c.translate(across - h / 2, 0);
    spinner(c, h, h, 0.8, 3, turn);
    c.restore();
  } };
}

/** A figure on the floor of the scene, at the same scale for either layer of the fade. */
function paintFigure(c: CanvasRenderingContext2D, made: HTMLCanvasElement, w: number, h: number, stand: Stand,
  who: Who | 'hall'): void {
  const room = { w: w - stand.side * 2, h: h - stand.top - stand.bottom };
  const grow = (!stand.whole && isHeroArt(who) && heldOf(who).grow) || 1;
  const fit = Math.min(room.w / made.width, room.h / made.height) * grow;
  const size = { w: made.width * fit, h: made.height * fit };
  const middle = stand.across - size.w / 2;
  const left = size.w > room.w ? middle : Math.min(w - stand.side - size.w, Math.max(stand.side, middle));
  c.drawImage(made, left, h - stand.bottom - size.h, size.w, size.h);
}

/** Paint the ring behind each figure as part of the same picture. Scenes without a Hall preview
 *  still use one atlas slot, and the two pictures of a fade are painted just once each. */
export const stage = (standOf: (w: number) => Stand) => (element: Element, w: number, h: number): Painted | null => {
  if (figures.has(element)) return null;
  const place = element.parentElement!;
  const hall = figures.get(place);
  const who = !hall ? heroShown(element) : element.classList.contains('gh-standing') ? 'hall' : place.dataset.foe as Who;
  const made = who === 'hall' ? hall?.picture : who && portraitMade(who);
  if (hall && !made) return null;
  const colours = coloursOf(element);
  const stand = standOf(w);
  const share = shareOf(h, MOST.scene);
  return {
    key: `guide stage ${who ?? 'waiting'} ${hall?.key ?? ''} ${colours.accent} ${w}x${h} ${share.toFixed(3)}`,
    size: [Math.ceil(w * share), Math.ceil(h * share)],
    paint: (c) => {
      c.save();
      c.scale(share, share);
      paintStage(c, w, h, stand.across, stand.ring, colours);
      if (made && who) paintFigure(c, made, w, h, stand, who);
      if (stand.shade) paintFoot(c, w, h, stand.shade);
      c.restore();
    },
  };
};

/** the paintings in `element`, each skill's own, or null while one is still loading */
function paintingsIn(element: Element): { url: string; image: HTMLImageElement }[] | null {
  const holders = element.matches('i.art') ? [element] : [...element.querySelectorAll('i.art')];
  const each = holders.map((holder) => {
    const url = /url\(["']?([^"')]+)["']?\)/.exec((holder as HTMLElement).style.backgroundImage)?.[1] ?? '';
    return { url, image: url ? artLoaded(url, () => undefined) : null };
  });
  return each.length && each.every((one) => one.image) ? each as { url: string; image: HTMLImageElement }[] : null;
}

/** A combo's plate: its skills' paintings side by side across it, cut on a slant with a gilt line between, each cut
 *  with an arrow on to the next, over a shade for its name (`named`). */
export const comboPlate = (named: () => boolean) => (element: Element, w: number, h: number): Painted | null => {
  const each = paintingsIn(element);
  if (!each) return null;
  const share = shareOf(w, MOST.art), name = named();
  return {
    key: `guide combo ${each.map((one) => one.url).join(' ')} ${name} ${w}x${h} ${share.toFixed(3)}`,
    size: [Math.ceil(w * share), Math.ceil(h * share)],
    paint: (c) => {
      const wide = w / each.length, slant = Math.min(h * 0.2, 16);
      // a cut's top and foot, `n` slices across
      const top = (n: number) => (n ? n * wide + slant / 2 : 0), foot = (n: number) => (n ? n * wide - slant / 2 : 0);
      c.save();
      c.scale(share, share);
      each.forEach(({ image }, n) => {
        const last = n === each.length - 1;
        c.save();
        c.beginPath();
        c.moveTo(top(n), 0);
        c.lineTo(last ? w : top(n + 1), 0);
        c.lineTo(last ? w : foot(n + 1), h);
        c.lineTo(foot(n), h);
        c.closePath();
        c.clip();
        const side = Math.max(wide + slant, h);
        c.drawImage(image, (n + 0.5) * wide - side / 2, (h - side) * 0.46, side, side);
        c.restore();
      });
      const cuts = Array.from({ length: each.length - 1 }, (_, n) => n + 1);
      for (const n of cuts) {
        for (const [width, colour] of [[5, 'rgba(0,0,0,.75)'], [1.4, '#e9b665']] as const) {
          c.lineWidth = width;
          c.strokeStyle = colour;
          c.beginPath();
          c.moveTo(top(n), -2);
          c.lineTo(foot(n), h + 2);
          c.stroke();
        }
      }
      // (over the cuts, which ran through the name)
      if (name) {
        const dim = c.createLinearGradient(0, h * 0.36, 0, h);
        dim.addColorStop(0, 'rgba(0,0,0,0)');
        dim.addColorStop(0.5, 'rgba(0,0,0,.86)');
        dim.addColorStop(1, 'rgba(0,0,0,.96)');
        c.fillStyle = dim;
        c.fillRect(0, h * 0.36, w, h);
      }
      for (const n of cuts) arrowOn(c, n * wide, name ? h * 0.23 : h / 2, Math.min(11, h * (name ? 0.15 : 0.2)));
      c.restore();
    },
  };
};

/** The arrow from a combo's skill to its next, on a dark lozenge `r` px round. */
function arrowOn(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + r, y);
  c.lineTo(x, y + r);
  c.lineTo(x - r, y);
  c.closePath();
  c.fillStyle = '#1b0f07';
  c.fill();
  c.lineWidth = 1.2;
  c.strokeStyle = '#e9b665';
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = '#ffe3a2';
  c.beginPath();
  c.moveTo(x - r * 0.2, y - r * 0.4);
  c.lineTo(x + r * 0.24, y);
  c.lineTo(x - r * 0.2, y + r * 0.4);
  c.stroke();
}

/** How a painting is laid in its box, as `cover` lays a picture but for these: how far down it's cut (`cut`), how much
 *  of a tall box's foot is left to its name (`name`, px: the painting whole over it, on its own black), and how much of
 *  a wide box it takes, at its right (`wide`: across a tablet it was blown up to twice its pixels). */
interface Lay { cut?: number; name?: number; wide?: number }
/** A skill's painting in its box, its foot under a shade from `from` of the way down that the words over it stand on. */
export const painting = (shade: { from: number; to: number; dark: string } | null, { cut = 0.5, name = 0, wide = 1 }: Lay = {}) =>
  (element: Element, w: number, h: number): Painted | null => {
    const found = paintingsIn(element)?.[0];
    if (!found) return null;
    const { url, image } = found;
    const side = Math.max(w * wide, h - name);
    const share = shareOf(side, MOST.art);
    return {
      key: `guide painting ${url} ${shade ? `${shade.from} ${shade.dark}` : 'bare'} ${cut} ${name} ${wide} ${share.toFixed(3)}`,
      shared: true,
      size: [Math.ceil(w * share), Math.ceil(h * share)],
      paint: (c) => {
        c.save();
        c.scale(share, share);
        const left = wide < 1 ? w - side : (w - side) / 2;
        const top = side < h ? 0 : (h - side) * cut;
        c.drawImage(image, left, top, side, side);
        if (left > 0) fadeIn(c, left, side * 0.4, h);
        if (shade) {
          const dim = c.createLinearGradient(0, h * shade.from, 0, h * shade.to);
          dim.addColorStop(0, 'rgba(0,0,0,0)');
          dim.addColorStop(1, shade.dark);
          c.fillStyle = dim;
          // (past its foot: the last row, crossed half way, let the painting through)
          c.fillRect(0, h * shade.from, w, h);
        }
        c.restore();
      },
    };
  };

/** The left edge of what stands from `x` on let into the dark beside it, over `across` px. */
function fadeIn(c: CanvasRenderingContext2D, x: number, across: number, h: number): void {
  const edge = c.createLinearGradient(x, 0, x + across, 0);
  edge.addColorStop(0, '#000');
  edge.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = edge;
  c.fillRect(0, 0, x + across, h);
}
