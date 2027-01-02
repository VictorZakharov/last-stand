import { gap, trails } from '../data/forestTrails';
import { G } from '../state';
import { wasPressed, spendPress } from '../core/input';
import { spawnEnemy } from '../entities/spawner';
import type { Enemy } from '../entities/enemy';
import { banner } from '../ui/hud';
import type { WagonStage } from '../world/castle/wagonStage';
import { offerUseWhen, takeKeyWhen } from './keyTakers';
import { memories } from './neighbourMemory';
import { AID_REACH, patientFootprint, RoadsideCare } from './forestCare';

let visit = 0, nearby: ForestHunt | undefined;
takeKeyWhen(() => !!nearby);
offerUseWhen(() => {
  const crossing = nearby;
  return crossing ? { verb: 'Give aid', use: () => crossing.aid() } : null;
});

/** The trail belongs to one crossing, independently of the ambush clock.
 * The player can leave without hunting. Never count the wolf as a wagon raider. */
export class ForestHunt {
  readonly index = visit++ % trails.length;
  readonly sites = trails[this.index];
  wolf?: Enemy;
  private care = new RoadsideCare();
  private release: () => void;
  hunted = false;
  private pendingHunt = false;
  private clue = false;
  private sleeve = false;
  private asked = false;

  constructor(private stage: WagonStage, private wave: number) {
    const { home, side } = this.sites.traveller;
    this.release = patientFootprint(stage.obstacles, home, side);
    stage.forest.begin(this.index);
  }

  aid() {
    if (nearby !== this || !G.player.alive || G.player.inScene || G.menuOpen || G.arena.room !== 'wagon') return;
    if (!this.care.start(G.player.pos, this.sites.traveller.home)) return;
    nearby = undefined;
    G.player.walkTo = null;
    banner('Binding the wound', 'Stay beside the traveller while he secures the linen');
  }

  step(dt: number, quiet: boolean) {
    const { wolf, traveller } = this.sites;
    const hero = G.player, p = hero.pos;
    nearby = undefined;
    const safe = hero.alive && !hero.inScene && quiet && (!this.wolf?.alive || gap(this.wolf.pos, p) > 13);
    const binding = this.care.active;
    const saved = this.care.step(G.menuOpen ? 0 : dt, p, traveller.home, safe);
    this.stage.forest.step(dt, G.time, p, this.care.progress, safe);
    if (saved) {
      memories(G.profile).rescued = true;
      hero.heal(hero.healthCap * 0.15);
      banner('Traveller safe', '“Share my provisions, friend. I can manage from here.”');
    } else if (binding && !this.care.active) {
      this.asked = false;
      if (safe) banner('Aid interrupted', 'Return to the traveller to finish');
    }
    if (!hero.alive || hero.inScene || G.menuOpen) return;
    if (!this.wolf && gap(p, wolf.home) < 29) {
      const { x, z } = wolf.home;
      const e = spawnEnemy('roadWolf', p.clone().set(x, 0, z),
        { wave: this.wave, facing: -wolf.side * Math.PI / 2, training: false, staged: true });
      e.invulnerable = false;
      const nose = wolf.points[2];
      Object.assign(e.brain, { trial: 1, denX: x, denZ: z, noseX: nose.x, noseZ: nose.z });
      this.wolf = e;
    }
    if (this.wolf && !this.hunted && !this.wolf.alive) {
      this.hunted = true;
      this.pendingHunt = true;
      memories(G.profile).hunted = true;
      hero.heal(hero.healthCap * 0.08);
    }
    if (!quiet) return;
    // A kill in an ambush still counts, but never replace the warning
    // about the raiders or claim that a live fight is safe.
    if (this.pendingHunt && !binding && !saved) {
      this.pendingHunt = false;
      banner('Wolf hunt complete', 'The grey wolf is down');
    }
    if (!this.clue && !this.hunted && gap(p, wolf.points[0]) < 3) {
      this.clue = true;
      banner('Fresh pawprints', 'Follow the tracks off the road to hunt the grey wolf');
    }
    if (!safe || this.care.done || this.care.active) return;
    const d = gap(p, traveller.home);
    if (d <= AID_REACH) {
      nearby = this;
      if (!this.asked) banner('Wounded traveller', 'Press E or tap Give aid to help him');
      this.asked = true;
      if (wasPressed('e')) { spendPress('e'); this.aid(); }
    } else {
      if (!this.asked && !this.sleeve && gap(p, traveller.points[0]) < 2.9) {
        banner('A torn sleeve', 'Follow the uneven footprints to the wounded traveller');
        this.sleeve = true;
      }
      if (d > 3.8) this.asked = false;
    }
  }
  pause() {
    if (nearby === this) nearby = undefined;
    this.care.step(0, G.player.pos, this.sites.traveller.home, false);
    this.asked = false;
  }

  leave() {
    if (nearby === this) nearby = undefined;
    this.release();
    this.stage.forest.end();
    const wolf = this.wolf;
    this.wolf = undefined;
    return wolf;
  }
}
