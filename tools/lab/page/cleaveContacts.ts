// Observe damage independently of the game's contact solver. Sample the
// rendered sword at a grid of points on its way between two poses.
import type { Enemy } from '../../../src/entities/enemy';
import type { Lab } from './lab';
import { Vec3 } from './sceneApi';

function blades(lab: Lab) {
  return (lab.model.swung ?? []).map(({ to }) => ({
    wrist: to.parent!.getWorldPosition(new Vec3()),
    // 'to' ends the trail a little short of the rendered point.
    tip: to.parent!.localToWorld(new Vec3(0, 1.12, 0)),
  }));
}

function clearance(before: ReturnType<typeof blades>, after: ReturnType<typeof blades>,
  body: Vec3, radius: number, height: number, hand: number) {
  const old = before[hand];
  const now = after[hand];
  if (!old || !now) return Infinity;
  let best = Infinity;
  const point = new Vec3();
  const tip = new Vec3();
  for (let i = 0; i <= 20; i++) {
    tip.copy(old.tip).lerp(now.tip, i / 20);
    for (let j = 5; j <= 40; j++) {
      point.copy(old.wrist).lerp(now.wrist, i / 20).lerp(tip, j / 40).sub(body);
      const above = Math.max(0, point.y - height, -point.y);
      best = Math.min(best, Math.hypot(point.x, above, point.z) - radius);
    }
  }
  return best;
}

/** Inspect the whole drawn segment on every pose, including the
 *  spare arm and follow-through. Use a dense grid, independent of the
 *  game's closest-point solve. The body is where it was at player.tick. */
function outside(blade: ReturnType<typeof blades>[number], body: Vec3, r: number, height: number) {
  const cap = Math.min(r, height / 2);
  let gap = Infinity;
  const point = new Vec3();
  for (let i = 6; i <= 56; i++) {
    point.copy(blade.wrist).lerp(blade.tip, i / 56).sub(body);
    const above = Math.max(0, point.y - height + cap, cap - point.y);
    gap = Math.min(gap, Math.hypot(point.x, above, point.z) - r);
  }
  return gap;
}

/** Match life loss to actual edge travel, even on later contacts of the same swing. */
export class ContactReview {
  private previous: ReturnType<typeof blades> = [];
  private cast?: object;
  private victims = new Set<Enemy>();
  private notes: string[] = [];
  private nearest = Infinity;
  private poses = 0;
  private intrusions = 0;
  private deepest = '';
  private contacts = 0;
  readonly faults: string[] = [];

  before(lab: Lab, foes: Enemy[]) {
    const bodies = foes.map(foe => new Vec3(foe.pos.x, foe.worldY, foe.pos.z));
    const life = foes.map(foe => foe.life);
    const heights = foes.map(foe => foe.alive && !foe.spawning
      ? (foe.duckedTop ?? foe.worldY + foe.height) - foe.worldY : 0);
    return (frame: number, canary: boolean, struck: Set<number>, posedGap?: number) => {
      const now = blades(lab);
      const attack = lab.player.casting;
      if (this.cast !== attack) {
        this.victims.clear();
        this.cast = attack ?? undefined;
      }
      for (let n = 0; n < foes.length; n++) {
        const foe = foes[n];
        if (heights[n] > 0) now.forEach((edge, hand) => {
          const gap = outside(edge, bodies[n], foe.radius, heights[n]);
          this.poses++;
          if (gap <= 0.055) this.contacts++;
          if (gap < -0.005) this.intrusions++;
          if (gap < this.nearest) {
            this.nearest = gap;
            const cm = (v: Vec3) => v.clone().sub(bodies[n]).toArray().map(x => Math.round(x * 100)).join('/');
            this.deepest = frame + 'f #' + (n + 1) + (hand ? ' L ' : ' R ') + attack?.motion?.cut
              + ' wrist→tip (cm) ' + cm(edge.wrist) + '→' + cm(edge.tip);
          }
          if (canary && this.poses === 1) {
            const centre = bodies[n].clone();
            centre.y += heights[n] / 2;
            if (outside({ wrist: centre, tip: centre }, bodies[n], foe.radius, heights[n]) > -foe.radius * 0.9) {
              this.faults.push('missed blade inside body');
            }
          }
        });
        if (foe.life >= life[n] || !struck.has(n)) continue;
        const name = frame + 'f #' + (n + 1);
        if (this.victims.has(foe)) this.faults.push(name + ' hit twice by one cut');
        this.victims.add(foe);
        const action = attack?.motion;
        const lead = action?.side === -1 ? 1 : 0;
        const hands = action?.style === 'single' ? [0] : action?.cut === 'overhead' ? [0, 1] : [lead];
        const distance = (p: Vec3) => hands.map(hand =>
          clearance(this.previous, now, p, foe.radius, foe.height, hand));
        const gaps = distance(bodies[n]);
        const posed = n === 0 && posedGap !== undefined;
        const gap = posed ? posedGap : Math.min(...gaps);
        const hand = posed ? 0 : hands[gaps.indexOf(gap)];
        const move = action?.tight ? 'fold' : action?.cut;
        this.notes.push(name + ' ' + move + (hand ? ' L ' : ' R ') + Math.round(100 * gap) + 'cm' + (posed ? ' posed' : ''));
        if (!(posed ? Math.abs(gap) <= 0.08 : gap <= 0.13)) this.faults.push(name + ' damage outside blade path');
        if (canary && Math.min(...distance(bodies[n].clone().add(new Vec3(5, 0, 0)))) <= 0.13) {
          this.faults.push('missed detached victim');
        }
      }
      this.previous = now;
    };
  }

  report(): string {
    const text = 'Surface ' + this.intrusions + '/' + this.poses + ' inside, ' + this.contacts
      + ' near, closest ' + Math.round(1000 * this.nearest) + 'mm at ' + this.deepest;
    if (!this.poses || !this.contacts || this.intrusions) this.faults.push(text);
    return 'Blade clearance at damage (inside < 0) ' + this.notes.join(', ') + '\n' + text;
  }
}
