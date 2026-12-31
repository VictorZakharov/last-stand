// tools/lab ui `minimapZoom`'s glide (src/ui/minimapZoom.ts `glidedAcross`; from the owner: "can we make zoom
// smooth ?"): with motion let run (the lab's pages ask for reduced motion), a step of the zoom read frame by frame
// from the press on. The first frame after it must stand between the zoom before and the step's, every frame no
// further from the step than the one before, none jumping more than a share of the whole step, the step reached
// within its time and held; and the round's ground painted again a few times at most meanwhile (it's drawn stretched
// while it glides, and painted again once it rests). Its canary is the glide held off (`MINIMAP_ZOOM.still`): the
// step jumps in a frame.
import type { Lab, PagePoint } from './lab';

/** The game's zoom, where the commit has it with its glide (an A/B's other side may have neither). */
interface Zoom {
  MINIMAP_ZOOM: { still?: boolean };
  MINIMAP_VIEW: { zoom: number; paints: number };
}
const ZOOM = Object.values(import.meta.glob<Zoom>('../../../src/ui/minimapZoom.ts', { eager: true }))[0];

/** the canary: a problem's words must hold its name */
export const ZOOM_JUMPS_CANARY = { name: 'zoom jumped', what: 'the zoom held from gliding' };

/** A finding's sayings: a line of where it stands, and a problem. */
interface Say {
  line(text: string): void;
  problem(text: string): void;
}

/** how much a step zooms, as the game has it */
const STEP = 1.25;
/** frames read from the press on: the glide's 0.22 s and as much again at the lab's frames */
const FRAMES = 40;
/** the most of a step's way (in its ratio's logarithm) a frame may take, and how near the end must come (a share) */
const FRAME_SHARE_MOST = 0.45;
const END_NEAR = 0.01;
/** the most times the round's ground may be painted through a glide */
const PAINTS_MOST = 3;

/** Whether this commit's zoom glides. */
export const glideHere = (): boolean => !!ZOOM && 'still' in ZOOM.MINIMAP_ZOOM;

/** The zooms read each frame after a press of + at `at` (css px; a tap on touch), the first the one before it. */
async function zoomsAfterPress(lab: Lab, at: PagePoint, touch: boolean): Promise<number[]> {
  const zooms = [ZOOM.MINIMAP_VIEW.zoom];
  if (touch) {
    await lab.tap(at);
  } else {
    await lab.click(at);
  }
  for (let frame = 0; frame < FRAMES; frame++) {
    await lab.step(1);
    zooms.push(ZOOM.MINIMAP_VIEW.zoom);
  }
  return zooms;
}

/** How far along the step each zoom is, 0 at the zoom before to 1 at the last read (by their ratios' logarithms). */
function sharesOf(zooms: readonly number[]): number[] {
  const whole = Math.log(zooms[zooms.length - 1] / zooms[0]);
  return zooms.map((zoom) => Math.log(zoom / zooms[0]) / whole);
}

/** The faults of a step's zooms read frame by frame, `step` the zoom a step multiplies by. */
function glideFaults(zooms: readonly number[], step: number): string[] {
  const faults: string[] = [];
  const reached = zooms[zooms.length - 1] / zooms[0];
  if (Math.abs(reached / step - 1) > END_NEAR) faults.push(`the step reached ${reached.toFixed(3)} times, not ${step}`);
  const shares = sharesOf(zooms);
  const most = Math.max(...shares.slice(1).map((share, k) => share - shares[k]));
  if (shares[1] >= 1 - END_NEAR) faults.push(`${ZOOM_JUMPS_CANARY.name} in the first frame`);
  if (most > FRAME_SHARE_MOST)
    faults.push(`${ZOOM_JUMPS_CANARY.name}: ${(most * 100).toFixed(0)}% of the step a frame`);
  const back = shares.slice(1).findIndex((share, k) => share < shares[k] - 1e-6);
  if (back >= 0) faults.push(`the glide went back at frame ${back + 1}`);
  return faults;
}

/** A step's glide read with motion let run, at `at` (the + button's middle), and again with the canary planted. */
export async function glideRead(lab: Lab, say: Say, canary: boolean, at: PagePoint, touch: boolean): Promise<void> {
  if (!glideHere()) return;
  await lab.reduceMotion(false);
  const paints = ZOOM.MINIMAP_VIEW.paints;
  const zooms = await zoomsAfterPress(lab, at, touch);
  const painted = ZOOM.MINIMAP_VIEW.paints - paints;
  const frames = sharesOf(zooms).findIndex((share) => share >= 1 - END_NEAR);
  say.line(`a step glided: ${(zooms[1] / zooms[0]).toFixed(3)} times in its first frame, the step in ${frames}`
    + ` frames, the ground painted ${painted} times`);
  for (const fault of glideFaults(zooms, STEP)) say.problem(fault);
  if (painted > PAINTS_MOST) say.problem(`a glide painted the ground ${painted} times`);
  if (canary) {
    ZOOM.MINIMAP_ZOOM.still = true;
    const held = await zoomsAfterPress(lab, at, touch);
    ZOOM.MINIMAP_ZOOM.still = false;
    for (const fault of glideFaults(held, STEP)) say.problem(`(planted) ${fault}`);
  }
  await lab.reduceMotion(true);
}
