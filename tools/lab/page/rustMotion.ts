// Repeat the same three inputs with fixed and persistent addresses. Work counts
// stay comparable on a shared machine even when wall time and GPU clocks do not.
import { cameraTargetZoom, cameraYaw, cameraZoom, faceCamera, setZoom } from '../../../src/core/renderer';
import { portalPlace } from '../../../src/data/village';
import type { RustCommand } from './rustEngine';
import { on } from '../../../src/events';
import { lastPerfFrame } from '../../../src/ui/perfHud';
import { G } from '../../../src/state';
import type { Bridge } from '../../../src/engine/bridge';
import type { Frame } from './lab';

const phases = ['walk', 'turn', 'zoom'];
const counts = () => ({
  frames: 0, solid: 0, reused: 0, lost: 0, objects: 0, bones: 0,
  whole: 0, writes: 0, measured: 0,
  recovered: 0, inspections: 0, reclaimed: 0,
  rows: 0, visible: 0, indices: 0, args: 0, indirect: 0,
});

/** Camera displacement and device work over three consecutive phases of one route. */
export class MotionCounts {
  private readonly start = G.player.pos.clone();
  private readonly yaw = cameraYaw();
  private readonly target = cameraTargetZoom();
  private readonly zoom = cameraZoom();
  private readonly totals = phases.map(counts);
  private readonly visits = [0, 0, 0];
  private readonly active = [0, 0, 0];
  private support = false;
  private phase = 0;
  private walked = 0;
  private turned = 0;
  private zoomed = 0;

  private readonly ahead = this.start.clone();
  private readonly aim = this.start.clone();
  // Recorded after the clock stops. Compare the whole trajectory, including frames without hits.
  readonly replay: number[][] = [];
  readonly details: string[] = [];
  private incoming = 0;
  private fired = false;
  private unlisten?: () => void;
  private readonly gate = portalPlace('crypt');
  private readonly foes: { foe: typeof G.enemies[number]; start: typeof G.player.pos }[] = [];

  constructor(private readonly command: RustCommand) {
    if (command.fight) {
      this.ahead.x -= 5 * Math.sin(this.yaw);
      this.ahead.z -= 5 * Math.cos(this.yaw);
      this.unlisten = on('playerHurt', amount => { this.incoming += amount; });
      for (const foe of G.enemies) {
        if (!foe.alive) continue;
        this.foes.push({ foe, start: foe.pos.clone() });
        foe.dazed = 0;
      }
    }
  }

  input(frame: number): Frame {
    const p = frame * 3 / this.command.frames;
    this.phase = Math.floor(p);
    const input: Frame = {};
    if (!this.phase) input.keys = ['w'];
    else if (this.phase === 1) faceCamera(this.yaw - Math.PI + (p - 1) * Math.PI / 2);
    else setZoom(this.zoom < 1.1 ? 1.5 : 0.8);
    if (!this.command.fight) return input;
    // Aim into the group while approaching. Once surrounded the nearest target
    // changes every step and can pass behind the bow before the shot leaves.
    let closest = Infinity;
    let target;
    for (const { foe } of this.foes) {
      if (!foe.alive) continue;
      const distance = foe.pos.distanceTo(this.ahead);
      if (distance < closest) {
        closest = distance;
        target = foe;
      }
    }
    if (target) input.aim = this.aim.copy(target.pos).setY(target.pos.y + target.height * 0.55);
    input.m0 = this.phase === 0;
    return input;
  }

  restore(): void {
    this.unlisten?.();
    setZoom(this.target);
    faceCamera(this.yaw - Math.PI);
  }

  read(bridge: Bridge): void {
    if (this.command.work) {
      const timing = lastPerfFrame();
      if (!timing) throw new Error('missing timing for the gameplay step');
      const { player = 0, enemies = 0, hud = 0 } = timing.stages;
      const { placeMs, walkMs, engineMs, newMeshes } = bridge.stats;
      const parts = [timing.upd, player, enemies, hud, timing.rnd, placeMs, walkMs, engineMs];
      this.details.push(parts.map(v => v.toFixed(1)).join(' ') + ' ' + newMeshes);
    }
    if (this.command.fight && G.player.casting?.fired) this.fired = true;
    if (this.command.replay && this.command.fight) {
      const hero = G.player;
      const fired = Boolean(hero.casting?.fired);
      const row = [hero.pos.x, hero.pos.y, hero.pos.z, hero.facing, hero.life, Number(fired),
        this.incoming, cameraYaw(), cameraZoom()];
      for (const { foe } of this.foes) {
        row.push(foe.pos.x, foe.pos.y, foe.pos.z, foe.facing, foe.life, Number(foe.alive));
      }
      this.replay.push(row);
    }
    const [solid, reused, lost, objects, bones, rows, visible, indices, args, indirect, support,
      recovered, inspections, reclaimed, wholeObjects, wholeIndices, wholeBones,
      objectWrites, indexWrites, boneWrites] = bridge.handle.command_counts();
    this.support = !!support;
    const c = this.totals[this.phase];
    // Older A/B packages stop after the pass counters. Never infer savings on those.
    if (wholeObjects !== undefined) {
      const range = (actual: number, whole: number, writes: number): void => {
        if (!(actual <= whole && writes <= 8 && Boolean(actual) === Boolean(writes))) {
          throw new Error(`invalid upload: ${actual}/${whole} bytes, ${writes} writes`);
        }
        c.whole += whole;
        c.writes += writes;
      };
      range(objects, wholeObjects, objectWrites);
      range(indices, wholeIndices, indexWrites);
      range(bones, wholeBones, boneWrites);
      c.measured++;
    }
    c.frames++;
    c.solid += solid;
    c.reused += reused;
    c.lost += lost;
    c.objects += objects;
    c.bones += bones;
    c.rows += rows;
    c.visible += visible;
    c.indices += indices;
    c.args += args;
    c.indirect += indirect;
    c.recovered += recovered;
    c.inspections += inspections;
    c.reclaimed += reclaimed;
    const v = bridge.draws.visits;
    this.visits[0] += v.materials;
    this.visits[1] += v.geometries;
    this.visits[2] += v.instances;
    bridge.draws.populations().forEach((n, i) => { this.active[i] += n; });
    if (this.phase === 0) {
      const { x, z } = this.gate;
      const pos = G.player.pos;
      this.walked = this.command.approach
        ? Math.hypot(this.start.x - x, this.start.z - z) - Math.hypot(pos.x - x, pos.z - z)
        : this.start.distanceTo(pos);
    }
    if (this.phase === 1) this.turned = Math.abs(this.yaw - cameraYaw());
    if (this.phase === 2) this.zoomed = Math.abs(this.zoom - cameraZoom());
  }

  lines(problems: string[]): string[] {
    if (!(this.walked > 0.05 && this.turned > 0.5 && this.zoomed > 0.02)) {
      problems.push('the walk, turn or zoom did not happen');
    }
    if (this.totals.some(c => !c.solid || c.reused > c.solid)) problems.push('no valid WebGPU solid draw counts');
    const { instances } = this.command;
    const passes = instances === 'shared' || instances === 'separate';
    if (passes && this.totals.some(c => !Number.isFinite(c.reclaimed))) problems.push('pass counters unavailable');
    if ((instances === 'direct' || instances === 'expanded') && this.totals.some(c => c.indirect || c.args)) {
      problems.push('indirect commands on a direct path');
    }
    if (instances && instances !== 'expanded' && this.command.village && !this.totals.some(c => c.visible)) {
      problems.push('the village route never drew a resident instance');
    }
    if (instances === 'expanded' && this.totals.some(c => c.rows || c.visible || c.indices)) {
      problems.push('the expanded baseline used resident rows');
    }
    const action: string[] = [];
    if (this.command.fight) {
      const moved = this.foes.filter(({ foe, start }) => foe.pos.distanceTo(start) > 0.05).length;
      const hurt = this.foes.filter(({ foe }) => !foe.alive || foe.life < foe.maxLife).length;
      action.push(`  fight: ${moved}/${this.foes.length} foes moved, ${hurt} hurt, hero fired ${this.fired}, `
        + `${Math.round(this.incoming)} damage taken`);
      if (this.foes.length !== this.command.foes || !moved || !this.fired || !(hurt || this.incoming > 0)) {
        problems.push('the fight did not happen as set up');
      }
    }
    const sum = (get: (c: ReturnType<typeof counts>) => number) =>
      this.totals.reduce((n, c) => n + get(c), 0);
    const uploads = sum(c => c.measured) === this.command.frames
      ? `whole-page -> submitted: ${sum(c => c.whole)} -> ${sum(c => c.objects + c.indices + c.bones)} bytes, `
        + `${sum(c => c.writes)} writes (objects, indices and bones)`
      : 'whole-page comparison unavailable on this engine';
    const reads = this.visits.map((v, i) =>
      (v / this.command.frames).toFixed(1) + '/' + Math.round(this.active[i] / this.command.frames));
    return [
      `  ${instances ?? (this.command.fixed ? 'fixed' : 'persistent')} ranges, ${this.walked.toFixed(2)} m, `
        + `${this.turned.toFixed(2)} rad, zoom change ${this.zoomed.toFixed(2)}`,
      ...action,
      `  ${uploads}`,
      ...this.totals.map((c, i) => `  ${phases[i]}: ${c.reused}/${c.solid} reused, ${c.lost} invalidated, `
        + `${Math.round(c.objects / c.frames)} object and ${Math.round(c.bones / c.frames)} bone bytes/frame`),
      ...(!instances ? [] : this.totals.map((c, i) => {
        const mean = (n: number) => Math.round(n / c.frames);
        return `  ${phases[i]} per frame: ${mean(c.rows)} resident, ${mean(c.visible)} references, `
          + `${mean(c.indices)} index + ${mean(c.args)} argument bytes, ${mean(c.objects + c.indices + c.args)} total `
          + `excluding bones, ${(c.indirect / c.frames).toFixed(1)} indirect draws (supported ${this.support})`;
      })),
      ...(!passes ? [] : this.totals.map((c, i) => {
        const mean = (n: number) => (n / c.frames).toFixed(1);
        return `  ${phases[i]} work/frame: ${mean(c.solid)} solid draws, `
          + `${mean(c.inspections)} full binding inspections, `
          + `${mean(c.recovered)} parked rows restored, ${mean(c.reclaimed)} argument slots restored`;
      })),
      '  visited/active per frame (materials, geometries, instances) ' + reads.join(', '),
    ];
  }
}
