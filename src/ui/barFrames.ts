// The bottom bar's pills painted with the canvas (beside `barArt.ts`, its ornaments, and `barMetal.ts`, its frame):
// the glass over the health's and the energy's fills (their frame is the housing's band, `barMetal.ts`: a gold rim
// of the pill's own inside it read as two rails a hair apart). Procedural and our own, painted
// once a size and scale in px of the art, shared by every panel showing them (`picture(..., true)`).

type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** Which end of a pill runs flat into the skill bar's frame (the other is round, under its orb): the health's right
 *  end, the energy's left, or neither (touch: both ends round). */
export type FlatEnd = 'left' | 'right' | null;

/** A pill's outline `w` by `h` from `x`, `y`, round at its ends but for a `flat` one, which runs `past` further (off
 *  the picture, so no line closes it there). */
function pill(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, flat: FlatEnd,
  past: number): void {
  const r = h / 2;
  if (flat === 'right') c.roundRect(x, y, w + past, h, [r, 0, 0, r]);
  else if (flat === 'left') c.roundRect(x - past, y, w + past, h, [0, r, r, 0]);
  else c.roundRect(x, y, w, h, r);
}

/** The picture's own box cut out, so a `flat` end's outline run past it paints nothing there. */
function inBox(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
}

/** The glass over a bar's fill and its well, `w` by `h`: a light band along its upper half and a shade along its
 *  foot, both running to a `flat` end's edge and stopping short of a round one. */
export function paintGloss(w: number, h: number, flat: FlatEnd): Paint {
  return (c) => {
    inBox(c, w, h);
    // (inside the bar's own round end: its panel cuts its pictures to a box, not to its corners)
    c.beginPath();
    pill(c, 0, 0, w, h, flat, h);
    c.clip();
    const short = h * 0.25;
    const from = flat === 'left' ? -h : short;
    const to = flat === 'right' ? w + h : w - short;
    const band = c.createLinearGradient(0, 0, 0, h * 0.5);
    band.addColorStop(0, 'rgba(255,255,255,.3)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    c.beginPath();
    c.roundRect(from, 1.5, to - from, h * 0.42, h * 0.21);
    c.fillStyle = band;
    c.fill();
    const foot = c.createLinearGradient(0, h * 0.55, 0, h);
    foot.addColorStop(0, 'rgba(0,0,0,0)');
    foot.addColorStop(1, 'rgba(0,0,0,.42)');
    c.fillStyle = foot;
    c.fillRect(0, h * 0.55, w, h * 0.45);
  };
}
