// Repeat the same three inputs with fixed and persistent addresses. Work counts
// stay comparable on a shared machine even when wall time and GPU clocks do not.
import { cameraTargetZoom, cameraYaw, cameraZoom, faceCamera, setZoom } from '../../../src/core/renderer';
import { portalPlace } from '../../../src/data/village';
import type { RustCommand } from './rustEngine';
import { G } from '../../../src/state';
import type { Bridge } from '../../../src/engine/bridge';
import type { Frame } from './lab';

const phases = ['walk', 'turn', 'zoom'];
const counts = () => ({ frames: 0, solid: 0, reused: 0, lost: 0, objects: 0, bones: 0 });

/** Camera displacement and device work over three consecutive phases of one route. */
export class MotionCounts {
  private readonly start = G.player.pos.clone();
  private readonly yaw = cameraYaw();
  private readonly target = cameraTargetZoom();
  private readonly zoom = cameraZoom();
  private readonly totals = phases.map(counts);
  private readonly visits = [0, 0, 0];
  private readonly active = [0, 0, 0];
  private phase = 0;
  private walked = 0;
  private turned = 0;
  private zoomed = 0;

  private readonly gate = portalPlace('crypt');
  private readonly foes: { foe: typeof G.enemies[number]; start: typeof G.player.pos }[] = [];

  constructor(private readonly command: RustCommand) {
    if (command.fight) {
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
    if (!this.phase) return { keys: ['w'] };
    if (this.phase === 1) faceCamera(this.yaw - Math.PI + (p - 1) * Math.PI / 2);
    else setZoom(this.zoom < 1.1 ? 1.5 : 0.8);
    if (!this.command.fight) return {};
    let closest = Infinity;
    let target;
    for (const { foe } of this.foes) {
      if (!foe.alive) continue;
      const distance = foe.pos.distanceTo(G.player.pos);
      if (distance < closest) {
        closest = distance;
        target = foe;
      }
    }
    // Draw through the turn and release on zoom. Holding the button throughout
    // leaves the ranger with an arrow on the string for the entire measurement.
    const aim = target?.pos.clone().setY(target.pos.y + target.height * 0.55);
    return { m0: this.phase === 1, aim };
  }

  restore(): void {
    setZoom(this.target);
    faceCamera(this.yaw - Math.PI);
  }

  read(bridge: Bridge): void {
    const [solid, reused, lost, objects, bones] = bridge.handle.command_counts();
    const c = this.totals[this.phase];
    c.frames++;
    c.solid += solid;
    c.reused += reused;
    c.lost += lost;
    c.objects += objects;
    c.bones += bones;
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
    const action: string[] = [];
    if (this.command.fight) {
      const moved = this.foes.filter(({ foe, start }) => foe.pos.distanceTo(start) > 0.05).length;
      const hurt = this.foes.filter(({ foe }) => !foe.alive || foe.life < foe.maxLife).length;
      action.push(`  fight: ${moved}/${this.foes.length} foes moved, ${hurt} hurt`);
      if (this.foes.length !== this.command.foes || !moved || !hurt) {
        problems.push('the fight did not happen as set up');
      }
    }
    const reads = this.visits.map((v, i) =>
      (v / this.command.frames).toFixed(1) + '/' + Math.round(this.active[i] / this.command.frames));
    return [
      `  ${this.command.fixed ? 'fixed' : 'persistent'} ranges, ${this.walked.toFixed(2)} m, `
        + `${this.turned.toFixed(2)} rad, zoom change ${this.zoomed.toFixed(2)}`,
      ...action,
      ...this.totals.map((c, i) => `  ${phases[i]}: ${c.reused}/${c.solid} reused, ${c.lost} invalidated, `
        + `${Math.round(c.objects / c.frames)} object and ${Math.round(c.bones / c.frames)} bone bytes/frame`),
      '  visited/active per frame (materials, geometries, instances) ' + reads.join(', '),
    ];
  }
}
