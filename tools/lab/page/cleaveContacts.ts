// Observe damage independently of the game's contact solver. Sample the
// rendered sword at a grid of points on its way between two poses.
import type { Enemy } from '../../../src/entities/enemy';
import type { Lab } from './lab';
import { Vec3 } from './sceneApi';

function blades(lab: Lab) {
  return (lab.model.swung ?? []).map(({ to }) => ({
    wrist: to.parent!.getWorldPosition(new Vec3()),
    tip: to.getWorldPosition(new Vec3()),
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

/** Match life loss to actual edge travel, even on later contacts of the same swing. */
export class ContactReview {
  private previous: ReturnType<typeof blades> = [];
  private cast?: object;
  private victims = new Set<Enemy>();
  private notes: string[] = [];
  readonly faults: string[] = [];

  before(lab: Lab, foes: Enemy[]) {
    const bodies = foes.map(foe => new Vec3(foe.pos.x, foe.worldY, foe.pos.z));
    const life = foes.map(foe => foe.life);
    return (frame: number, canary: boolean) => {
      const now = blades(lab);
      const attack = lab.player.casting;
      if (this.cast !== attack) {
        this.victims.clear();
        this.cast = attack ?? undefined;
      }
      for (let n = 0; n < foes.length; n++) {
        const foe = foes[n];
        if (foe.life >= life[n]) continue;
        const name = frame + 'f #' + (n + 1);
        if (this.victims.has(foe)) this.faults.push(name + ' hit twice by one cut');
        this.victims.add(foe);
        const action = attack?.motion;
        const lead = action?.side === -1 ? 1 : 0;
        const hands = action?.cut === 'overhead' ? [0, 1] : [lead];
        const distance = (p: Vec3) => hands.map(hand =>
          clearance(this.previous, now, p, foe.radius, foe.height, hand));
        const gaps = distance(bodies[n]);
        const gap = Math.min(...gaps);
        const hand = hands[gaps.indexOf(gap)];
        const move = action?.tight ? 'fold' : action?.cut;
        this.notes.push(name + ' ' + move + (hand ? ' L ' : ' R ') + Math.round(100 * gap) + 'cm');
        if (!(gap <= 0.13)) this.faults.push(name + ' damage outside blade path');
        if (canary && Math.min(...distance(bodies[n].clone().add(new Vec3(5, 0, 0)))) <= 0.13) {
          this.faults.push('missed detached victim');
        }
      }
      this.previous = now;
    };
  }

  report(): string {
    return 'Blade clearance at damage (inside < 0) ' + this.notes.join(', ');
  }
}
