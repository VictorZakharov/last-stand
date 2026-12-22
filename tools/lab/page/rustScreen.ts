// `lab rustcheck`'s check of what's drawn over the scene at a Resolution under the screen's: the engine's canvas
// keeps the screen's pixels, the scene alone drawn at the share and graded up onto it, so a label (and the outline
// and the panels, drawn after it in the same pass) stays as sharp as at full pixels. From play, the pause menu and
// the performance overlay at 25%: "I thought 25% applies to scene only, no UI": sized to the scene, the canvas
// drew them at a quarter's pixels each way, blurred. Read off the page's picture: a label of narrow stripes, pure
// magenta and black at the screen's own pixels, and the same pixels with the scene at a quarter. The canary
// (`rust.screenCanvas=0`) sizes the canvas to the scene again and must blur it, the label still where it was.
import type { Lab } from './lab';
import { changedShare, type Checked, failed, passed, pictureIn } from './rustPixels';
import { Label, ORDER } from '../../../src/ui/overlay/layer';
import { outline } from '../../../src/ui/overlay/outline';
import { setResolutionShare } from '../../../src/core/renderer';
import { drawnWhole } from './gpuTurns';
import { drawNow } from './light';
import { shareNow } from './sceneShare';
import { TUNE } from '../../../src/engine/bridge';
import { engineCanvas } from '../../../src/engine';

/** the striped label's size (px of its art) */
const SIZE = { w: 120, h: 40 };
/** the label's middle read (css px) */
const MIDDLE = { w: 24, h: 12 };
/** the Resolution the check draws the scene at: the setting's least */
const SHARE = 0.25;
/** the stripes' width (px of its art): the art is scaled by the UI's scale, so a stripe's edge pixels blend at any
 *  scale but a whole one; two px leave its middle pure */
const STRIPE = 2;
/** the least share of the label's middle pure (magenta or black) at full pixels: at 1920 by 1080, 0.46 with stripes
 *  one px wide, which the scale blends */
const PURE_LEAST = 0.3;
/** the share of the label's middle the scene at a quarter must leave as at full pixels, and the most the canary may */
const KEPT_LEAST = 0.9;
const CANARY_MOST = 0.5;
/** how far the label's middle is over grey on the mean (of 255: its magenta over its green), or the label isn't
 *  there: half of it magenta, it reads some 127, and the scene behind it 20 at most */
const THERE_LEAST = 60;
/** the frames a change is given to show */
const FRAMES = 3;

/** A label of stripes, magenta and black in turn, shown in the middle of the page. */
function stripedLabel(): Label {
  const label = new Label(ORDER.marker);
  label.show({ w: SIZE.w, h: SIZE.h, paint: (context) => {
    context.fillStyle = '#000000';
    context.fillRect(0, 0, SIZE.w, SIZE.h);
    context.fillStyle = '#ff00ff';
    for (let x = 0; x < SIZE.w; x += STRIPE * 2) context.fillRect(x, 0, STRIPE, SIZE.h);
  } });
  label.ax = 0.5;
  label.ay = 0.5;
  label.x = innerWidth / 2;
  label.y = innerHeight / 2;
  label.shown = true;
  return label;
}

/** Whether a pixel is pure magenta or pure black (a stripe drawn at the screen's own pixels). */
function pure(data: Uint8ClampedArray, at: number): boolean {
  const red = data[at];
  const green = data[at + 1];
  const blue = data[at + 2];
  const magenta = red > 200 && blue > 200 && green < 60;
  const black = red < 40 && green < 40 && blue < 40;
  return magenta || black;
}

/** The share of a picture's pixels that are pure. */
function pureShare(data: Uint8ClampedArray): number {
  let count = 0;
  for (let at = 0; at < data.length; at += 4) {
    if (pure(data, at)) count++;
  }
  return count / Math.max(1, data.length / 4);
}

/** How far a picture is over grey towards magenta, on the mean (of 255). */
function magentaOver(data: Uint8ClampedArray): number {
  let over = 0;
  for (let at = 0; at < data.length; at += 4) over += (data[at] + data[at + 2]) / 2 - data[at + 1];
  return over / Math.max(1, data.length / 4);
}

/** The label's middle, a few frames on, once the frame draws whole (a canvas of another size asks for pipelines). */
async function middlePicture(lab: Lab, label: string): Promise<Uint8ClampedArray> {
  await lab.step(FRAMES);
  await drawnWhole(() => drawNow(lab));
  // (its middle alone, well inside it at any scale: its edges meet the scene)
  const clip = {
    x: innerWidth / 2 - MIDDLE.w / 2,
    y: innerHeight / 2 - MIDDLE.h / 2,
    width: MIDDLE.w,
    height: MIDDLE.h,
  };
  return (await pictureIn(lab, clip, label)).data;
}

/** The canvas's size against the screen's own pixels, as a line. */
function canvasLine(): string {
  const canvas = engineCanvas();
  const ratio = devicePixelRatio || 1;
  const screen = `${Math.floor(innerWidth * ratio)}x${Math.floor(innerHeight * ratio)}`;
  return `the canvas ${canvas?.width}x${canvas?.height}, the screen ${screen}`;
}

/**
 * A striped label as sharp with the scene at a quarter of the pixels each way as at all of them, and the canvas at
 * the screen's pixels; the canary, the canvas sized to the scene, must blur it.
 */
export async function uiAtTheScreensPixels(lab: Lab): Promise<Checked> {
  const drawing = lab.drawing;
  const share = shareNow();
  const screenCanvas = TUNE.screenCanvas;
  lab.drawing = true;
  outline(null);
  const label = stripedLabel();
  try {
    const full = await middlePicture(lab, 'the stripes at full pixels');
    setResolutionShare(SHARE);
    const quarter = await middlePicture(lab, `the stripes, the scene at ${SHARE}`);
    const sized = canvasLine();
    TUNE.screenCanvas = 0;
    const canary = await middlePicture(lab, 'the canary: the canvas at the scene\'s pixels');
    TUNE.screenCanvas = screenCanvas;
    const pureAtFull = pureShare(full);
    const kept = 1 - changedShare(full, quarter);
    const canaryKept = 1 - changedShare(full, canary);
    const there = magentaOver(canary);
    const said = `${(kept * 100).toFixed(0)}% of its pixels as at full with the scene at ${SHARE} (${sized}), `
      + `${(pureAtFull * 100).toFixed(0)}% of them pure, the canary ${(canaryKept * 100).toFixed(0)}% as at full`;
    if (pureAtFull < PURE_LEAST) return failed(`a striped label is blurred at full pixels: ${said}`);
    if (kept < KEPT_LEAST) return failed(`what's drawn over the scene is blurred by its Resolution: ${said}`);
    if (there < THERE_LEAST) {
      return failed(`the canary's label isn't where it's read (${there.toFixed(0)} of 255 over grey): ${said}`);
    }
    if (canaryKept > CANARY_MOST) return failed(`the canary, the canvas at the scene's pixels, stayed sharp: ${said}`);
    return passed(`a label as sharp as the screen's pixels at any Resolution: ${said}`);
  } finally {
    TUNE.screenCanvas = screenCanvas;
    setResolutionShare(share);
    label.remove();
    await lab.step(2);
    lab.drawing = drawing;
  }
}
