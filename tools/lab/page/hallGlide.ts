import type { Lab, Report } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { viewBy } from './villageHallCull';
import { viewMode, faceCamera, viewSettled } from '../../../src/core/renderer';
import { wholeShare } from '../../../src/core/seeThrough';
import { SIGHT, holdSightOff } from '../../../src/core/sight';
import { holdHour } from '../../../src/game/clock';
import { HALL, TERRACE } from '../../../src/data/village';
import { G } from '../../../src/state';
import { Vec3 } from './sceneApi.ts';
import { groundHeight } from '../../../src/world/ground';

type Send = (index: number, jpeg: string) => Promise<void>;
const SWITCH = 42;
const FRAMES = 150;

// Follow one patch of masonry beside the opening. Measuring the whole frame instead picks up a bright
// column passing on the left. The returning daylight through the wall is most visible in green.
function wallLight({ data, width, height }: ImageData): number {
  const p = new Vec3(TERRACE.x + 2.05, TERRACE.high + 2.45, HALL.inFront).project(G.camera);
  const u = Math.round((p.x + 1) * width / 2), v = Math.round((1 - p.y) * height / 2);
  const r = Math.max(2, Math.round(height / 80));
  if (Math.abs(p.z) > 1 || u < r || u + r > width || v < r || v + r > height) {
    throw new Error('Hall wall outside the frame');
  }
  let light = 0;
  for (let y = v - r; y < v + r; y++) {
    for (let x = u - r; x < u + r; x++) light += data[4 * (y * width + x) + 1];
  }
  return light / (4 * r * r);
}

/** Follow the camera into the hall of heroes. */
export async function glide(lab: Lab, options: { film: boolean; canary: boolean }): Promise<Report> {
  await lab.reduceMotion(false);
  holdHour(14);
  const problems: string[] = [], lines: string[] = [];
  const send = (window as Window & { __hallFrame?: Send }).__hallFrame;
  let index = 0;
  try {
    for (const offset of [1.5, -5]) await shotAt(offset);
  } finally {
    if (options.canary) holdSightOff(false);
  }
  return { text: lines.join('\n'), problems, moments: [] };

  async function shotAt(offset: number): Promise<void> {
    const x = TERRACE.x + 2.7, z = HALL.door + offset;
    const facing = offset > 0 ? Math.PI : 0;
    const shot = offset > 0 ? 'entrance' : 'inside';
    G.player.walkTo = null;
    G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
    await viewBy(lab, 'top');
    faceCamera(facing);
    await lab.step(120);
    lab.drawing = true;
    if (viewMode() !== 'top' || wholeShare('hallRoof') < 0.5 || SIGHT.uSightOn.value < 0.99) {
      throw new Error(shot + ': expected an open roof and fog from above');
    }
    let moving = 0, early = 0, rise = 0, last = 0, samples = 0;
    let columnAtRest: number | undefined;
    for (let i = 0; i < FRAMES; i++) {
      if (options.canary && offset < 0 && i === SWITCH) holdSightOff(true);
      await lab.step(1, () => ({ keys: i === SWITCH ? ['v'] : [] }));
      if (!viewSettled()) {
        moving++;
        if (SIGHT.uSightOn.value === 0) early++;
      } else if (moving && columnAtRest === undefined) {
        // Neither shot has a column between the shoulder camera and the hero. Check the handoff itself,
        // before the overhead fade has time to decay and hide a flash through the foreground column.
        columnAtRest = wholeShare('hallColumn');
      }
      const measure = offset < 0 && i >= SWITCH - 1 && i <= SWITCH + 32;
      if (!options.film && !measure) continue;
      const image = readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight });
      if (measure) {
        const light = wallLight(image);
        if (samples++) rise = Math.max(rise, light - last);
        last = light;
      }
      if (options.film) {
        if (!send) throw new Error('Missing hall recorder');
        const jpeg = canvasOf(image).toDataURL('image/jpeg', 0.93);
        await send(index++, jpeg.slice(jpeg.indexOf(',') + 1));
      }
    }
    if (moving < 2 || viewMode() !== 'third' || !viewSettled() || columnAtRest === undefined) {
      throw new Error(shot + ': no complete glide');
    }
    const line = shot + ': ' + moving + ' moving frames, ' + early + ' without fog'
      + ', column fade on arrival ' + columnAtRest.toFixed(3)
      + (samples ? ', largest wall brightening ' + rise.toFixed(2) + '/255' : '');
    lines.push(line);
    if (early || rise > 6 || columnAtRest > 0) problems.push(line);
    if (SIGHT.uSightOn.value !== 0 || wholeShare('hallRoof') || wholeShare('hallFront')) {
      problems.push(shot + ': still faded in third person');
    }
  }
}
