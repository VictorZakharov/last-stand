// The warband's paint (ui/screens/warband), as the War Table has it: flat ink and a thin gold rule, gold kept for what's
// chosen (from the owner, of cards each in a gilt frame with a seal: "make it look less like AI slop"). The strip is one
// piece of ink the foes stand on, a hairline between two; no frame, no seal and no jewel.
import { foeCard } from '../../foeCards';
import { isRanged, mightOf } from './roster';
import type { Painted } from '../../kit/sheet';
import type { EnemyId } from '../../../data/enemies';

/** the ink everything of a ghost's HUD stands on */
export const INK_FILL = 'rgba(12,8,5,.97)';
/** The list's sheet: the same ink, a gold rule along its top drawn out to nothing at its ends. */
export function listSheet(_element: Element, w: number, h: number): Painted {
  return { key: `warband list ${w}x${h}`, shared: true, paint(c) {
    c.fillStyle = 'rgb(12,8,5)';
    c.fillRect(0, 0, w, h);
    const rule = c.createLinearGradient(0, 0, w, 0);
    for (const [at, alpha] of [[0, 0], [0.5, 1], [1, 0]]) rule.addColorStop(at, `rgba(214,160,82,${alpha})`);
    c.fillStyle = rule;
    c.fillRect(0, 0, w, 1.5);
  } };
}

/** the marks on a card (its reach, its strength) */
const MARK = '#f6e6c2';
const RULE = '#8f6a35';
const CHOSEN = '#ffc45c';

/** A card's piece of the strip: ink, its rule along the top (bright where it's open or waited for), the hairline
 *  before the next. */
export function cardPlate(element: Element, w: number, h: number): Painted {
  const { classList } = element;
  const open = classList.contains('open');
  const wished = classList.contains('wished');
  const last = !element.nextElementSibling;
  return { key: `warband card ${open} ${wished} ${last} ${w}x${h}`, shared: true, paint(c) {
    c.fillStyle = INK_FILL;
    c.fillRect(0, 0, w, h);
    if (open || wished) {
      const lit = c.createLinearGradient(0, 0, 0, h);
      lit.addColorStop(0, wished ? 'rgba(255,170,60,.3)' : 'rgba(255,190,100,.17)');
      lit.addColorStop(0.75, 'rgba(255,170,60,0)');
      c.fillStyle = lit;
      c.fillRect(0, 0, w, h);
    }
    c.fillStyle = open || wished ? CHOSEN : RULE;
    c.fillRect(0, 0, w, open || wished ? 2 : 1);
    if (last) return;
    c.fillStyle = 'rgba(214,170,104,.16)';
    c.fillRect(w - 1, 8, 1, h - 16);
  } };
}

/** A foe's piece of the row over its card: the wash where it's the healthiest, the hairline before the next. */
export function cellPlate(element: Element, w: number, h: number): Painted {
  const lit = element.classList.contains('best') || element.classList.contains('on');
  const last = !element.nextElementSibling;
  return { key: `warband cell ${lit} ${last} ${w}x${h}`, shared: true, paint(c) {
    if (lit) {
      c.fillStyle = 'rgba(255,180,90,.13)';
      c.fillRect(0, 0, w, h);
    }
    if (last) return;
    c.fillStyle = 'rgba(214,170,104,.16)';
    c.fillRect(w - 1, 6, 1, h - 12);
  } };
}

/** The foe's painting over the whole card, its foot dark for the figures and its top corners for the marks: how it
 *  fights on the left, how strong it is on the right. Grey while one is still to come, and dark once none is left. */
export function cardFace(element: Element, w: number, h: number): Painted {
  const card = element.parentElement!;
  const id = card.dataset.kind as EnemyId;
  const picture = foeCard(id);
  const up = card.classList.contains('up');
  const gone = card.classList.contains('gone');
  return { key: `warband foe ${id} ${!!picture} ${up} ${gone} ${w}x${h}`, shared: true, paint(c) {
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.imageSmoothingQuality = 'high';
    if (!up) {
      c.filter = 'grayscale(1)';
      c.globalAlpha = gone ? 0.28 : 0.85;
    }
    if (picture) {
      const scale = Math.max(w / picture.naturalWidth, h / picture.naturalHeight);
      const [wide, tall] = [picture.naturalWidth * scale, picture.naturalHeight * scale];
      c.drawImage(picture, (w - wide) / 2, (h - tall) * 0.3, wide, tall);
    }
    c.restore();
    shade(c, w, h, 'foot');
    shade(c, w, h, 'top');
    c.globalAlpha = gone ? 0.4 : 1;
    reachMark(c, isRanged(id));
    mightMark(c, mightOf(id), w);
    c.globalAlpha = 1;
  } };
}

/** A card's end darkened, under what's written there. */
function shade(c: CanvasRenderingContext2D, w: number, h: number, end: 'foot' | 'top'): void {
  const foot = end === 'foot';
  const deep = foot ? 38 : 26;
  const from = foot ? h : 0;
  const dark = c.createLinearGradient(0, from, 0, foot ? h - deep : deep);
  dark.addColorStop(0, foot ? 'rgba(6,4,3,.92)' : 'rgba(6,4,3,.7)');
  dark.addColorStop(foot ? 0.5 : 0.4, foot ? 'rgba(6,4,3,.72)' : 'rgba(6,4,3,.45)');
  dark.addColorStop(1, 'rgba(6,4,3,0)');
  c.fillStyle = dark;
  c.fillRect(0, foot ? h - deep : 0, w, deep);
}

/** The marks' ink: a dark edge round a pale line, read over any painting. */
function twice(c: CanvasRenderingContext2D, wide: number, line: () => void): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [colour, more] of [['rgba(0,0,0,.85)', 2.4], [MARK, 0]] as const) {
    c.strokeStyle = colour;
    c.lineWidth = wide + more;
    line();
  }
}

/** How a kind fights: a sword up close, a bow with its arrow from afar. */
function reachMark(c: CanvasRenderingContext2D, ranged: boolean): void {
  c.save();
  c.translate(5, 5);
  twice(c, ranged ? 1.4 : 1.7, () => {
    c.beginPath();
    if (ranged) {
      // (the bow's limbs, its string, and the arrow across them)
      c.moveTo(5, 0);
      c.quadraticCurveTo(14, 7, 5, 14);
      c.closePath();
      c.moveTo(0, 7);
      c.lineTo(16, 7);
      c.moveTo(13, 4);
      c.lineTo(16, 7);
      c.lineTo(13, 10);
    } else {
      c.moveTo(13, 1);
      c.lineTo(4.5, 9.5);
      c.moveTo(2, 7);
      c.lineTo(7, 12);
      c.moveTo(4, 10);
      c.lineTo(1, 13);
    }
    c.stroke();
  });
  c.restore();
}

/** How strong a kind is: one to three chevrons, a boss's a crown. */
function mightMark(c: CanvasRenderingContext2D, might: number, w: number): void {
  c.save();
  if (might > 3) {
    c.translate(w - 20, 5);
    c.beginPath();
    c.moveTo(1, 11);
    c.lineTo(0, 2);
    c.lineTo(4.2, 5.8);
    c.lineTo(7.5, 0);
    c.lineTo(10.8, 5.8);
    c.lineTo(15, 2);
    c.lineTo(14, 11);
    c.closePath();
    c.lineWidth = 2.4;
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(0,0,0,.85)';
    c.stroke();
    c.fillStyle = CHOSEN;
    c.fill();
    c.restore();
    return;
  }
  c.translate(w - 16, 6);
  twice(c, 1.8, () => {
    for (let i = 0; i < might; i++) {
      c.beginPath();
      c.moveTo(0, i * 4 + 4);
      c.lineTo(5.5, i * 4);
      c.lineTo(11, i * 4 + 4);
      c.stroke();
    }
  });
  c.restore();
}
