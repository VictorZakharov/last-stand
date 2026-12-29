// Pause and the field guide share the same gilt binding.
import { switchPosition } from './pauseSwitch';
import { pointerOn } from './kit/forward';
import { easeOut, now, reducedMotion } from './kit/motion';
import { drawnAt } from './kit/press';
import { runsOnTheClock } from './kit/sheetDirty';
import { uiScales } from './scale';
import { cut, fern, metal } from './bookArt';
import { engraving } from './gearTrim';
import type { Painted, Sheet } from './kit/sheet';
import type { Mark } from './kit/sheetRules';

type Brush = CanvasRenderingContext2D;

function gleam(c: Brush, x: number, y: number, radius: number) {
  c.save();
  c.translate(x, y);
  c.scale(radius, 4);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, '#fff9cf');
  g.addColorStop(.22, '#ffb439ac');
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.globalCompositeOperation = 'lighter';
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

// Only the straight runs stretch. Square corner pieces keep both ends of
// each mitre on the binding even on very wide landscape phones.
function binding(edge: 'top' | 'bottom' | 'right' | 'left'): Mark {
  const vertical = edge === 'left' || edge === 'right';
  // Atlas shelves are at most 1024 physical pixels tall. An upright
  // tablet could never paint a 640-unit side, holding every tab 8 frames.
  const length = vertical ? 112 : 640, depth = 14;
  return {
    inset: edge === 'top' ? [0, 17, 'auto', 17] : edge === 'bottom' ? ['auto', 17, 0, 17]
      : edge === 'left' ? [17, 'auto', 17, 0] : [17, 0, 17, 'auto'],
    picture: {
      key: 'binding-' + edge, shared: true, size: vertical ? [depth, length] : [length, depth],
      paint(c) {
        c.save();
        if (vertical) c.transform(0, 1, edge === 'right' ? -1 : 1, 0, edge === 'right' ? depth : 0, 0);
        else if (edge === 'bottom') c.transform(1, 0, 0, -1, 0, depth);
        const path = new Path2D('M0 2H' + length);
        c.lineWidth = 3;
        c.strokeStyle = '#482611';
        c.stroke(path);
        c.lineWidth = 1.2;
        c.strokeStyle = metal(c, length, depth);
        c.stroke(path);
        c.strokeStyle = '#9e6a3666';
        c.lineWidth = .7;
        c.stroke(new Path2D('M0 5H' + length));
        if (!vertical) {
          gleam(c, 145, 1, 60);
          gleam(c, 510, 1, 38);
        }
        c.restore();
      },
    },
  };
}

function mitre(right: boolean, bottom: boolean): Mark {
  return {
    inset: [bottom ? 'auto' : 0, right ? 0 : 'auto', bottom ? 0 : 'auto', right ? 'auto' : 0],
    bar: { width: 20, height: 20, fill: 'transparent' },
    picture: { key: 'mitre-' + right + bottom, shared: true, size: [20, 20], paint(c) {
      c.save();
      c.transform(right ? -1 : 1, 0, 0, bottom ? -1 : 1, right ? 20 : 0, bottom ? 20 : 0);
      // Continue the two rails at their own widths, with one light on
      // the corner instead of a second bevel crossing both ends.
      const arc = new Path2D('M2 20V15A13 13 0 0 1 15 2H20');
      c.strokeStyle = '#482611';
      c.lineWidth = 3;
      c.stroke(arc);
      c.lineWidth = 1.2;
      const curve = c.createLinearGradient(2, 14, 14, 2);
      curve.addColorStop(0, bottom ? '#ffe7ab' : '#70401e');
      curve.addColorStop(.5, '#f2be72');
      curve.addColorStop(1, right ? '#ffe7ab' : '#70401e');
      c.strokeStyle = curve;
      c.stroke(arc);
      c.lineWidth = .7;
      c.strokeStyle = '#9e6a3666';
      c.stroke(new Path2D('M5 20V15A10 10 0 0 1 15 5H20'));
      c.restore();
    } },
  };
}

export const bindingMarks = [
  binding('top'), binding('bottom'), binding('left'), binding('right'),
  mitre(false, false), mitre(false, true), mitre(true, false), mitre(true, true),
];

// One uninterrupted trough for the whole row. Only the two outer ends
// have corners. Each tab paints its own light over the common brass lip.
function rail(element: Element, w: number, h: number): Painted {
  const count = element.childElementCount;
  return { key: 'rail-' + count, shared: true, paint(c) {
    c.save();
    const frame = cut(w, h, 1, 6);
    const bed = c.createLinearGradient(0, 0, 0, h);
    bed.addColorStop(0, '#090503');
    bed.addColorStop(.14, '#2a1b0f');
    bed.addColorStop(.56, '#160f09');
    bed.addColorStop(1, '#080503');
    c.fillStyle = bed;
    c.fill(frame);
    c.lineWidth = 2;
    c.strokeStyle = '#452812';
    c.stroke(frame);
    c.lineWidth = 1;
    c.strokeStyle = metal(c, w, h);
    c.globalAlpha = .76;
    c.stroke(frame);
    c.globalAlpha = 1;
    // A join belongs to the rail alone, including beside the selected tab.
    const seam = c.createLinearGradient(0, 1, 0, h - 1);
    seam.addColorStop(0, '#aa7837');
    seam.addColorStop(.5, '#825529');
    seam.addColorStop(1, '#a97332');
    c.strokeStyle = seam;
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 1; i < count; i++) {
      const x = i * w / count;
      c.moveTo(x, 1.5);
      c.lineTo(x, h - 1.5);
    }
    c.stroke();
    c.restore();
  } };
}

function tabLight(element: Element, w: number, h: number): Painted | null {
  const active = element.classList.contains('active');
  const hot = pointerOn(element);
  if (!active && !hot) return null;
  const first = !element.previousElementSibling, last = !element.nextElementSibling;
  return { key: 'tab-light-' + active + hot + first + last, shared: true, paint(c) {
    c.save();
    const glass = c.createLinearGradient(0, 0, 0, h);
    glass.addColorStop(0, '#d98828');
    glass.addColorStop(.13, '#58300c');
    glass.addColorStop(.58, hot ? '#512907' : '#341904');
    glass.addColorStop(1, '#683c0b');
    // Light the well inside the lip. Only the outside ends of the row
    // are mitred. A highlight never strokes a second edge over a join.
    const left = first ? 2 : .5, right = w - (last ? 2 : .5);
    const a = first ? 5 : 0, b = last ? 5 : 0;
    c.globalAlpha = active ? 1 : .55;
    c.fillStyle = glass;
    c.beginPath();
    c.moveTo(left + a, 1.5);
    c.lineTo(right - b, 1.5);
    c.lineTo(right, 1.5 + b);
    c.lineTo(right, h - 1.5 - b);
    c.lineTo(right - b, h - 1.5);
    c.lineTo(left + a, h - 1.5);
    c.lineTo(left, h - 1.5 - a);
    c.lineTo(left, 1.5 + a);
    c.closePath();
    c.fill();
    gleam(c, w / 2, 1.5, w * .5);
    if (active) {
      gleam(c, w / 2, h - 2, w * .4);
      c.translate(w / 2, h - 4);
      c.fillStyle = '#fff3ac';
      c.fill(new Path2D('M-5 0L0 -3L5 0L0 3Z'));
    }
    c.restore();
  } };
}

export const boundTabs: Sheet = [
  { at: '.tabs', box: { gap: 0, border: 0 }, paint: rail },
  { at: '.tabs .tab', box: { border: 0 }, paint: tabLight, look: { fill: 'transparent' },
    text: { color: '#d3bfa2' }, hover: { text: { color: '#fff1cc' } } },
  { at: '.tabs .tab.active', text: { color: '#ffe9ae' }, hover: { text: { color: '#fff6cb' } } },
];

// A recessed channel with a continuous rim behind the choices. Leave a
// dark reveal around the selected brass key, including at either end. One
// that can't be changed now (`held`) is faded whole, its rim and key too: with its key alone unlit it still read as
// one to press.
export function switchTrack(element: Element, w: number, h: number): Painted {
  const position = switchPosition(element);
  const slide = position === null ? element.getAttribute('data-slide') : null;
  const lit = !element.classList.contains('held');
  return { key: 'switch-track-' + (slide ?? position) + (lit ? '' : '-held'),
    shared: position === null && slide === null, paint(c) {
    c.save();
    const shell = cut(w, h, 1, 4);
    const shade = c.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#000');
    shade.addColorStop(.58, '#100c08');
    shade.addColorStop(1, '#2e1f12');
    c.fillStyle = shade;
    c.fill(shell);
    c.strokeStyle = '#341e0d';
    c.lineWidth = 2;
    c.stroke(shell);
    c.lineWidth = 1;
    c.globalAlpha = lit ? .64 : .2;
    c.strokeStyle = metal(c, w, h);
    c.stroke(shell);
    if (position !== null) {
      const width = (w - 4) / 2;
      c.translate(2 + width * position, 2);
      if (lit) brassKey(c, width, h - 4, true, false);
      else fadedKey(c, width, h - 4);
    } else if (slide !== null) {
      const i = Math.floor(Number(slide)), u = Number(slide) - i;
      const left = drawnAt(element.children[i]);
      const right = drawnAt(element.children[i + 1] ?? element.children[i]);
      const track = drawnAt(element);
      if (left && right && track?.w) {
        const scale = w / track.w;
        c.translate((left.x - track.x + (right.x - left.x) * u) * scale, 2);
        brassKey(c, (left.w + (right.w - left.w) * u) * scale, h - 4, true, false);
      }
    }
    c.restore();
  } };
}

/** A selector's key where it can't be moved: the place it stands in, flat, with no brass to it. */
function fadedKey(c: Brush, w: number, h: number): void {
  const rim = cut(w, h, 1.25, 3);
  c.globalAlpha = 1;
  c.fillStyle = '#2b2118';
  c.fill(rim);
  c.lineWidth = 1;
  c.strokeStyle = '#4a3a2a';
  c.stroke(rim);
}

function brassKey(c: Brush, w: number, h: number, active: boolean, hot: boolean): void {
  const rim = cut(w, h, 1.25, 3);
  const key = c.createLinearGradient(0, 1, 0, h - 1);
  key.addColorStop(0, '#ffa528');
  key.addColorStop(.12, '#855019');
  key.addColorStop(.5, hot ? '#713707' : '#492406');
  key.addColorStop(.86, '#2d1303');
  key.addColorStop(1, '#9a530b');
  c.globalAlpha = active ? 1 : .45;
  c.fillStyle = key;
  c.fill(rim);
  c.lineWidth = 1.35;
  c.strokeStyle = metal(c, w, h);
  c.stroke(rim);
  gleam(c, w * .45, 1.5, w * .46);
  if (active) {
    c.lineWidth = .8;
    c.strokeStyle = '#ffdc8642';
    c.stroke(cut(w, h, 3, 2));
    gleam(c, w / 2, h - 1.5, w * .32);
    c.translate(w / 2, h - 3);
    c.fillStyle = '#fff3ac';
    c.fill(new Path2D('M-3 0L0 -2L3 0L0 2Z'));
  }
}

/** The line between two of a selector's keys, along the left of what stands after the first and isn't one itself. */
export const divider = (_: Element, _w: number, h: number): Painted => ({ key: 'switch-divider', shared: true, paint(c) {
  c.fillStyle = '#73503099';
  c.fillRect(0, 6, 1, h - 12);
} });

export function switchKey(element: Element, w: number, h: number): Painted | null {
  const active = element.matches('.active, [aria-pressed=true]');
  const hot = pointerOn(element);
  if (element.hasAttribute('data-g') || element.parentElement?.hasAttribute('data-slide')) return null;
  const divided = !active && !!element.previousElementSibling;
  if (!active && !hot && !divided) return null;
  return { key: 'switch-key-' + active + hot + divided, shared: true, paint(c) {
    c.save();
    if (divided) {
      c.fillStyle = '#73503099';
      c.fillRect(0, 6, 1, h - 12);
    }
    if (active || hot) brassKey(c, w, h, active, hot);
    c.restore();
  } };
}

// A glint travels across the existing surface. Neither the hit box nor
// its contents move. Reversing a hover starts at the current intensity.
const hovering = new WeakMap<Element, { at: number; from: number; to: number }>();
export function highlight(element: Element): number {
  const to = pointerOn(element) && !element.matches(':disabled') ? 1 : 0;
  const slide = hovering.get(element);
  if (!slide && !to) return 0;
  if (reducedMotion()) {
    hovering.delete(element);
    return to;
  }
  const t = now();
  const u = slide ? Math.min(1, (t - slide.at) / (slide.to ? .18 : .14)) : 0;
  const level = !slide ? 0 : u === 1 ? slide.to : slide.from + (slide.to - slide.from) * easeOut(u);
  if (slide?.to !== to) hovering.set(element, { at: t, from: level, to });
  if (level !== to) runsOnTheClock();
  else if (!to) hovering.delete(element);
  return level;
}

export function warmEdge(element: Element): Mark[] {
  const amount = highlight(element);
  if (!amount) return [];
  const round = element.matches('.cc-swatch, .cc-wheel-open');
  return [{ inset: round ? 1 : [1, 3], picture: {
    key: 'warm-' + round + '-' + amount, size: round ? [36, 36] : [120, 36],
    paint(c) {
      c.save();
      c.globalAlpha = amount;
      if (round) {
        c.beginPath();
        c.arc(18, 18, 17, 0, Math.PI * 2);
        c.strokeStyle = '#ffe49a';
        c.lineWidth = 2;
        c.stroke();
        c.clip();
        gleam(c, 8 + amount * 12, 4, 14);
      } else {
        const glow = c.createLinearGradient(0, 0, 0, 36);
        glow.addColorStop(0, '#ffd27530');
        glow.addColorStop(.6, '#ffeaa50b');
        glow.addColorStop(1, '#ffa73340');
        c.fillStyle = glow;
        c.fill(cut(120, 36, 0, 3));
        gleam(c, 16 + 54 * amount, 34, 43);
      }
      c.restore();
    },
  } }];
}

export function bevel(element: Element, w: number, h: number): Painted {
  const lit = element.matches('.primary, .active, .kb-key.on');
  const dark = element.classList.contains('danger');
  const icon = element.closest('.opt-buttons') || element.id === 'btn-guide-close' ? element.id : '';
  return {
    key: 'bevel-' + lit + dark + element.classList.contains('kb-key') + icon, shared: true,
    paint(c) {
      c.save();
      const key = element.classList.contains('kb-key');
      const shape = cut(w, h, 1, Math.min(key ? 3 : 5, h * .17));
      if (icon === 'btn-guide-close') {
        const gold = c.createLinearGradient(0, 0, 0, h);
        gold.addColorStop(0, '#5b3d1d');
        gold.addColorStop(.45, '#261709');
        gold.addColorStop(1, '#120b05');
        c.fillStyle = gold;
        c.fill(shape);
        c.strokeStyle = '#d09b5844';
        c.stroke(cut(w, h, 3, 4));
      }
      c.strokeStyle = metal(c, w, h);
      c.globalAlpha = lit ? 1 : dark ? .79 : .72;
      c.lineWidth = key ? .85 : lit ? 1.45 : 1;
      c.stroke(shape);
      c.clip(shape);
      const lens = c.createLinearGradient(0, 0, 0, h);
      lens.addColorStop(0, key ? '#ffb54129' : '#ffdb9170');
      lens.addColorStop(.18, '#ffe7a809');
      lens.addColorStop(.65, 'transparent');
      lens.addColorStop(1, '#0008');
      c.fillStyle = lens;
      c.fillRect(0, 0, w, h);
      if (icon && icon !== 'btn-guide-close') {
        c.save();
        c.translate(21, h / 2);
        c.strokeStyle = '#ffce78';
        c.lineWidth = 1.7;
        c.globalAlpha = 1;
        c.stroke(new Path2D(icon === 'btn-photo'
          ? 'M-9 -5H-4L-2 -8H3L5 -5H9V7H-9ZM4 1A4 4 0 1 1 -4 1A4 4 0 1 1 4 1Z'
          : 'M-8 -2V-8H-2M2 -8H8V-2M8 2V8H2M-2 8H-8V2M-8 -8L-3 -3M8 -8L3 -3M8 8L3 3M-8 8L-3 3'));
        c.restore();
      }
      if (lit && !key) {
        gleam(c, w * .34, 1, w * .47);
        gleam(c, w * .7, h - 1, w * .27);
      }
      c.restore();
    },
  };
}

/** Time spent in a frame part, `top` px down its row. The label and the unclamped figure remain live text. */
export function costMeter(share: number, top: number): Mark {
  const fill = Math.max(0, Math.min(100, Math.round(share)));
  return {
    inset: [top, 102, 'auto', 'auto'],
    bar: { width: 110, height: 10, fill: 'transparent' },
    picture: { key: 'frame-share-' + fill, size: [110, 10], shared: true, paint(c) {
      c.save();
      c.fillStyle = '#070402';
      c.strokeStyle = '#5f411e';
      c.beginPath();
      c.roundRect(.5, .5, 109, 9, 4);
      c.fill();
      c.stroke();
      if (!fill) { c.restore(); return; }
      const fire = c.createLinearGradient(0, 2, 0, 8);
      fire.addColorStop(0, '#ffb031');
      fire.addColorStop(.45, '#fffac2');
      fire.addColorStop(1, '#ed7703');
      c.fillStyle = fire;
      c.shadowBlur = 6;
      c.shadowColor = '#ff7700';
      c.beginPath();
      c.roundRect(2, 2, 1.06 * fill, 6, 3);
      c.fill();
      c.restore();
    } },
  };
}

export function diagramRule(element: Element, w: number, h: number): Painted {
  const left = element.textContent === 'Mouse' ? 78 : 111;
  return { key: 'diagram-' + left, shared: true, paint(c) {
    const line = c.createLinearGradient(left, 0, w, 0);
    line.addColorStop(0, '#8e6229');
    line.addColorStop(.48, '#fbd286');
    line.addColorStop(1, '#50311633');
    c.fillStyle = line;
    c.fillRect(left, Math.floor(h / 2) - 1, w - left, 1);
  } };
}

// The callouts live in the layout. Keep their leaders at the same height
// while the mouse body holds its aspect as the column narrows.
export function mouseInlay(_: Element, w: number, h: number): Painted {
  return { key: 'mouse-inlay', shared: true, paint(c) {
    c.save();
    c.translate(w / 2, 0);
    const scale = h / 170;
    c.scale(scale, scale);
    const end = w / scale * (84 / 460) - 9;
    const shell = new Path2D('M0 6C-38 6 -52 31 -52 66V110Q-52 164 0 164Q52 164 52 110V66C52 31 38 6 0 6Z');
    const light = c.createRadialGradient(-17, 32, 2, 0, 68, 97);
    light.addColorStop(0, '#4a3520');
    light.addColorStop(.55, '#1b130d');
    light.addColorStop(1, '#070504');
    c.fillStyle = light;
    c.shadowBlur = 10;
    c.shadowColor = '#000';
    c.fill(shell);
    c.shadowBlur = 0;
    const edge = c.createLinearGradient(-52, 0, 52, 46);
    edge.addColorStop(0, '#fcca68');
    edge.addColorStop(.42, '#704018');
    edge.addColorStop(.64, '#ffdb90');
    edge.addColorStop(1, '#875323');
    c.strokeStyle = edge;
    c.lineWidth = 1.5;
    c.stroke(shell);
    c.strokeStyle = '#040302';
    c.lineWidth = 3;
    c.stroke(new Path2D('M0 7V94'));
    c.fillStyle = '#080503';
    c.beginPath();
    c.roundRect(-9, 23, 18, 35, 8);
    c.fill();
    c.strokeStyle = '#9a6325';
    c.lineWidth = 1;
    c.stroke();
    const wheel = c.createLinearGradient(-6, 0, 6, 0);
    wheel.addColorStop(0, '#50290a');
    wheel.addColorStop(.55, '#ffda84');
    wheel.addColorStop(1, '#754109');
    c.fillStyle = wheel;
    for (let y = 27; y < 54; y += 4) c.fillRect(-6, y, 12, 3);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      c.translate(0, 141);
      c.rotate(-.59);
      c.globalAlpha = .69;
      fern(c, 34);
      c.restore();
    }
    const lead = (x: number, y: number, to: number, row: number) => {
      c.strokeStyle = '#b88841';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(to * .68, row);
      c.lineTo(to, row);
      c.stroke();
      c.shadowBlur = 7;
      c.shadowColor = '#ff9805';
      c.fillStyle = '#ffdf87';
      c.beginPath();
      c.arc(x, y, 2.7, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
    };
    lead(-47, 50, -end, 42);
    lead(47, 50, end, 42);
    lead(6, 51, end, 100);
    lead(-50, 114, -end, 130);
    c.restore();
  } };
}

export function ruleLine(_: Element, w: number, h: number): Painted {
  return { key: 'pause-rule', shared: true, paint(c) { engraving(c, w, h / 2); } };
}

export function sprigs(_: Element, w: number, h: number): Painted | null {
  if (h > 62 || w < 360 + h * 6.6) return null;
  return titleSprigs(w, h, h * 2.42);
}

/** The same fronds around steel titles with different aspect ratios. */
export function titleSprigs(w: number, h: number, offset: number): Painted {
  return { key: 'pause-sprigs-' + offset, shared: true, paint(c) {
    for (const side of [-1, 1]) {
      c.save();
      c.translate(w / 2 + side * offset, h * .67);
      c.scale(side * h / 60, h / 60);
      c.rotate(-.44);
      fern(c, 47);
      c.globalAlpha = .66;
      c.rotate(.48);
      fern(c, 32);
      c.restore();
    }
  } };
}

export const spine: Mark = {
  inset: [4, 'auto', 4, '50%'],
  picture: { key: 'pause-spine', size: [8, 128], shared: true, paint(c) {
    const line = c.createLinearGradient(0, 0, 0, 128);
    line.addColorStop(0, 'transparent');
    line.addColorStop(.5, '#986234');
    line.addColorStop(1, 'transparent');
    c.fillStyle = line;
    c.fillRect(3, 0, 1, 128);
    c.fillStyle = '#ffce73';
    c.fill(new Path2D('M0 64L4 62.4L8 64L4 65.6Z'));
  } },
};

export function cabochon(): Painted {
  return { key: 'pause-jewel', size: [32, 32], shared: true, paint(c) {
    c.save();
    const glass = c.createRadialGradient(11, 7, 0, 16, 16, 17);
    glass.addColorStop(0, '#fffbea9a');
    glass.addColorStop(.43, '#fff1');
    glass.addColorStop(.75, '#14040027');
    glass.addColorStop(.91, '#1106008c');
    glass.addColorStop(1, '#ffdda4ac');
    c.fillStyle = glass;
    c.beginPath();
    c.arc(16, 16, 16, 0, 2 * Math.PI);
    c.fill();
    c.restore();
  } };
}

const emblems: Record<string, string> = {
  furniture: 'M-11 -4V-12Q0 -19 11 -12V-4L8 1H-8ZM0 -12L-3 -8 0 -4 3 -8ZM-15 -3H-11L-9 4H9L11 -3H15V2H13V11H11V15H8L7 11H-7L-8 15H-11V11H-13V2H-15ZM-9 7V8H9V7Z',
  curios: 'M-8 -15H8V-12H5V-7C6 -4 13 -3 12 5Q11 10 6 12L8 15H-8L-6 12Q-11 10 -12 5C-13 -3 -6 -4 -5 -7V-12H-8ZM-4 -8V-6H4V-8ZM0 -4L-5 3 0 10 5 3ZM-9 2V4H-6V2ZM9 2V4H6V2Z',
  finishes: 'M-14 -15H-7L-6 -9L-4 -15H4V-11L6 -15H14V-5H-14ZM-14 -3H14V2Q14 5 11 5H4L3 14Q0 18 -3 14L-4 5H-11Q-14 5 -14 2ZM-10 0V2H10V0ZM-1 11V13H1V11Z',
  plans: 'M-15 -13H15V13H-15ZM-12 -10V-1H-4V2H-12V10H3V6H6V10H12V-2H5V-5H12V-10H-3V-5H-6V-10Z',
  foes: 'M-17 -16L-8 -11Q0 -15 8 -11L17 -16L14 -5L11 6L6 9L4 15H-4L-6 9L-11 6L-14 -5ZM-11 -5L-4 -3L-3 1L-9 0ZM11 -5L4 -3L3 1L9 0ZM0 2L-3 6H3Z',
  bosses: 'M-16 -11L-8 -4L0 -15L8 -4L16 -11L12 7H-12ZM-11 10H11V13H-11ZM0 -6L-3 0L0 4L3 0Z',
  heroes: 'M0 -16L14 -11V-2Q13 9 0 16Q-13 9 -14 -2V-11ZM0 -13L-11 -9V-2Q-10 6 0 12ZM3 -6L8 -4L3 4Z',
  tips: 'M-14 -12Q-5 -13 0 -9Q5 -13 14 -12V10Q6 9 0 13Q-6 9 -14 10ZM-11 -9V7L-2 9V-7ZM11 -9V7L2 9V-7Z',
};

const guideLight: Record<string, string> = {
  furniture: '#d08439', curios: '#4bbcb1', finishes: '#cb5854', plans: '#669beb',
  foes: '#e36e28', bosses: '#ee3944', tips: '#8abc54', heroes: '#42adf4',
};

function doorName(element: Element): string {
  return element.getAttribute('data-guide-open') ?? element.getAttribute('data-page')!;
}

function litDoor(element: Element): boolean {
  return pointerOn(element) || element.matches(':focus-visible');
}

export function guideDoor(element: Element, w: number, h: number, large: boolean): Painted {
  const name = doorName(element);
  const hot = litDoor(element);
  return { key: 'guide-door-' + name + large + hot, shared: true, paint(c) {
    c.save();
    const x = large ? 58 : 34;
    const glow = c.createRadialGradient(x, h / 2, 0, x, h / 2, large ? 165 : 88);
    glow.addColorStop(0, guideLight[name] + (hot ? 'bc' : '56'));
    glow.addColorStop(1, 'transparent');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = metal(c, w, h);
    c.globalAlpha = hot ? 1 : .65;
    c.lineWidth = hot ? 2 : 1;
    c.stroke(cut(w, h, 1, 7));
    c.globalAlpha = 1;
    if (hot) {
      gleam(c, w * .36, 2, w * .35);
      gleam(c, w * .68, h - 2, w * .28);
    }
    c.translate(w - (hot ? 12 : 17), h / 2);
    c.strokeStyle = hot ? '#fff2bc' : '#db9d52';
    c.lineWidth = 1.7;
    c.stroke(new Path2D('M-3 -5L2 0L-3 5'));
    c.restore();
  } };
}

// Reverse where the pointer left off. Only the seal changes during the
// transition, in a single small atlas slot. The panel sleeps at both ends.
const seals = new WeakMap<Element, { from: number; to: number; at: number }>();
function lift(element: Element): number {
  const goal = litDoor(element) ? 1 : 0;
  const motion = seals.get(element);
  if (reducedMotion()) {
    seals.delete(element);
    return goal;
  }
  if (!motion && !goal) return 0;
  const t = now();
  const value = motion ? motion.from + (motion.to - motion.from)
    * easeOut(Math.min(1, (t - motion.at) / (motion.to ? .32 : .21))) : 0;
  if (motion?.to !== goal) seals.set(element, { from: value, to: goal, at: t });
  if (value !== goal) runsOnTheClock();
  else if (!goal) seals.delete(element);
  return value;
}

export function guideSeal(element: Element, large: boolean): Mark[] {
  const box = drawnAt(element);
  if (!box || box.h < 4) return [];
  const h = box.h / uiScales.ui;
  const side = large ? 106 : Math.min(58, h - 2);
  const x = large ? 58 : 34;
  const name = doorName(element);
  const amount = lift(element);
  const size = Math.round(side * (.89 + .11 * amount));
  const top = (h - size) / 2 - 1 - amount * (large ? 4 : 1);
  return [{
    inset: [top, 'auto', 'auto', x - size / 2 - 1],
    bar: { width: size, height: size, fill: 'transparent' },
    picture: { key: 'seal-' + name + '-' + amount, size: [106, 106], paint(c) {
      c.save();
      c.translate(53, 53);
      const gold = c.createLinearGradient(0, -42, 0, 42);
      gold.addColorStop(0, '#ffefb6');
      gold.addColorStop(.4, '#d49953');
      gold.addColorStop(.63, '#a76222');
      gold.addColorStop(1, '#ffdc83');
      c.save();
      c.rotate(-amount * Math.PI / 4);
      c.strokeStyle = gold;
      c.globalAlpha = .68 + amount * .32;
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(0, 0, 40, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 24; i++) {
        c.rotate(Math.PI / 12);
        c.fillStyle = i % 6 ? gold : '#ffe6a1';
        c.fillRect(-.9, 39, 1.8, i % 6 ? 4 : 9);
      }
      c.rotate(Math.PI / 4);
      c.translate(-29, -29);
      c.stroke(cut(58, 58, 0, 9));
      c.restore();
      const light = c.createRadialGradient(0, 0, 0, 0, 0, 38);
      light.addColorStop(0, guideLight[name]);
      light.addColorStop(1, 'transparent');
      c.globalAlpha = amount * .85;
      c.fillStyle = light;
      c.fillRect(-38, -38, 76, 76);
      c.globalAlpha = 1;
      const scale = 1.46 + amount * .13;
      c.scale(scale, scale);
      const emblem = new Path2D(emblems[name]);
      c.shadowColor = '#240902';
      c.shadowBlur = 5;
      c.shadowOffsetY = 3;
      c.fillStyle = gold;
      c.fill(emblem, 'evenodd');
      c.shadowBlur = c.shadowOffsetY = 0;
      c.strokeStyle = '#ffe2a1';
      c.lineWidth = .58;
      c.stroke(emblem);
      c.globalAlpha = .55 * amount;
      c.fillStyle = '#ffedab';
      c.fill(emblem, 'evenodd');
      // A passing reflection on the raised gold, clipped to the insignia.
      if (amount > 0 && amount < 1) {
        c.clip(emblem, 'evenodd');
        const edge = amount * 64 - 32;
        const shine = c.createLinearGradient(edge - 7, -3, edge + 7, 3);
        shine.addColorStop(0, 'transparent');
        shine.addColorStop(.5, '#fff7ce');
        shine.addColorStop(1, 'transparent');
        c.globalAlpha = .9;
        c.fillStyle = shine;
        c.fillRect(-18, -18, 36, 36);
      }
      c.restore();
    } },
  }];
}
