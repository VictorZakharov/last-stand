// lab barshow --liquid: use the game's input, animation phase and HUD tick. A turn between
// two strafes exercises the acceleration term even at the same speed. Still mode is the control.
import { qualityLevel, qualitySetting, setQuality } from '../../../src/core/quality';
import { G } from '../../../src/state';
import * as bar from '../../../src/ui/bottomBar';
import { barWorkIn } from './barWork';
import { boxOf, type Lab, type Pictured, type Report } from './lab';

const FRAMES = 180;
const keyAt = (frame: number) => frame < 36 ? 'd' : frame < 84 ? 'a' : frame < 116 ? 'w' : '';
const peak = (xs: number[]) => Math.max(...xs.map(Math.abs));

/** Measure the HUD liquid as the hero turns and stops. */
export async function measureLiquid(lab: Lab, options: { film: boolean; canary: boolean }): Promise<Report> {
  await lab.setup({});
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  const hero = G.player;
  const start = hero.pos.clone();
  const previousQuality = qualitySetting();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lastFrame = window.__labClock.frame;
  window.__labClock.frame = 1000 / 60;
  const waves = (bar as { barWaves?: () => number[] }).barWaves;
  const senses = (bar as { barSensesMotion?: () => boolean }).barSensesMotion;
  const reset = async (quiet: boolean) => {
    await lab.reduceMotion(quiet);
    lab.lifeShare = 0.66;
    hero.energy = hero.stats.maxEnergy * 0.37;
    hero.pos.copy(start);
    hero.vel.set(0, 0, 0);
    await lab.step(24);
    await lab.madeWhole();
  };
  try {
    setQuality('high');
    // Prime the changing resource labels before either timed run.
    await reset(true);
    await lab.step(FRAMES);
    for (const preset of ['reduced', 'high', 'low', 'verylow', 'medium'] as const) {
      const fixed = preset === 'low' || preset === 'verylow';
      const quiet = preset === 'reduced' || fixed;
      const level = preset === 'reduced' ? 'high' : preset;
      if (qualityLevel() !== level) setQuality(level);
      await reset(preset === 'reduced' || options.canary);
      if (qualityLevel() !== level) problems.push(`did not reach ${level}`);
      const shares = bar.drawnShares();
      if (!shares || shares.life < 0.6 || shares.life > 0.7 || shares.energy <= 0 || shares.energy > 0.85) {
        problems.push('both meters must be partially filled');
      }
      const speeds: number[] = [];
      const samples: number[][] = [];
      let sensed = false;
      const work = await barWorkIn(async () => {
        await lab.step(FRAMES, f => ({ keys: keyAt(f) ? [keyAt(f)] : [] }), () => {
          sensed ||= !!senses?.();
          speeds.push(hero.vel.x);
          samples.push(waves?.() ?? []);
        });
      });
      if (quiet && sensed) problems.push(`${preset} sampled motion`);
      if (quiet && work.painted.some(key => key === 'water-a' || key === 'water-b'))
        problems.push(`${preset} painted live water`);
      if (!quiet && !options.canary && senses && !sensed) problems.push(`${preset} did not resume sensing`);
      if (!work.sent || !waves) problems.push('orb motion readings unavailable');
      const range = (i: number, a: number, b: number) => samples.slice(a, b).map(row => row[i] ?? 0);
      const moved = Math.min(...speeds) < -1 && Math.max(...speeds) > 1;
      if (!moved) problems.push('strafes never reversed');
      for (const i of [0, 2]) {
        const roll = range(i, 0, 84), surge = range(i + 1, 84, 140);
        const settled = peak(range(i, 166, FRAMES).concat(range(i + 1, 166, FRAMES)));
        if (quiet && (peak(roll) || peak(surge))) problems.push(`${preset} moved`);
        if (settled > 0.09) problems.push('liquid did not settle');
        if (waves && !quiet && !(Math.min(...roll) < -0.18 && Math.max(...roll) > 0.18 && peak(surge) > 0.2)) {
          problems.push('no wave on turn');
        }
      }
      lines.push(
        `${preset}: ${FRAMES} frames, entire HUD bar tick ${(work.tickMs / FRAMES).toFixed(4)} ms/frame CPU, ` +
          `paint ${(work.paintMs / FRAMES).toFixed(4)} ms/frame CPU, ${work.sent} updates, ${
            work.painted.length
          } paints, roll ${
            peak(range(0, 0, 84)).toFixed(2)
          }, pitch ${
            peak(range(1, 84, 140)).toFixed(2)
          }`
      );
    }
    if (!options.canary) {
      setQuality('high');
      await reset(false);
      const box = boxOf(document.getElementById('bottombar')!);
      const w = Math.min(innerWidth, Math.ceil(box.width / 2) * 2 + 16);
      const height = Math.min(innerHeight, Math.ceil((innerHeight - box.top) / 2) * 2 + 12);
      const clip = { x: Math.floor((innerWidth - w) / 2), y: innerHeight - height, width: w, height };
      if (options.film) for (let i = 0; i < FRAMES; i++) {
        const key = keyAt(i);
        if (key) lab.keysHeld.add(key);
        if (i === 69) lab.lifeShare = 0.41;
        if (i === 111) lab.lifeShare = 0.72;
        await lab.step(1);
        moments.push(await lab.screenNow('liquid' + String(i).padStart(3, '0'), [], clip));
        if (key) lab.keysHeld.delete(key);
      }
      if (hero.cls.id === 'warrior') {
        lab.wield({ gear: 'oneHanded' });
        let frame = 0;
        const advance = async (count: number, press = false) => {
          const input = press ? () => ({ keys: ['mouse0' as const] }) : undefined;
          if (!options.film) return lab.step(count, input);
          for (let i = 0; i < count; i++) {
            await lab.step(1, input);
            if (frame++ % 2 === 0) {
              moments.push(await lab.screenNow('cast' + String((frame - 1) / 2).padStart(3, '0'), [], clip));
            }
          }
        };
        await advance(12);
        await advance(6, true);
        moments.push(await lab.screenNow('strikeStart', [], clip));
        await advance(16, true);
        if (hero.casting?.skill.def.impl !== 'cleave' || !document.querySelector('#hotbar .slot.active')) {
          problems.push('no active held strike');
        }
        if (hero.skillAt('mouse2')) problems.push('expected an empty right-click socket');
        moments.push(await lab.screenNow('strike', [], clip));
        for (let i = 0; i < 120 && hero.casting; i++) await advance(1);
        if (hero.casting) problems.push('the strike did not finish');
        await advance(9);
        moments.push(await lab.screenNow('strikeFading', [], clip));
        await advance(15);
        moments.push(await lab.screenNow('strikeClear', [], clip));
      }
      if (hero.cls.id === 'mage') {
        await lab.step(24, () => ({ m2: true }));
        if (!hero.channel || !document.querySelector('#hotbar .slot.active')) problems.push('no active channel');
        moments.push(await lab.screenNow('channel', [], clip));
        await lab.step(1);
      }
    }
  } finally {
    setQuality(previousQuality);
    lab.keysHeld.clear();
    window.__labClock.frame = lastFrame;
    await lab.reduceMotion(reduced);
    lab.lifeShare = 1;
  }
  if (options.canary) {
    if (!problems.includes('no wave on turn')) problems.push('still canary missed');
    else lines.push('still canary caught');
  }
  return {
    text: lines.join('\n'),
    problems: problems.filter(p => !options.canary || p !== 'no wave on turn'),
    moments,
  };
}
