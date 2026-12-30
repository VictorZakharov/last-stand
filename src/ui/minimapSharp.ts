// What every minimap's painter shares and none of the fight's modules: how many pixels a kept picture is painted at to
// stay sharp as it's turned, and a gate's mark. Apart from the battleground's (minimapArena.ts, which reads the live
// props) so the village's plan can be painted by a worker (villageSheet.worker.ts).
import { tone } from './minimapPropKit';

/** a cached canvas painted at this many pixels a pixel of the screen it's drawn on, as it's turned */
const SHARP = 1.5;
/** the most pixels across a cached canvas is painted at (9 MB), and the steps its size is taken in (a size a little
 *  off the warm-up's guess paints nothing again) */
export const MOST_PX = 1536;
const PX_STEP = 256;

/** the gate's dark mouth's radius (px of the minimap's 200) */
export const GATE_MOUTH = 4.6;

/** A gate: its portal's colour glowing round it, a dark mouth ringed in the colour, a bright core (the village's
 *  portals' too, `villageMinimap.ts`). */
export function gateMark(c: CanvasRenderingContext2D, x: number, z: number, colour: string): void {
  const glow = c.createRadialGradient(x, z, 0, x, z, 11);
  glow.addColorStop(0, tone(colour, 1, 0.55));
  glow.addColorStop(1, tone(colour, 1, 0));
  c.fillStyle = glow;
  c.fillRect(x - 11, z - 11, 22, 22);
  c.fillStyle = 'rgba(6,4,10,.9)';
  c.beginPath();
  c.arc(x, z, GATE_MOUTH, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = colour;
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(x, z, 3.6, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = tone(colour, 1.6);
  c.beginPath();
  c.arc(x, z, 1.5, 0, Math.PI * 2);
  c.fill();
}

/** How many pixels across a cache `width` units wide is painted at, to stay sharp drawn on `c` as it stands: the
 *  screen's pixels a unit there (its transform's scale) times `SHARP`, rounded up to a `PX_STEP`, at most `MOST_PX`.
 *  Painted at twice the minimap's units whatever the screen, a screen at twice the pixels stretched it 1.3 times
 *  and turned it, and the props blurred. */
export function sharpPixels(c: CanvasRenderingContext2D, width: number): number {
  return Math.min(MOST_PX, stepped(sharpWanted(c, width)));
}

/** How many pixels across a cache `width` units wide would be painted at on `c` as it stands, uncapped. */
export function sharpWanted(c: CanvasRenderingContext2D, width: number): number {
  const turned = c.getTransform();
  return width * Math.hypot(turned.a, turned.b) * SHARP;
}

/** `px` rounded up to a `PX_STEP`, one at least. */
export const stepped = (px: number): number => Math.max(PX_STEP, Math.ceil(px / PX_STEP) * PX_STEP);

/** Whether a cache `px` across is as large as one is painted (`MOST_PX`). */
export const atMostPixels = (px: number): boolean => px > MOST_PX;
