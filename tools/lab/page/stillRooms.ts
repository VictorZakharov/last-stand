// `lab stillrooms`: a room's own still lights as the plain levels bake them (src/engine/stillRooms.ts) against the
// same moment with each worked out at every pixel (`rust.stillRooms` 0), on the hero selection screen at Very low,
// both with the shadows of the lights that cast one (the bake keeps them, so the whole's are read there too, which
// the plain levels otherwise don't: `setLampQuality`). The stone under a brazier is then read at every level
// (stillRoomStones.ts). The game's clock stands still and the eye's adaptation is held, so the lights are all that
// differs. The frame's light is read by a grid over it, and each light alone after, the others black: what its bake
// keeps of the light it adds says which light a dim patch lacks, where the whole frame's reading only says where.
import type { Lab, Report } from './lab';
import type { PointLight } from '../../../src/engine/api';
import { G } from '../../../src/state';
import * as quality from '../../../src/core/quality';
import { holdAdaptation, render } from '../../../src/core/renderer';
import { shownPointLights } from '../../../src/core/webgpu';
import { RUST } from '../../../src/engine';
import { lampReachBy, setLampQuality } from '../../../src/core/lamps';
import { drawnWhole } from './gpuTurns';
import { drawnCanvas, webGpuPixels } from './pixels';
import { standAt } from './draws';
import { bakeCost } from './stillRoomBake';
import { stonesByLevel } from './stillRoomStones';

/** the grid the frame's light is read by */
const ACROSS = 32;
const DOWN = 18;
/** the least light a cell is judged at (a share of white): darker, eight-bit steps are most of what's read */
const LEAST = 0.004;
/** how far a cell's baked light may lie from its light worked out whole, as a share of it */
const CELL_OFF = 0.25;
/** how far what a light adds to the frame may lie, baked, from what it adds whole, as a share of it (a steady light
 *  is read by the fires' mean, between their puffs: a tenth or so under its own) */
const LIGHT_OFF = 0.25;
/** the least a light must add to the frame to be judged (a share of white, over the frame) */
const LIGHT_LEAST = 0.0001;
/** the most frames a bake is given */
const BAKE_FRAMES = 200;
/** the frames a level switched to is given to be drawn */
const SWITCH_FRAMES = 60;
/** the hour the village stands at */
const HOUR = 12;
/** the canary's: how much of its brightness the light spoiled is baked with */
const SPOILED = 0.5;
/** the light the canary spoils as it's baked, none otherwise */
let spoiled: PointLight | undefined;

/** A frame's light: each cell's mean (a share of white, linear), row by row, and the whole frame's. */
interface Read {
  cells: Float64Array;
  mean: number;
}

/** an sRGB channel's light by its stored value */
const LIGHT_OF = Float64Array.from({ length: 256 }, (_, stored) => {
  const share = stored / 255;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
});

/** The canvas as last drawn, read by the grid. */
function readFrame(): Read {
  const { width, height } = drawnCanvas();
  const { data } = webGpuPixels({ left: 0, top: 0, width, height });
  const cells = new Float64Array(ACROSS * DOWN);
  const counts = new Float64Array(ACROSS * DOWN);
  for (let y = 0; y < height; y += 2) {
    const row = Math.floor((y / height) * DOWN) * ACROSS;
    for (let x = 0; x < width; x += 2) {
      const at = (y * width + x) * 4;
      const cell = row + Math.floor((x / width) * ACROSS);
      cells[cell] += 0.2126 * LIGHT_OF[data[at]] + 0.7152 * LIGHT_OF[data[at + 1]] + 0.0722 * LIGHT_OF[data[at + 2]];
      counts[cell]++;
    }
  }
  let sum = 0;
  for (let cell = 0; cell < cells.length; cell++) {
    cells[cell] /= counts[cell];
    sum += cells[cell];
  }
  return { cells, mean: sum / cells.length };
}

/** whether the lights' own shadows are still to draw, or the room's lights to bake */
const waiting = (): boolean => Boolean(RUST.bridge?.lightBaking || RUST.bridge?.lampShadowsNow().waiting);

/** The moment drawn with the room's lights baked (`baked`) or each worked out at every pixel, and read. */
async function readWith(baked: boolean): Promise<Read> {
  RUST.tune.stillRooms = baked ? 1 : 0;
  // (a plain level reads no light's shadow in the frame's loop: the whole's are read, as the baked's are in it)
  setLampQuality(lampReachBy(), !baked);
  const colour = spoiled?.color.clone();
  if (baked) spoiled?.color.multiplyScalar(SPOILED);
  for (let frame = 0; frame === 0 || waiting(); frame++) {
    if (frame > BAKE_FRAMES) throw new Error('stillrooms: the lights or their shadows never came');
    render();
    await window.__labClock.realFrame();
  }
  await drawnWhole(render);
  render();
  if (spoiled && colour) spoiled.color.copy(colour);
  return readFrame();
}

/** A light as a line names it: its colour and where it hangs. */
function named(light: PointLight): string {
  const { x, y, z } = light.position;
  const at = [x, y, z].map((side) => side.toFixed(1)).join(', ');
  return `#${light.color.getHexString()} at ${at}, ${light.intensity.toFixed(1)} bright, reaching ${light.distance} m`;
}

/** The cells whose baked light lies too far from the whole's, the furthest first. */
function cellsOff(whole: Read, baked: Read): { cell: number; share: number }[] {
  const off: { cell: number; share: number }[] = [];
  whole.cells.forEach((light, cell) => {
    if (Math.max(light, baked.cells[cell]) < LEAST) return;
    const share = baked.cells[cell] / Math.max(light, 1e-6);
    if (Math.abs(share - 1) > CELL_OFF) off.push({ cell, share });
  });
  return off.sort((one, other) => Math.abs(other.share - 1) - Math.abs(one.share - 1));
}

/** Each light alone, the others black: what it adds to the frame whole and baked, as lines and problems. */
async function eachLight(lights: readonly PointLight[]): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  const colours = lights.map((light) => light.color.clone());
  const alone = (lit: number): void => lights.forEach((light, at) => {
    if (at === lit) light.color.copy(colours[at]);
    else light.color.setRGB(0, 0, 0);
  });
  try {
    alone(-1);
    const dark = await readWith(false);
    for (let at = 0; at < lights.length; at++) {
      alone(at);
      const whole = (await readWith(false)).mean - dark.mean;
      const baked = (await readWith(true)).mean - dark.mean;
      const kept = baked / whole;
      const judged = whole >= LIGHT_LEAST;
      const said = judged ? `x${kept.toFixed(2)}` : 'too little in view to judge';
      lines.push(
        `    ${named(lights[at])}: ${(whole * 1e4).toFixed(1)} whole, ${(baked * 1e4).toFixed(1)} baked, ${said}`
      );
      if (judged && Math.abs(kept - 1) > LIGHT_OFF) problems.push(`${named(lights[at])}: baked it adds ${said}`);
    }
  } finally {
    lights.forEach((light, at) => light.color.copy(colours[at]));
  }
  return { lines, problems };
}

/** Inspect the room lighting baked for plain quality levels. */
export async function stillRooms(lab: Lab, command: { canary: boolean }): Promise<Report> {
  await standAt(lab, { biome: 'forest', view: 'top', village: true, heroes: true, hour: HOUR });
  quality.useQuality('verylow');
  lab.drawing = true;
  await lab.step(SWITCH_FRAMES);
  const lights = shownPointLights();
  if (!lights.length) throw new Error('stillrooms: the hall has no lights of its own');
  G.paused = true;
  holdAdaptation(true);
  const kept = RUST.tune.stillRooms;
  // (the canary's: the brazier in view, the light that adds most to the screen)
  spoiled = command.canary ? lights[1] : undefined;
  try {
    // (the first draws are the page's own coming to rest: the screen's panel showed in the second read alone)
    await readWith(true);
    const whole = await readWith(false);
    const baked = await readWith(true);
    const off = cellsOff(whole, baked);
    const lit = whole.cells.filter((light) => light >= LEAST).length;
    const lines = [`the hall of heroes at Very low, ${lights.length} lights of its own`,
      `  the frame's light baked: x${(baked.mean / whole.mean).toFixed(3)} the light worked out whole; `
        + `${off.length} of ${lit} lit cells more than ${CELL_OFF * 100}% off`];
    for (const { cell, share } of off.slice(0, 8)) {
      lines.push(`    ${Math.round((cell % ACROSS + 0.5) / ACROSS * 100)}% across, `
        + `${Math.round((Math.floor(cell / ACROSS) + 0.5) / DOWN * 100)}% down: x${share.toFixed(2)}`);
    }
    const problems = off.length ? [`${off.length} cells of the frame more than ${CELL_OFF * 100}% off, baked`] : [];
    lines.push(...await bakeCost());
    const each = await eachLight(lights);
    lines.push('  each light alone, what it adds to the frame (ten-thousandths of white):', ...each.lines);
    problems.push(...each.problems);
    RUST.tune.stillRooms = kept;
    spoiled = undefined;
    setLampQuality(lampReachBy(), false);
    const stones = await stonesByLevel(lab, command.canary);
    problems.push(...stones.problems);
    return { text: [...lines, stones.text].join('\n'), problems, moments: stones.moments };
  } finally {
    RUST.tune.stillRooms = kept;
    setLampQuality(lampReachBy(), false);
    spoiled = undefined;
    holdAdaptation(false);
    G.paused = false;
  }
}
