// The gold catch between the skills and the draught opens the skill book.
import { Panel } from './kit/panel';
import { pressable, type PressState } from './kit/press';
import { HIGHLIGHT, alpha } from './kit/theme';
import { ease, keyframed, now, reducedMotion } from './kit/motion';
import type { PanelStyle } from '../engine/ui';
import { BAR_TALL, ORB, SLOT_FRAME, SLOT_GAP } from './barPieces.ts';
import { TOGGLE } from './barMeter';
import { cachedId } from './domCache';

/** The chevron drawn: its panel, its beckoning glow, its arrow, and its room in the row after the keys. */
export interface Toggle { panel: Panel; glow: Panel; arrow: Panel; room: Panel }

const CHEVRON = { w: 26, h: 24 };
const TOP = (ORB - BAR_TALL) / 2 + 6;
const BECKON = { period: 1.8, least: 0.1, still: 0.7 };

/** A raised arrow with two bevels, casting a short shadow into the socket.
 *  The light stays above when the arrow turns down. */
function paintChevron(color: string, down: boolean) {
  return (c: CanvasRenderingContext2D, scale: number): void => {
    c.save();
    c.translate(CHEVRON.w / 2, CHEVRON.h / 2);
    const halo = c.createRadialGradient(0, 0, 1, 0, 0, 12);
    halo.addColorStop(0, '#ffad3066');
    halo.addColorStop(1, '#ffa62900');
    c.fillStyle = halo;
    c.fillRect(-12, -12, 24, 24);
    c.scale(1, down ? -1 : 1);
    const arrow = new Path2D('M-10 5L0 -6L10 5H5L0 0L-5 5Z');
    const edge = c.createLinearGradient(0, down ? 5 : -6, 0, down ? -6 : 5);
    edge.addColorStop(0, '#fffef2');
    edge.addColorStop(0.55, color);
    edge.addColorStop(1, '#dda04d');
    c.shadowBlur = 2.5 * scale;
    c.shadowOffsetY = 2 * scale;
    c.shadowColor = '#090300';
    c.fillStyle = edge;
    c.fill(arrow);
    c.shadowColor = 'transparent';
    c.fillStyle = down ? '#fff6c5' : '#bc691c';
    c.fill(new Path2D('M-10 5L0 -2L10 5H5L0 0L-5 5Z'));
    c.strokeStyle = '#fff7db';
    c.lineWidth = 0.9;
    c.stroke(new Path2D('M-9 4.5L0 -5.5L9 4.5'));
    c.restore();
  };
}

/** Keep the full hit area around the clasp. */
export function makeToggle(row: Panel, room: Panel): Toggle {
  const page = document.getElementById('bb-toggle');
  const panel = new Panel(row, {
    position: 'absolute', inset: [TOP, 0, 'auto', 'auto'],
    width: TOGGLE.width, height: BAR_TALL, alignItems: 'center', justify: 'center',
  });
  // The socket is sculpted into the rail. Only the arrow and its light sit above.
  const between: PanelStyle = { position: 'absolute', inset: 8 };
  const lit = new Panel(panel, between, { fill: TOGGLE_HOVER, opacity: 0, radius: 15 });
  const glow = new Panel(panel, between, {
    radius: 15, shadow: { blur: 9, color: alpha(HIGHLIGHT, 0.45) }, opacity: 0,
  });
  const arrow = new Panel(panel, { width: CHEVRON.w, height: CHEVRON.h });
  if (page instanceof HTMLButtonElement) {
    const shows = (state: PressState): void => {
      lit.look({ opacity: state === 'none' ? 0 : 1 });
    };
    pressable({ panel, mirror: page, shows });
  }
  panel.show(false);
  // (its arrow painted ahead of the bag's opening: `followToggle`)
  panel.paintedUnshown(true);
  room.show(false);
  return { panel, glow, arrow, room };
}

/** the light on the chevron's metal under the mouse (`filter: brightness(1.3)`) */
const TOGGLE_HOVER = 'rgba(255, 226, 180, .09)';

/** The chevron brought up to the page's: shown with the bag open, `right` from the row's right edge (the energy's
 *  side's width), its arrow down with the book open, its glow beckoning while the book is shut. */
export function followToggle(toggle: Toggle, bag: boolean, clasp: number, right: number): void {
  const extra = TOGGLE.width * clasp;
  toggle.room.show(extra > 0);
  toggle.room.style({ width: extra });
  // Let the socket open before the arrow emerges. Keep its hit box inside the moving rails.
  const reveal = Math.max(0, Math.min(1, (clasp - 0.38) / 0.52));
  toggle.panel.show(reveal > 0);
  toggle.panel.look({ opacity: reveal, keepsTexts: true, hits: bag && reveal > 0 });
  toggle.panel.style({ width: extra, inset: [TOP, right + SLOT_FRAME + SLOT_GAP / 2, 'auto', 'auto'] });
  toggle.arrow.style({ width: CHEVRON.w * clasp });
  // (with the bag shut its arrow is painted once, ahead: the bag's opening painted it)
  if (!bag && toggle.arrow.said) return;
  const open = bag && !!cachedId('hud')?.classList.contains('book-open');
  const color = open ? '#ffdfa4' : '#fff4cb';
  toggle.arrow.picture(`chevron${color}${open ? 'down' : 'up'}`, CHEVRON.w, CHEVRON.h, paintChevron(color, open));
  if (!bag) return;
  const phase = (now() / BECKON.period) % 2;
  const swing = keyframed([[0, 0], [1, 1]], phase < 1 ? phase : 2 - phase, ease);
  const beckon = reducedMotion() ? BECKON.still : BECKON.least + (1 - BECKON.least) * swing;
  toggle.glow.look({ opacity: open ? 0 : beckon });
}
