// The strike a weapon is held ready for, at the aim (from the owner: "which kind of strike we are landing, how strong and
// from which direction"): a ring filling both ways round from the side the blow comes from, closed and gold at its
// strongest, and an arrowhead on that side pointing the way it goes; a poke's is four points closing on the middle. Held on,
// a second ring closes round it, and shut, the whole mark burns: a Power Strike. (With no Energy for one, or before it has
// recharged, the second ring never starts.)
import type { Strike } from '../combat/heldStrikes';
import { heldStrike } from './chargeMark';
import { onFrame, Panel } from './kit/panel';
import { uiScales } from './scale';

/** the mark's box, its ring's radius and its lines' widths (px) */
const SIZE = 124, RADIUS = 34, LINE = 5, UNDER = 2;
/** the arrowhead's middle out from the ring's, and its half width, at its least and its strongest (px) */
const HEAD = { out: 50, from: 8.5, to: 12 };
const INK = '#fff0d2', FULL = '#ffc04a', POWER = '#ff7a2a', FAINT = 'rgba(255,240,210,.25)', EDGE = 'rgba(10,8,6,.75)';
/** painted again as its strength passes one of these steps */
const STEPS = 40, TURN = Math.PI / 12;
/** the second ring's radius and width (px) */
const OUTER = 43, OUTER_LINE = 4;
/** the way out from the middle to the side each blow comes from (rad, clockwise from the right) */
const FROM: Record<Strike, number> = { right: 0, under: Math.PI / 2, poke: Math.PI / 2, left: Math.PI, overhead: -Math.PI / 2 };

/** A head on the side `way`, pointing in at the middle. */
function head(c: CanvasRenderingContext2D, way: number, out: number, half: number, ink: string): void {
  c.save();
  c.translate(SIZE / 2, SIZE / 2);
  c.rotate(way);
  c.beginPath();
  c.moveTo(out - half * 0.8, 0);
  c.lineTo(out + half * 0.7, -half);
  c.lineTo(out + half * 0.3, 0);
  c.lineTo(out + half * 0.7, half);
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = 3;
  c.strokeStyle = EDGE;
  c.stroke();
  c.fillStyle = ink;
  c.fill();
  c.restore();
}

function paintMark(strike: Strike, share: number, peak: number, from?: number) {
  return (c: CanvasRenderingContext2D): void => {
    const middle = SIZE / 2, way = from ?? FROM[strike], ink = peak >= 1 ? POWER : share >= 1 ? FULL : INK;
    const arc = (half: number, width: number, colour: string) => {
      c.lineWidth = width;
      c.strokeStyle = colour;
      c.beginPath();
      c.arc(middle, middle, RADIUS, way - half, way + half);
      c.stroke();
    };
    arc(Math.PI, UNDER, FAINT);
    // (a little of it from the first, so the side is read at once)
    const half = (0.12 + 0.88 * share) * Math.PI;
    arc(half, LINE + 2.5, EDGE);
    arc(half, LINE, ink);
    if (peak > 0) {
      for (const [width, colour] of [[OUTER_LINE + 2.5, EDGE], [OUTER_LINE, POWER]] as const) {
        c.lineWidth = width;
        c.strokeStyle = colour;
        c.beginPath();
        c.arc(middle, middle, OUTER, way - peak * Math.PI, way + peak * Math.PI);
        c.stroke();
      }
    }
    const wide = HEAD.from + (HEAD.to - HEAD.from) * share;
    if (strike === 'poke' && from === undefined) for (let i = 0; i < 4; i++) head(c, Math.PI * (0.25 + i / 2), 22 - 5 * share, wide * 0.55, ink);
    else head(c, way, HEAD.out, wide, ink);
  };
}

let mark: { room: Panel; panel: Panel } | null = null;

function follow(): void {
  const { strike, share, peak, at, from } = heldStrike;
  if (!strike) { mark?.room.show(false); return; }
  if (!mark) {
    const room = new Panel(null, { position: 'absolute', inset: 0, alignItems: 'center', justify: 'center' });
    mark = { room, panel: new Panel(room, { width: SIZE, height: SIZE }) };
  }
  mark.room.show(true);
  const scale = uiScales.hud;
  mark.panel.style(at
    ? { position: 'absolute', width: SIZE, height: SIZE, inset: [at.y / scale - SIZE / 2, 'auto', 'auto', at.x / scale - SIZE / 2] }
    : { width: SIZE, height: SIZE });
  const step = Math.floor(share * STEPS) / STEPS, further = Math.floor(peak * STEPS) / STEPS;
  // (turned by steps: a picture a degree would paint it anew all the way round)
  const turn = from === undefined ? undefined : Math.round(from / TURN) * TURN;
  mark.panel.picture(`strike ${turn?.toFixed(2) ?? strike} ${step} ${further}`, SIZE, SIZE, paintMark(strike, step, further, turn));
}

/** The mark drawn by the engine from now on. */
export function drawStrikeMark(): void {
  onFrame(follow);
}
