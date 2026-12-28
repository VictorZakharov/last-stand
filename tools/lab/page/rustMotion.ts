// Repeat the same three inputs with fixed and persistent addresses. Work counts
// stay comparable on a shared machine even when wall time and GPU clocks do not.
import { cameraTargetZoom, cameraYaw, cameraZoom, faceCamera, setZoom } from '../../../src/core/renderer';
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

  constructor(private readonly frames: number, private readonly fixed: boolean) {}

  input(frame: number): Frame {
    const p = frame * 3 / this.frames;
    this.phase = Math.floor(p);
    if (!this.phase) return { keys: ['w'] };
    if (this.phase === 1) faceCamera(this.yaw - Math.PI + (p - 1) * Math.PI / 2);
    else setZoom(this.zoom < 1.1 ? 1.5 : 0.8);
    return {};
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
    if (this.phase === 0) this.walked = this.start.distanceTo(G.player.pos);
    if (this.phase === 1) this.turned = Math.abs(this.yaw - cameraYaw());
    if (this.phase === 2) this.zoomed = Math.abs(this.zoom - cameraZoom());
  }

  lines(problems: string[]): string[] {
    if (!(this.walked > 0.05 && this.turned > 0.5 && this.zoomed > 0.02)) {
      problems.push('the walk, turn or zoom did not happen');
    }
    if (this.totals.some(c => !c.solid || c.reused > c.solid)) problems.push('no valid WebGPU solid draw counts');
    const reads = this.visits.map((v, i) =>
      (v / this.frames).toFixed(1) + '/' + Math.round(this.active[i] / this.frames));
    return [
      `  ${this.fixed ? 'fixed' : 'persistent'} ranges, ${this.walked.toFixed(2)} m, ${this.turned.toFixed(2)} rad, `
        + `zoom change ${this.zoomed.toFixed(2)}`,
      ...this.totals.map((c, i) => `  ${phases[i]}: ${c.reused}/${c.solid} reused, ${c.lost} invalidated, `
        + `${Math.round(c.objects / c.frames)} object and ${Math.round(c.bones / c.frames)} bone bytes/frame`),
      '  visited/active per frame (materials, geometries, instances) ' + reads.join(', '),
    ];
  }
}
