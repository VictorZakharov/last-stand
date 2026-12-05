// The bottom bar's gold frames painted with the canvas (beside `barArt.ts`, its ornaments): the health's and the
// energy's pills' bevelled rims and the filigree at the skill bar's corners. Procedural and our own, painted once a
// size and scale in px of the art, shared by every panel showing them (`picture(..., true)`).
import { GOLD_LINE, gold, goldStroke, stud } from './barArt';

type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** how far a pill's rim reaches past its box each side (px of the HUD) */
export const PILL_RIM = 4;
/** a corner's filigree: its box, and how far it reaches past the tray's corner */
export const CORNER = { size: 30, out: 7 };

/** A pill's outline, `w` by `h` from `x`, `y`, its ends round. */
function pill(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  c.roundRect(x, y, w, h, h / 2);
}

/** A pill's rim, its box `w` by `h` the bar's with `PILL_RIM` round it: a dark line, a band of gold lit from the
 *  top, a dark lip inside it over the bar's own edge, a gleam along its top, a stud at each end. */
export function paintPillRim(w: number, h: number): Paint {
  return (c) => {
    const r = PILL_RIM;
    c.beginPath();
    pill(c, 0.5, 0.5, w - 1, h - 1);
    pill(c, r + 0.5, r + 0.5, w - r * 2 - 1, h - r * 2 - 1);
    c.fillStyle = GOLD_LINE;
    c.fill('evenodd');
    c.beginPath();
    pill(c, 1.5, 1.5, w - 3, h - 3);
    pill(c, r, r, w - r * 2, h - r * 2);
    c.fillStyle = gold(c, 0, 0, 0, h);
    c.fill('evenodd');
    // (the bevel's light along its upper edge)
    c.beginPath();
    c.moveTo(h / 2, 2.2);
    c.lineTo(w - h / 2, 2.2);
    c.lineWidth = 0.9;
    c.strokeStyle = 'rgba(255, 246, 214, .8)';
    c.stroke();
    // (the dark lip inside it)
    c.beginPath();
    pill(c, r + 0.5, r + 0.5, w - r * 2 - 1, h - r * 2 - 1);
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(20, 10, 2, .9)';
    c.stroke();
  };
}

/** The bar's gloss over a fill, `w` by `h`: a light band along its top half, as glass over it catches the light. */
export function paintGloss(w: number, h: number): Paint {
  return (c) => {
    const band = c.createLinearGradient(0, 0, 0, h * 0.55);
    band.addColorStop(0, 'rgba(255,255,255,.34)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    c.beginPath();
    c.roundRect(h * 0.25, 1.5, w - h * 0.5, h * 0.45, h * 0.22);
    c.fillStyle = band;
    c.fill();
  };
}

/** A corner's filigree, `CORNER.size` square, its corner at the top left (turned for the others, `turns` quarter
 *  turns clockwise): a gold angle along the two edges, a scroll curling in from each, a stud at the point. */
export function paintCorner(turns: number): Paint {
  return (c) => {
    const s = CORNER.size;
    c.translate(s / 2, s / 2);
    c.rotate((turns * Math.PI) / 2);
    c.translate(-s / 2, -s / 2);
    const o = CORNER.out;
    goldStroke(c, () => {
      c.beginPath();
      c.moveTo(o + 2, s - 4);
      c.lineTo(o + 2, o + 6);
      c.quadraticCurveTo(o + 2, o + 2, o + 6, o + 2);
      c.lineTo(s - 4, o + 2);
    }, 2.6, 0, 0, s, s);
    for (const flip of [false, true]) {
      goldStroke(c, () => {
        c.beginPath();
        const point = (x: number, y: number): [number, number] => (flip ? [y, x] : [x, y]);
        c.moveTo(...point(o + 2, o + 14));
        c.bezierCurveTo(...point(o - 3, o + 14), ...point(o - 5, o + 6), ...point(o - 1, o + 3));
        c.moveTo(...point(o + 8, o + 8));
        c.bezierCurveTo(...point(o + 14, o + 8), ...point(o + 15, o + 14), ...point(o + 11, o + 15));
      }, 1.5, 0, 0, s, s);
    }
    stud(c, o + 2, o + 2, 3.6);
  };
}
