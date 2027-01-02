import { stageCamera } from '../../../src/core/renderer';
import { roadX } from '../../../src/data/wagon';
import { spawnEnemy } from '../../../src/entities/spawner';
import { swingTrailsOf } from '../../../src/fx/swingTrail';
import { heldHour } from '../../../src/game/clock';
import { showUi } from '../../../src/game/trialRise';
import { G } from '../../../src/state';
import { standAt } from './decorStand';
import type { Lab, Pictured, Report } from './lab';

/** One camera cut between the shots. Use real road AI, including its cooldowns, on the safe stretch before raid one. */
export async function wagonBandits(lab: Lab, capture?: () => Promise<void>): Promise<Report> {
  if (G.arena.room !== 'wagon') throw Error('Expected the woodland road');
  const hero = G.player, moments: Pictured[] = [];
  const z = 129;
  await standAt(lab, roadX(z), z, Math.PI, 'top');
  const place = (at: number) => hero.pos.clone().set(roadX(at), 0, at);
  const enter = (kind: 'outlaw' | 'brigand', at: number) => {
    const e = spawnEnemy(kind, place(at), { wave: 1, facing: 0, staged: true });
    e.invulnerable = false;
    e.brain.trial = 1;
    return e;
  };
  const bow = enter('outlaw', z - 15);
  const eye = hero.pos.clone(), look = eye.clone(), before = hero.life;
  const arrows = new Set<unknown>(), traced = new Set<unknown>();
  let approach = 0, rush = 0, recovery = 0, stepAway = 0, sweep = 0;
  let axe: typeof bow | undefined;
  lab.drawing = true;
  showUi(false);
  try {
    for (let i = 0; i < 335; i++) {
      if (i === 166) axe = enter('brigand', z - 9.4);
      const e = axe ?? bow;
      const { x, z: at } = e.pos;
      const side = axe ? -1 : 1;
      const widen = axe ? Math.max(0, 1 - (z - at) / 4) : 0;
      eye.set(x + side * (3.68 + widen), e.worldY + 1.39, at + (axe ? 0.75 : 1.73));
      look.set(x, e.worldY + 1.12, at + 0.32 + widen * 0.33);
      stageCamera({ pos: eye, look, fov: 42, glide: Infinity }, true);
      await lab.step(2);
      // Read the canvas before any still presents and clears the same frame.
      if (capture) await capture();
      if (heldHour() !== 12) throw Error('Bandit film lost the midday hold at frame ' + i);
      for (const p of G.projectiles) if (p.hostile && p.shooter === bow && p.alive) {
        arrows.add(p);
        if (p.trail?.rate && p.trail.size) traced.add(p);
      }
      if (axe) {
        if (!e.action && e.vel.length() > 2.5) approach++;
        if (e.action && e.action.dur > e.def.windup + e.def.recover) {
          if (e.action.t < e.action.dur * 0.46) rush++;
          else recovery++;
          if (swingTrailsOf(e.model).some(mesh => mesh.visible)) {
            sweep++;
            if (sweep === 4) moments.push(await lab.screenNow('Cleaver in flight'));
          }
        }
      } else if (bow.brain.pairs && Math.abs(bow.vel.x) > 0.6) stepAway++;
      if ([39, 94, 150, 196, 230, 257].includes(i)) moments.push(await lab.screenNow('Road ' + i));
    }
    const text = 'Arrows ' + arrows.size + ', pairs ' + (bow.brain.pairs ?? 0) + ', reposition ' + stepAway
      + ', traced ' + traced.size + ', approach ' + approach + ', rush ' + rush + ', sweep ' + sweep
      + ', recovery ' + recovery + ', damage ' + (before - hero.life);
    const ok = arrows.size >= 2 && traced.size === arrows.size && bow.brain.pairs && stepAway
      && approach && rush && sweep >= 4 && recovery && hero.life < before;
    return { text, problems: ok ? [] : ['Missing bandit action: ' + text], moments };
  } finally {
    stageCamera(null, true);
    showUi(true);
  }
}
