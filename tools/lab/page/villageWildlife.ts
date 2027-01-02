// The actual woodland entrance and chicken run. Stage the approach, then leave the
// route, speed, poses and time spent hiding to the game's animal update.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { BURROW, burrowed } from '../../../src/data/villageAnimals';
import { animalsNow, holdAnimalsHome } from '../../../src/game/villageAnimals';
import { villageClock } from '../../../src/net/villageLink';
import { groundHeight } from '../../../src/world/ground';
import { showOverlays, showPanels } from '../../../src/core/renderer';
import { goTo } from '../../../src/game/village';
import { frameOf } from './villageFilm';

/** Exercise the rabbit retreat, burrow and flock reactions to a running hero. */
export async function wildlife(lab: Lab, film: boolean, canary: boolean, things: string[]): Promise<Report> {
  const tile = { width: 768, height: 432, quality: 0.9 };
  const moments: Pictured[] = [], lines: string[] = [], problems: string[] = [];
  const wants = (part: string) => !things.length || things.includes(part);
  const snap = (label: string, eye: Vec3, at: Vec3): void => {
    const png = frameOf(lab, { eye, at }, tile);
    moments.push({ label: label + '-' + moments.length, tiles: [{ ...tile, view: 'screen', png }], notes: [] });
  };
  const rabbit = animalsNow().find(a => a.animal.kind === 'rabbit'), hens = animalsNow().filter(a => a.animal.kind ===
    'hen');
  if (!rabbit || hens.length !== 3) throw new Error('Expected one rabbit and three hens on the ground');
  const wasVisible = G.player.obj.visible;
  const reset = (): void => {
    holdAnimalsHome(true);
    holdAnimalsHome(false);
    for (const a of animalsNow()) Object.assign(a, { until: villageClock() + 8, thirsts: villageClock() + 60 });
  };
  showOverlays(false);
  showPanels(false);
  try {
    if (wants('burrow')) {
      const sn = Math.sin(BURROW.faces), cs = Math.cos(BURROW.faces), y = groundHeight(BURROW.x, BURROW.z);
      const point = (out: number, side: number, high: number): Vec3 => {
        const [x, z] = burrowed(out);
        return new Vec3(x + cs * side, y + high, z - sn * side);
      };
      G.player.place(point(4.52, 0.17, 0), BURROW.faces + Math.PI);
      G.player.obj.visible = false;
      reset();
      const root = rabbit.beast.root, stories = new Set<string>();
      let previous = root.position.clone(), lateral = 0, atArch = 0, peak = 0, worstStep = 0;
      for (let f = 0; f < 180; f += 2) {
        await lab.step(2);
        if (!root.visible) break;
        worstStep = Math.max(worstStep, previous.distanceTo(root.position));
        previous.copy(root.position);
        const dx = root.position.x - BURROW.x, dz = root.position.z - BURROW.z;
        const out = dx * sn + dz * cs;
        if (out < 0.95 && out > 0.28) {
          lateral = Math.max(lateral, Math.abs(dx * cs - dz * sn));
          atArch++;
          for (const name of ['tipL', 'tipR']) {
            const ear = root.getObjectByName(name)!;
            const end = ear.localToWorld(new Vec3(name === 'tipL' ? 0.006 : -0.006, 0.0475, -0.016));
            if ((end.x - BURROW.x) * sn + (end.z - BURROW.z) * cs < 0.72) peak = Math.max(peak, end.y - y);
          }
        }
        const stage = out > 1.42 ? 'bolts' : out > 0.8 ? 'ducks' : 'enters';
        if (film || !stories.has(stage)) snap('retreat', point(2.92, -2.16, 0.77), point(1.29, 0, 0.23));
        stories.add(stage);
      }
      if (root.visible || rabbit.bout !== 'hid' || !atArch
        || !peak) problems.push('No visible rabbit entering the tunnel and hiding');
      const hitsBank = (drift: number) => drift > 0.07;
      if (hitsBank(lateral)) problems.push('Rabbit cut through the bank');
      if (canary && !hitsBank(lateral + 0.3)) problems.push('Missed the bank canary');
      if (peak > 0.35 || worstStep > 0.18) problems.push('Rabbit struck the arch or jumped across the entrance');
      lines.push(`Entry in ${atArch} samples. Side drift ${lateral.toFixed(3)} m, `
        + `ear height ${peak.toFixed(3)} m, step ${worstStep.toFixed(3)} m.`);
      G.player.place(point(9, 0, 0), BURROW.faces + Math.PI);
      // Advance through only the unobservable wait.
      for (let f = 0; f < 1440 && !root.visible; f += 6) await lab.step(6);
      const eye = point(2.52, 0.84, 0.51), target = point(0.85, 0, 0.26);
      let watched = 0, left = false;
      for (let f = 0; f < 396; f += 2) {
        await lab.step(2);
        if (rabbit.bout === 'peek' && !rabbit.way.length && root.visible) watched++;
        const out = Math.hypot(root.position.x - BURROW.x, root.position.z - BURROW.z);
        left = rabbit.bout === 'day' && out > 1.5 && root.visible;
        if (film || watched === 3 || left) snap('emerge', eye, target);
        if (left) break;
      }
      if (watched < 20 || !left) problems.push('Rabbit did not look out and leave');
      lines.push(`Rabbit looked out for ${(watched / 30).toFixed(2)} s and ${left ? 'left' : 'stayed inside'}.`);
    }
    if (wants('flock')) {
      const { x, z } = hens[0].animal;
      G.player.place(new Vec3(x, 0, z + 5.4), Math.PI);
      G.player.obj.visible = true;
      await lab.step(4);
      reset();
      goTo(x, z - 0.2);
      const flights = new Map<number, number>();
      let clear = Infinity, rise = 0, closest = '';
      for (let f = 0; f < 216; f += 2) {
        await lab.step(2);
        hens.forEach((a, k) => {
          const p = a.beast.root.position, gap = Math.hypot(p.x - G.player.pos.x, p.z - G.player.pos.z);
          if (gap < clear) {
            clear = gap;
            closest = `hen ${k + 1} at frame ${f + 2} (${a.bout}, ${a.speed.toFixed(2)} m/s)`;
          }
          rise = Math.max(rise, p.y - groundHeight(p.x, p.z));
          if (a.bout === 'aside' && a.pace === 2 && a.beast.root.visible && !flights.has(k)) flights.set(k, gap);
        });
        if (film || [6, 58, 110].includes(f)) snap('scatter', new Vec3(x - 4.58, 2.12, z + 3.7), new Vec3(x + 0.08,
          0.54, z + 0.89));
      }
      lines.push(`Hens turned at ${[...flights.values()].map(d => d.toFixed(2)).join(', ')} m. `
        + `Nearest boot ${clear.toFixed(2)} m, highest bound ${rise.toFixed(2)} m.`);
      const missed = (observed: Map<number, number>) => observed.size !== hens.length
        || Math.min(...observed.values()) < 2.45;
      if (missed(flights)) problems.push('Chickens missed the approaching player');
      if (canary) {
        const late = new Map(flights);
        late.set(0, 0.3);
        if (!missed(late)) problems.push('Missed the flock canary');
      }
      if (clear < 0.46) problems.push(`Hen ran underfoot at ${clear.toFixed(2)} m, ${closest}`);
    }
  } finally {
    G.player.obj.visible = wasVisible;
    showPanels(true);
    showOverlays(true);
  }
  if (!wants('burrow') && !wants('flock')) problems.push('Expected --things burrow or flock');
  if (canary && !problems.length) lines.push('Canary caught');
  return { text: lines.join('\n'), moments, problems };
}
