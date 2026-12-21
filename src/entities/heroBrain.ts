// An AI hero's brain (Versus: data/aiHeroes.ts, game/aiHeroes.ts): what a player's hands would do, said as keys. It
// holds and lets go of the hero's own skill keys, aims and walks, and `Player.handleInput` reads them as it reads a
// player's (`BrainKeys`), so the hero casts by the same rules: his cooldowns, his energy, his skills' own aims. Run
// on the game that simulates the fight alone. Its level says how well it plays: how quickly it decides, how far its
// aim strays and leads, how often it uses more than its first skill, whether it keeps its distance, strafes, drinks
// a draught, raises a partner and picks its foe.
import { G } from '../state';
import { BrainKeys } from './heroKeys';
import { controlFor } from './possessed';
import { COOP } from '../data/balance';
import { AI_HERO, type AiLevel } from '../data/aiHeroes';
import { SKILL_KEYS } from '../loot/loadoutFit';
import type { Player, KnownSkill } from './player';
import type { Enemy } from './enemy';
import type { SkillDef, SkillKey } from '../types';

/** A spot on the floor. */
interface Spot { x: number; z: number }

/** How far a skill strikes from the hero (m): its own range, a shot's flight, else a blow's reach. */
export function rangeOf(def: SkillDef): number {
  if (def.range) return def.range;
  if (def.speed) return 18;
  return Math.max(2.6, (def.radius ?? 0) + 1.2, def.length ?? 0);
}

/** What a brain does with a skill as it decides: when it's of use, it's pressed. */
type SkillUse = 'attack' | 'drink' | 'heal' | 'guard' | 'buff' | 'dash';

/** The use a skill is put to, by what its data says it is. */
export function useOf(def: SkillDef): SkillUse {
  if (def.tags.includes('consumable')) return 'drink';
  if (def.tags.includes('healing') || def.heal || def.healPct) return 'heal';
  if (def.tags.includes('defense')) return 'guard';
  if (def.tags.includes('buff')) return 'buff';
  if (def.tags.includes('movement')) return 'dash';
  return 'attack';
}

/** How long a skill's key is held when the brain uses it (s): a bow drawn to near its full, a channel a while, a
 *  press a moment. */
function holdFor(def: SkillDef, rand: () => number, timing = 0.15): number {
  if (def.draw) return def.draw * Math.max(0.35, 1 + (rand() * 2 - 1) * timing);
  // (a channel held past its opening, which deals nothing: Void Lance's beam comes 0.75 s in, and held 1 to 2 s it
  // dealt a fraction of a bolt's)
  if (def.channel) return (def.opening ?? 0) + AI_HERO.channelFor * (0.8 + rand() * 0.4);
  return 0.12;
}

export class HeroBrain {
  readonly keys = new BrainKeys();
  /** the foe it fights now */
  foe: Enemy | null = null;
  /** when each key it holds is let go (game time) */
  private readonly held = new Map<SkillKey, number>();
  /** keys let go this frame: none is held again before the hero has read it up */
  private readonly letGo = new Set<SkillKey>();
  /** when each key beyond the first was last pressed (game time) */
  private readonly triedAt = new Map<SkillKey, number>();
  /** a skill decided on, pressed at the next gap between shots and blows */
  private skillWanted = false;
  /** till its next decision (s) */
  private thinkIn = 0;
  /** where its aim strays to from the foe, rolled at each decision (m) */
  private readonly stray: Spot = { x: 0, z: 0 };
  /** where it aims now, easing after the foe as its hand would */
  private readonly aim: Spot = { x: 0, z: 0 };
  /** its strafe's way (1 or -1) and when it turns */
  private side = 1;
  private sideUntil = 0;
  /** where it stood a while ago, and since when: held in one place, it steps aside */
  private readonly was: Spot = { x: 0, z: 0 };
  private wasAt = 0;
  private asideUntil = 0;
  private asideWay: Spot = { x: 0, z: 0 };
  /** till when its aim stays where a skill put it (a dash away, a heal at his feet) */
  private aimHeldUntil = 0;

  constructor(readonly hero: Player, readonly level: AiLevel, private readonly rand: () => number) {}

  /** Each frame before the hero's update: its keys for this frame. */
  frame(dt: number): void {
    this.keys.frameDone();
    this.letGo.clear();
    const p = this.hero;
    if (!p.active) {
      this.letAll();
      this.keys.walk(0, 0);
      p.raising = -1;
      return;
    }
    for (const [key, until] of this.held) {
      // (a key waiting in the hero's queue for him to be free: its hold runs from its cast's start, as a player's
      // draw does, or the shot was loosed short)
      if (p.queuedKey === key && p.casting?.key !== key) {
        this.held.set(key, until + dt);
        continue;
      }
      if (G.time < until) continue;
      this.release(key);
    }
    this.thinkIn -= dt;
    if (this.thinkIn <= 0 || (this.foe && !this.foe.alive)) {
      this.thinkIn = this.level.think * (0.8 + this.rand() * 0.4);
      this.decide();
    }
    if (this.raiseDowned()) return;
    this.follow(dt);
    this.walk();
    this.strike();
  }

  /** Every key let go (a run left, the hero down). */
  letAll(): void {
    for (const key of [...this.held.keys()]) this.release(key);
  }

  // --- deciding -------------------------------------------------------------------------------------------------
  /** A decision: the foe to fight, where its aim strays, and a skill beyond the first if one is of use now. */
  private decide(): void {
    this.foe = this.pickFoe();
    const spread = this.level.miss * (0.4 + this.rand() * 0.6);
    const turn = this.rand() * Math.PI * 2;
    this.stray.x = Math.cos(turn) * spread;
    this.stray.z = Math.sin(turn) * spread;
    if (G.time >= this.sideUntil) {
      this.side = this.rand() < 0.5 ? -1 : 1;
      this.sideUntil = G.time + 1 + this.rand() * 1.5;
    }
    // (a skill goes off between shots and blows, when no key is held: `strike`)
    if (this.rand() < this.level.skills) this.skillWanted = true;
    else this.drinkIfLow();
  }

  /** The foe it goes for: the nearest it sees, or where the level picks, the weakest near and a player's foe first. */
  private pickFoe(): Enemy | null {
    const p = this.hero;
    let best: Enemy | null = null;
    let bestScore = Infinity;
    const first = p.skillAt('mouse0')?.def;
    const reach = first ? rangeOf(first) + 2 : Infinity;
    for (const e of G.enemies) {
      if (!e.alive || e.spawning > 0 || e.standIn || e.ally || e.def.dummy) continue;
      const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
      if (d > AI_HERO.sees) continue;
      let score = d;
      // (the weakest first, and a foe a player drives, among those he can strike without walking off: a melee hero
      // sent after the weakest across a crowd walked more than he struck)
      if (this.level.picks && d <= reach) score -= (1 - e.life / e.maxLife) * 6 + (controlFor(e.id) ? 5 : 0);
      // (the foe it fights now kept unless another is plainly better: re-picked at each decision by a hair, a quick
      // level's aim went from foe to foe and never settled)
      if (e === this.foe) score -= AI_HERO.keepFoe;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  /** A skill beyond the first used if one is ready and of use now (one a decision). */
  private useSkill(): void {
    const p = this.hero;
    // (one wanted while a shot is drawn or a blow is under way: its key held on until the hero is free for it, as a
    // player holds it, nothing else drawn meanwhile)
    if (p.channel && !p.channel.skill.def.block) return;
    const foe = this.foe;
    const near = this.foesWithin(7);
    const d = foe ? this.distanceTo(foe) : Infinity;
    const melee = this.melee();
    // (its biggest first: the skills on the longest cooldowns, the ones with none, a fan shot, for the gaps)
    for (const key of this.byCooldown()) {
      // (a key let go this frame stays up for it: pressed again at once, the hero never saw it let go, and a drawn shot
      // was held on and never loosed)
      if (key === 'mouse0' || this.held.has(key) || this.letGo.has(key)) continue;
      const skill = p.skillAt(key);
      if (!skill || !this.ready(skill)) continue;
      // (a key tried a moment ago is let be: its cast may have been refused, and holding it again wastes the time)
      if (G.time - (this.triedAt.get(key) ?? -Infinity) < AI_HERO.retryAfter) continue;
      const use = useOf(skill.def);
      const life = p.life / p.stats.maxLife;
      const wanted =
        use === 'drink' ? life < this.level.heals
        : use === 'heal' ? life < 0.55
        : use === 'guard' ? this.level.picks && life < AI_HERO.guardBelow && this.blowSeenComing()
        : use === 'buff' ? near >= 2 || (!!foe && d < rangeOf(p.skillAt('mouse0')?.def ?? skill.def))
        : use === 'dash' ? !!foe && (melee ? d > 7 && d < 16 : this.level.spacing && d < AI_HERO.tooNear)
        : !!foe && d <= rangeOf(skill.def) && d >= (skill.def.minRange ?? 0) && this.worthIt(skill.def, foe);
      if (!wanted) continue;
      // (a dash away from the foe for a ranged hero, at it for a melee one; a heal at his own feet)
      if (use === 'dash' && !melee && foe) this.aimAway(foe);
      if (use === 'heal' || use === 'drink') this.keys.aimAt(p.pos, null);
      if ((use === 'dash' && !melee) || use === 'heal' || use === 'drink') this.aimHeldUntil = G.time + 0.3;
      // (a guard held through the blow it was raised for, never a while on: it covers his front alone, and slows him)
      this.press(key, use === 'guard' ? AI_HERO.guardFor : holdFor(skill.def, this.rand, this.level.timing));
      this.triedAt.set(key, G.time);
      return;
    }
  }

  /** A draught drunk when his health is low, whatever the level's use of skills. */
  private drinkIfLow(): void {
    const p = this.hero;
    if (p.life / p.stats.maxLife >= this.level.heals) return;
    for (const key of SKILL_KEYS) {
      const skill = p.skillAt(key);
      if (!skill || useOf(skill.def) !== 'drink' || !this.ready(skill)) continue;
      this.press(key, 0.12);
      return;
    }
  }

  /** Whether a foe before him, in his sight, is winding a blow up at him: a guard raised for what he sees coming, as a
   *  player would, never for a blow from behind or a shot (from the owner: the AI "should be fair"). */
  private blowSeenComing(): boolean {
    const p = this.hero;
    const lookX = Math.sin(p.facing);
    const lookZ = Math.cos(p.facing);
    for (const e of G.enemies) {
      const a = e.action;
      if (!e.alive || !a || e.target !== p || (a.name !== 'attack' && a.name !== 'slam')) continue;
      if (e.def.range > AI_HERO.swingReach || a.t > e.def.windup) continue;
      const dx = e.pos.x - p.pos.x;
      const dz = e.pos.z - p.pos.z;
      const far = Math.hypot(dx, dz);
      if (far > e.def.range + e.radius + p.radius + 0.5) continue;
      if ((dx * lookX + dz * lookZ) / (far || 1) < Math.cos(AI_HERO.sight)) continue;
      return true;
    }
    return false;
  }

  /** The keys beyond the first, their skills' cooldowns the longest first. */
  private byCooldown(): SkillKey[] {
    const p = this.hero;
    const cooldownOf = (key: SkillKey): number => p.skillAt(key)?.def.cooldown ?? 0;
    return SKILL_KEYS.filter((key) => key !== 'mouse0').sort((a, b) => cooldownOf(b) - cooldownOf(a));
  }

  /** Whether a skill can be cast now: its cooldown over and the energy for it. */
  private ready(skill: KnownSkill): boolean {
    const p = this.hero;
    return p.cooldownLeft(skill.def.impl) <= 0 && p.energy >= p.costOf(skill.def);
  }

  // --- each frame -----------------------------------------------------------------------------------------------
  /** Its aim eased after the foe, led by the foe's way and strayed as decided. */
  private follow(dt: number): void {
    const foe = this.foe;
    if (!foe) return;
    const p = this.hero;
    const first = p.skillAt('mouse0')?.def;
    const d = this.distanceTo(foe);
    // (a shot leads the foe by its flight; a blow lands where it stands)
    const flight = first?.speed ? d / first.speed : 0.25;
    const lead = this.level.lead * flight;
    const far = Math.max(0.5, d / 10);
    const tx = foe.pos.x + foe.vel.x * lead + this.stray.x * far;
    const tz = foe.pos.z + foe.vel.z * lead + this.stray.z * far;
    const k = 1 - Math.exp(-this.level.track * dt);
    this.aim.x += (tx - this.aim.x) * k;
    this.aim.z += (tz - this.aim.z) * k;
    // (on the foe's body where the aim lands on it: the shot then goes at the body, as a player's does)
    const onBody = Math.hypot(this.aim.x - foe.pos.x, this.aim.z - foe.pos.z) < foe.radius;
    if (G.time >= this.aimHeldUntil) this.keys.aimAt(this.aim, onBody ? foe : null);
  }

  /** Where it walks: to its foe's reach, its distance kept, stepped aside while held, the arena's middle with no foe. */
  private walk(): void {
    const p = this.hero;
    let wx = 0, wz = 0;
    const foe = this.foe;
    if (!foe) {
      const d = Math.hypot(p.pos.x, p.pos.z);
      if (d > 6) { wx = -p.pos.x / d; wz = -p.pos.z / d; }
    } else {
      const dx = foe.pos.x - p.pos.x, dz = foe.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      const ux = dx / d, uz = dz / d;
      const reach = rangeOf(p.skillAt('mouse0')?.def ?? ({} as SkillDef));
      const want = this.melee() ? reach * AI_HERO.closeTo + foe.radius : Math.min(reach * 0.9, AI_HERO.keeps);
      const crowd = this.level.spacing && this.melee() ? this.crowdOn() : null;
      // (up close, a crowd on him is left from its edge: he steps out of its middle and fights the foes as they
      // come one or two at a time, as a player does)
      if (crowd) { wx = crowd.x; wz = crowd.z; }
      else if (d > want) { wx = ux; wz = uz; }
      else if (this.level.spacing && !this.melee() && this.nearestFoe() < AI_HERO.tooNear) { wx = -ux; wz = -uz; }
      // (a ranged hero strafes as he shoots; one up close keeps to his foe, whom a strafe would take him off)
      if (this.level.strafe && !this.melee()) {
        wx += -uz * this.side * 0.6;
        wz += ux * this.side * 0.6;
      }
    }
    [wx, wz] = this.unstuck(wx, wz);
    const len = Math.hypot(wx, wz);
    if (len > 1) { wx /= len; wz /= len; }
    this.keys.walk(wx, wz);
  }

  /** Held in one place while it walks: a step aside a while, its way turned a quarter. */
  private unstuck(wx: number, wz: number): [number, number] {
    const p = this.hero;
    if (G.time < this.asideUntil) return [this.asideWay.x, this.asideWay.z];
    if (Math.hypot(wx, wz) < 0.1 || Math.hypot(p.pos.x - this.was.x, p.pos.z - this.was.z) > 0.4) {
      this.was.x = p.pos.x;
      this.was.z = p.pos.z;
      this.wasAt = G.time;
      return [wx, wz];
    }
    if (G.time - this.wasAt < AI_HERO.stuckAfter) return [wx, wz];
    const turn = this.rand() < 0.5 ? -1 : 1;
    this.asideWay = { x: -wz * turn, z: wx * turn };
    this.asideUntil = G.time + AI_HERO.stepAside;
    this.wasAt = G.time + AI_HERO.stepAside;
    return [this.asideWay.x, this.asideWay.z];
  }

  /** The first skill held while the foe is in its reach (a bow drawn and loosed, a blow after a blow). */
  private strike(): void {
    const foe = this.foe;
    const first = this.hero.skillAt('mouse0');
    if (!foe || !first || this.held.has('mouse0') || this.letGo.has('mouse0')) return;
    // (another key held: its skill goes first, nothing drawn over it)
    if (this.held.size > 0) return;
    // (a skill wanted goes now, between shots and blows, as a player casts one)
    if (this.skillWanted) {
      this.skillWanted = false;
      this.useSkill();
      if (this.held.size > 0) return;
    }
    if (this.distanceTo(foe) > rangeOf(first.def) * 1.05 + foe.radius) return;
    this.press('mouse0', holdFor(first.def, this.rand, this.level.timing));
  }

  /** A partner down nearby raised, where the level does and no foe is close: walked to, then the revive held. */
  private raiseDowned(): boolean {
    const p = this.hero;
    p.raising = -1;
    if (!this.level.raises || this.nearestFoe() < 5) return false;
    let down: Player | null = null, dd = 12;
    for (const q of G.players) {
      if (q === p || !q.downed || !q.inRun) continue;
      const d = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z);
      if (d < dd) { dd = d; down = q; }
    }
    if (!down) return false;
    this.letAll();
    if (dd < COOP.reviveRange * 0.8) {
      this.keys.walk(0, 0);
      p.raising = down.slot;
    } else this.keys.walk((down.pos.x - p.pos.x) / dd, (down.pos.z - p.pos.z) / dd);
    return true;
  }

  // --- helpers --------------------------------------------------------------------------------------------------
  private press(key: SkillKey, seconds: number): void {
    this.keys.hold(key);
    this.held.set(key, G.time + seconds);
  }
  private release(key: SkillKey): void {
    this.keys.letGo(key);
    this.held.delete(key);
    this.letGo.add(key);
  }
  /** Its aim turned from the foe (a dash away). */
  private aimAway(foe: Enemy): void {
    const p = this.hero;
    this.keys.aimAt({ x: p.pos.x * 2 - foe.pos.x, z: p.pos.z * 2 - foe.pos.z }, null);
  }
  /** Whether it fights up close: its first skill's reach is a blow's. */
  private melee(): boolean {
    const first = this.hero.skillAt('mouse0')?.def;
    return !!first && rangeOf(first) < 6;
  }
  private distanceTo(e: Enemy): number {
    return Math.hypot(e.pos.x - this.hero.pos.x, e.pos.z - this.hero.pos.z);
  }
  private nearestFoe(): number {
    let least = Infinity;
    for (const e of G.enemies) {
      if (!e.alive || e.standIn || e.ally || e.def.dummy) continue;
      least = Math.min(least, this.distanceTo(e));
    }
    return least;
  }
  /** Whether an attack is worth its time over the first skill: at a level that picks, an area's only where it
   *  takes `AI_HERO.areaFor` foes or more (round him for one cast round himself, round the foe for one cast at a
   *  spot), as a strong player keeps a spin or a nova for a crowd; at the others, any. */
  private worthIt(def: SkillDef, foe: Enemy): boolean {
    if (!this.level.picks || !def.radius) return true;
    const p = this.hero;
    const at = def.range ? foe.pos : p.pos;
    let count = 0;
    for (const e of G.enemies) {
      if (!e.alive || e.standIn || e.ally || e.def.dummy) continue;
      if (Math.hypot(e.pos.x - at.x, e.pos.z - at.z) <= def.radius + e.radius) count++;
    }
    return count >= AI_HERO.areaFor;
  }

  /** The way out of the crowd on him (from the middle of the foes within `AI_HERO.crowd.near`), where there are
   *  `AI_HERO.crowd.most` or more of them; else none. */
  private crowdOn(): Spot | null {
    const p = this.hero;
    let count = 0;
    let awayX = 0;
    let awayZ = 0;
    for (const e of G.enemies) {
      if (!e.alive || e.standIn || e.ally || e.def.dummy) continue;
      const dx = p.pos.x - e.pos.x;
      const dz = p.pos.z - e.pos.z;
      const far = Math.hypot(dx, dz) || 1;
      if (far > AI_HERO.crowd.near) continue;
      count++;
      awayX += dx / far;
      awayZ += dz / far;
    }
    const length = Math.hypot(awayX, awayZ);
    if (count < AI_HERO.crowd.most || length < 0.01) return null;
    return { x: awayX / length, z: awayZ / length };
  }

  private foesWithin(m: number): number {
    let n = 0;
    for (const e of G.enemies) if (e.alive && !e.standIn && !e.ally && !e.def.dummy && this.distanceTo(e) < m) n++;
    return n;
  }
}
