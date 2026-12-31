// How an AI hero keeps out of what he sees coming (his brain: entities/heroBrain.ts): the marks and fires on the floor
// (combat/dangers.ts) and the shots in flight before him. He looks at each decision, so a level is as late as its
// `think`, and never at a shot from behind him or a prop (from the owner: the AI "should be fair", "they should not
// dodge projectiles they cannot see").
import { G } from '../state';
import { AI_HERO } from '../data/aiHeroes';
import { sideOf } from '../game/duelSides';
import { DANGERS, insideOf } from '../combat/dangers';
import type { Projectile } from '../combat/projectiles';
import { lineClear } from '../world/navigation';
import type { Player } from './player';
import type { Spot } from './heroSight';

/** Where a shot will be, a step of `AI_HERO.dodge.step` s at a time from now. */
type Flight = { reach: number; at: Spot[] };

export class HeroDangers {
  constructor(private readonly hero: Player) {}

  /** what walking on as he wanted would have cost him, and what the way last given him still does */
  threat = 0;
  left = 0;

  /** The way to walk instead of `wanted`, where that would take him into a danger and another spares him some of it
   *  (none: he walks as he wants). `last` is the way he took a moment ago, kept unless another is better. */
  wayClear(wanted: Spot, last: Spot | null, pace: number): Spot | null {
    const flights = this.flights();
    const asWanted = this.cost(wanted, pace, flights);
    this.threat = this.left = asWanted;
    if (asWanted <= 0) return null;
    const { ways, keep } = AI_HERO.dodge;
    let best: Spot | null = null;
    let least = asWanted;
    for (let turn = 0; turn < ways; turn++) {
      const angle = (turn / ways) * Math.PI * 2;
      const way = { x: Math.sin(angle), z: Math.cos(angle) };
      let cost = this.cost(way, pace, flights) + this.endsBadly(way, pace);
      // (of ways alike the nearest to where he was going)
      cost -= (way.x * wanted.x + way.z * wanted.z) * keep;
      if (last && last.x * way.x + last.z * way.z > 0.99) cost -= keep;
      if (cost < least) { best = way; least = cost; }
    }
    if (best) this.left = this.cost(best, pace, flights);
    return best;
  }

  /** The shots he sees coming, each by where it will be. */
  private flights(): Flight[] {
    const { pos, facing, radius } = this.hero;
    const { ahead, step, margin } = AI_HERO.dodge;
    const seen = Math.cos(AI_HERO.sight);
    const flights: Flight[] = [];
    for (const shot of G.projectiles) {
      if (!shot.alive) continue;
      // Practice uses ordinary hero projectiles, which aren't marked hostile.
      if (!shot.hostile && !(G.run?.duel?.practice && shot.by && sideOf(shot.by) !== sideOf(this.hero))) continue;
      const dx = shot.pos.x - pos.x, dz = shot.pos.z - pos.z, far = Math.hypot(dx, dz) || 1;
      if (far > shot.speed * ahead + 2) continue;
      if ((dx * Math.sin(facing) + dz * Math.cos(facing)) / far < seen) continue;
      if (!lineClear(pos.x, pos.z, shot.pos.x, shot.pos.z, 0.05)) continue;
      flights.push({ reach: shot.radius + radius + margin, at: flightOf(shot, ahead, step) });
    }
    return flights;
  }

  /** What walking `way` at `pace` costs him over the next `ahead` s: 1 for a shot that meets him or a blow that lands on
   *  him (`bossBlow`: a boss's), `burns` for each second on ground that hurts, less the sooner he's off it. */
  private cost(way: Spot, pace: number, flights: Flight[]): number {
    const { pos, radius } = this.hero;
    const { ahead, step, margin, burns, bossBlow } = AI_HERO.dodge;
    const steps = Math.round(ahead / step);
    const hit = new Set<object>();
    let cost = 0;
    for (let i = 0; i <= steps; i++) {
      const x = pos.x + way.x * pace * step * i, z = pos.z + way.z * pace * step * i, when = G.time + step * i;
      for (const flight of flights) {
        const at = flight.at[i];
        if (!at || hit.has(flight) || Math.hypot(at.x - x, at.z - z) > flight.reach) continue;
        hit.add(flight);
        cost += 1;
      }
      for (const danger of DANGERS) {
        if (when < danger.from || when >= danger.until || hit.has(danger)) continue;
        if (insideOf(danger, x, z) < -(radius + margin)) continue;
        if (danger.from > danger.made) { hit.add(danger); cost += danger.boss ? bossBlow : 1; }
        else cost += burns * step;
      }
    }
    return cost;
  }

  /** What a way costs for where it ends: beside a foe, or in the wall, where he goes nowhere. */
  private endsBadly(way: Spot, pace: number): number {
    const { pos } = this.hero;
    const { ahead, beside, wall } = AI_HERO.dodge;
    const x = pos.x + way.x * pace * ahead, z = pos.z + way.z * pace * ahead;
    const near = G.enemies.some((e) => e.alive && e.foeOf(this.hero) && Math.hypot(e.pos.x - x, e.pos.z - z) < e.radius + 1.5);
    const walled = Math.hypot(x, z) > Math.max(G.arena.radius - 1.5, Math.hypot(pos.x, pos.z));
    return (near ? beside : 0) + (walled ? wall : 0);
  }
}

/** Where a shot flies, on its arc as long as it bends (`Projectile.bend`). */
function flightOf(shot: Projectile, ahead: number, step: number): Spot[] {
  const at: Spot[] = [];
  let { x, z } = shot.pos;
  let heading = Math.atan2(shot.vel.x, shot.vel.z);
  const speed = Math.hypot(shot.vel.x, shot.vel.z);
  for (let t = 0; t <= ahead + 1e-6 && t < shot.life; t += step) {
    at.push({ x, z });
    if (shot.life - t > shot.straightens) heading += shot.bend * step;
    x += Math.sin(heading) * speed * step;
    z += Math.cos(heading) * speed * step;
  }
  return at;
}
