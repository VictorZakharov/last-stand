// Two time scales. Check the running clock across the old 20-second boundary, then move the
// village clock on a frozen frame to read both sides of the sun/moon exchange.
import { DAY, START_SPOTS } from '../../../src/data/village';
import { render, setShadowInTurns, shadowInTurnsNow } from '../../../src/core/renderer';
import { RUST } from '../../../src/engine';
import { heldHour, holdHour, hourNow } from '../../../src/game/clock';
import { G } from '../../../src/state';
import { tileOf } from './hallGlow';
import type { Lab, Pictured, Report } from './lab';
import { drawFrame } from './light';
import { turnToSkyLight } from './skyLight';
import { changedShare } from './villageHallCull';
import { standAt } from './villageShots';

function lightAt(hour: number): void {
  G.arena.setHour(hour);
  G.arena.update(0, G.time);
}

/** Six seconds at 20 frames/s. Force alternate shadow turns, including when the game draws slowly. */
function runningClock(lab: Lab, lines: string[], problems: string[]): void {
  const bridge = RUST.bridge;
  if (!bridge) throw new Error('Expected the game engine');
  const drawing = lab.drawing, turns = shadowInTurnsNow();
  const moon = G.arena.moon;
  const size = moon.shadow.mapSize.x;
  const from = new Date(2026, 0, 20, 18, 30, 17).getTime();
  const last = moon.shadow.camera.position.clone();
  const lastLight = moon.position.clone();
  const triangles: number[] = [];
  let lastHour = 0, changes = 0, worst = 0, heldOnChange = 0;
  try {
    lab.drawing = true;
    setShadowInTurns(true);
    holdHour(null);
    // The engine promotes settled casters into the static map (Bulwark STILL_AFTER).
    // Warm the frozen view first so those redraws cannot masquerade as clock movement.
    lightAt(hourNow(new Date(from)));
    for (let warm = 0; warm < 40; warm++) render();
    for (let i = 0; i <= 120; i++) {
      const hour = hourNow(new Date(from + i * 50));
      lightAt(hour);
      render();
      const here = moon.shadow.camera.position;
      if (i > 0) {
        if (Math.abs((hour - lastHour) * 3_600_000 - 50) > 0.001) throw new Error('The village clock stepped');
        if (lastLight.equals(moon.position)) throw new Error('The light stopped between shadow samples');
        if (!last.equals(here)) {
          changes++;
          if (bridge.levels.shadowHeld) heldOnChange++;
          worst = Math.max(worst, here.distanceTo(last) * size / (2 * here.length()));
        }
        triangles.push(bridge.stats.shadowTriangles);
      }
      lastLight.copy(moon.position);
      lastHour = hour;
      last.copy(here);
    }
  } finally {
    setShadowInTurns(turns);
    lab.drawing = drawing;
  }
  const most = Math.max(...triangles);
  const full = triangles.filter(count => count > most * 0.6).length;
  const line =
    'Clock over 6 s, ' +
    size +
    'px map, ' +
    changes +
    ' view changes, largest ' +
    worst.toFixed(3) +
    ' texels at half-width, ' +
    heldOnChange +
    ' stale, ' +
    full +
    '/' +
    triangles.length +
    ' large draws (peak ' +
    most +
    ' triangles)';
  lines.push(line);
  if (!changes || worst > 0.16 || heldOnChange || !full || full > changes + 1) problems.push(line);
}

/** At a handoff, a second either side of the horizon should be indistinguishable. Compare pixels
 *  rather than mean brightness because the two sides of a village street can trade shadows. */
export async function checkTwilight(lab: Lab, lines: string[], problems: string[], canary: boolean): Promise<void> {
  const spot = START_SPOTS[0];
  for (const at of [DAY.dawn, DAY.dusk]) {
    await standAt(lab, ...spot.at, spot.facing, at === DAY.dawn ? 8 : 18);
    await turnToSkyLight(lab);
    await lab.step(14);
    const frame = (hour: number) => {
      lightAt(hour);
      return drawFrame(lab);
    };
    frame(at - 1 / 3600);
    const before = frame(at - 1 / 3600);
    const middle = frame(at);
    if (G.arena.moon.intensity !== 0) problems.push('Direct light at the horizon at ' + at);
    const after = frame(at + 1 / 3600);
    const jump = Math.max(changedShare(before, middle), changedShare(middle, after), changedShare(before, after));
    lines.push('At ' + at + ' +/- 1 s, ' + (100 * jump).toFixed(4) + '% of pixels changed by more than one level');
    if (jump > 0.001) problems.push('Light jumped at ' + at);
    if (canary && changedShare(before, frame(at + 2)) <= 0.001) problems.push('Missed a two-hour jump at ' + at);
  }
  runningClock(lab, lines, problems);
}

/** Matching dawn and dusk frames. Settle facing each light once and leave the camera still. */
export async function twilightFrames(lab: Lab): Promise<Report> {
  const hour = heldHour();
  const moments: Pictured[] = [], lines: string[] = [];
  await lab.setup({ view: 'third' });
  try {
    for (const [name, start, focus] of [['dawn', DAY.dawn - 1, 8], ['dusk', DAY.dusk - 3, 18]] as const) {
      const spot = START_SPOTS[0];
      await standAt(lab, ...spot.at, spot.facing, focus);
      await turnToSkyLight(lab);
      await lab.step(14);
      drawFrame(lab);
      const record = (view: string, from: number, seconds: number, steps: number) => {
        for (let i = 0; i <= steps; i++) {
          lightAt(from + i * seconds / 3600);
          const label = view + '-' + String(i).padStart(3, '0');
          moments.push({ label, tiles: [tileOf(view, drawFrame(lab))], notes: [] });
        }
        lines.push(view + ' from ' + from.toFixed(3) + ' in ' + seconds + ' second intervals');
      };
      record(name, start, 225, 64);
      // The last sun on the paving passes behind a tree. Watch at 15 s intervals as well.
      if (name === 'dusk') record('paving', 18 + 37 / 60, 15, 176);
    }
  } finally {
    holdHour(hour);
  }
  return { text: lines.join('\n'), problems: [], moments };
}
