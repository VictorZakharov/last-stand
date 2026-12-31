// lab barshow --film: drive the inventory in the practice yard where the rail stays visible both ways.
import { openPanels } from '../../../src/ui/menus';
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import { closeVillageHud, openVillageHud } from './uiVillageHud';
import { readOpaque } from './pixels';
import { barWorkIn } from './barWork';

function read() {
  const slots = document.querySelectorAll('#hotbar .slot');
  const a = boxOf(slots[slots.length - 2]), b = boxOf(slots[slots.length - 1]);
  const row = boxOf(document.getElementById('bottombar')!);
  if (!a.width || !b.width || !row.width) throw new Error('No visible desktop skill bar in the yard');
  return { center: row.x + row.width / 2, gap: (b.left - a.right) / a.width };
}

// Include the bevel around Q. Take two samples straddling 350 ms by a thousandth of a
// millisecond, so any remaining travel is well below one physical pixel.
function potion() {
  const q = boxOf(document.querySelector('#hotbar .slot:last-child')!);
  const pad = q.width * 7 / 62;
  return readOpaque({ left: q.left - pad, top: q.top - pad, width: q.width + 2 * pad, height: q.height + 2 * pad });
}

function changedPixels(a: ImageData, b: ImageData) {
  if (a.width !== b.width || a.height !== b.height) return Infinity;
  // Inset to the crest of the gold bevel. Outside its mitres and through its
  // translucent shadow the grass behind the HUD moves as the camera turns.
  let count = 0;
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
    const dx = (Math.min(x, a.width - 1 - x) + 0.5) * 76 / a.width;
    const dy = (Math.min(y, a.height - 1 - y) + 0.5) * 76 / a.height;
    if (Math.min(dx, dy) < 3.6 || dx + dy < 16) continue;
    const i = 4 * (y * a.width + x);
    if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) count++;
  }
  return count;
}

function tracker() {
  const steps = boxOf(document.getElementById('training')!);
  const map = boxOf(document.getElementById('minimap')!);
  return { offset: steps.right - map.right, shown: steps.height > 0 && map.height > 0 && steps.top >= map.bottom };
}

/** Track the bar’s movement as the inventory opens and closes. */
export async function measureSlide(lab: Lab, canary: boolean): Promise<Report> {
  const drawing = lab.drawing, frame = window.__labClock.frame;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  try {
    lab.drawing = true;
    window.__labClock.frame = 1000 / 60;
    await openVillageHud(lab, false);
    await lab.madeWhole();
    await lab.reduceMotion(canary);
    const start = read();
    const home = tracker();
    if (!home.shown) problems.push('Expected training steps under the minimap');
    const box = boxOf(document.getElementById('bottombar')!);
    const height = Math.min(innerHeight, Math.ceil(innerHeight - box.top) + 16);
    const clip = { x: 0, y: innerHeight - height, width: innerWidth, height };
    let index = 0;
    for (const open of [true, false]) {
      const samples = [read()];
      const paints = new Set<string>();
      let before: ImageData | undefined;
      let lostSteps = 0;
      openPanels(open ? 'inventory' : null);
      for (let i = 0; i < 32; i++) {
        window.__labClock.frame = i === 21 ? 1000 / 60 - 0.001 : i === 22 ? 0.002 : 1000 / 60;
        const work = await barWorkIn(async () => { await lab.step(1); });
        for (const key of work.painted) if (key.startsWith('sculpt-')) paints.add(key);
        samples.push(read());
        const step = tracker();
        if (!step.shown || Math.abs(step.offset - home.offset) > 1) {
          if (!lostSteps) lines.push('First missing tracker frame ' + i);
          lostSteps++;
        }
        if (i === 21) before = potion();
        if (i === 22 && before) {
          const changed = changedPixels(before, potion());
          lines.push((open ? 'Open' : 'Close') + ' Q pixels changed at rest: ' + changed);
          if (changed) problems.push('Q changed at the end of the slide');
        }
        moments.push(await lab.screenNow('slide' + String(index++).padStart(3, '0'), [], clip));
      }
      if (lostSteps) problems.push('Training steps lost the minimap for ' + lostSteps + ' frames');
      if (open && !canary) {
        moments.push(await lab.screenNow('trainingBesideBag'));
        const button = document.getElementById('bb-toggle')!;
        button.click();
        await lab.step(20);
        await lab.madeWhole();
        const book = boxOf(document.getElementById('lo-book')!);
        const steps = boxOf(document.getElementById('training')!);
        if (!book.width || (steps.bottom > book.top && steps.left < book.right))
          problems.push('Check book and training clearance');
        moments.push(await lab.screenNow('bookBesideBag'));
        button.click();
        await lab.step(15);
      }
      const first = samples[0], last = samples[samples.length - 1];
      const direction = open ? 1 : -1;
      if ((first.center - last.center) * direction < 30 || (last.gap - first.gap) * direction < 0.4) {
        problems.push('Inventory did not move the bar and change the clasp width');
      }
      for (const key of ['center', 'gap'] as const) {
        const progress = samples.map(s => (s[key] - first[key]) / (last[key] - first[key]));
        const steps = progress.slice(1).map((p, i) => p - progress[i]);
        const between = progress.filter(p => p > 0.02 && p < 0.98).length;
        lines.push((open ? 'Open ' : 'Close ') + key + ': ' + between + ' intermediate frames, largest step '
          + (100 * Math.max(...steps)).toFixed(1) + '%');
        const jumps = between < 8 || Math.max(...steps) > 0.2;
        if (!steps.every(Number.isFinite) || jumps !== canary || Math.min(...steps) < -0.04)
          problems.push('Unexpected slide for ' + key);
      }
      lines.push(paints.size + ' distinct sculpted pictures painted');
      if (paints.size > 16) problems.push('Sculpted intermediate sizes during the slide');
    }
    if (Math.abs(start.center - read().center) > 1 || Math.abs(start.gap - read().gap) > 0.02) {
      problems.push('Combat layout did not return');
    }
    if (!canary) {
      openPanels('inventory');
      await lab.step(6);
      const mid = read();
      openPanels(null);
      await lab.step(1);
      if (Math.abs(read().center - mid.center) > 0.05 * innerWidth || Math.abs(read().gap - mid.gap) > 0.15) {
        problems.push('Reversing the slide jumped');
      }
      await lab.step(24);
      if (Math.abs(start.center - read().center) > 1 || Math.abs(start.gap - read().gap) > 0.02) {
        problems.push('Interrupted opening did not return to combat');
      }
    }
    return { text: lines.join('\n'), problems, moments };
  } finally {
    openPanels(null);
    closeVillageHud();
    lab.drawing = drawing;
    window.__labClock.frame = frame;
    await lab.reduceMotion(reduced);
  }
}
