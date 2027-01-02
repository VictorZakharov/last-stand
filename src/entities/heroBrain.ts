// An AI hero's brain (Versus: data/aiHeroes.ts, game/aiHeroes.ts): what a player's hands would do, said as keys. It
// holds and lets go of the hero's own skill keys, aims and walks, and `Player.handleInput` reads them as it reads a
// player's (`BrainKeys`), so the hero casts by the same rules: his cooldowns, his energy, his skills' own aims. Run
// on the game that simulates the fight alone. Its level says how well it plays: how quickly it decides, how far its
// aim strays and leads, how often it uses more than its first skill, whether it keeps its distance, strafes, raises
// a partner and picks its foe, and how low on Health it breaks off to drink a draught.
import { G } from '../state';
import { HeroAim } from './heroAim';
import { HeroCover, stopsAtProps } from './heroCover';
import { HeroFeet } from './heroFeet';
import { BrainKeys } from './heroKeys';
import { areaWorth, fightable, foesRound, volleysAfar, HeroSight } from './heroSight';
import { powerReady } from '../combat/powerStrike';
import { holdFor, isArea, rangeOf, rollOf, useOf } from './heroUses';
import { controlFor } from './possessed';
import { widestSwing, type Body } from '../combat/blowReach';
import { stareDue, type Stare } from '../combat/stares';
import { shotWorth, type Shot } from '../combat/shotReach';
import { COOP, PVP } from '../data/balance';
import { AI_HERO, type AiLevel } from '../data/aiHeroes';
import { SKILL_KEYS } from '../loot/loadoutFit';
import type { Player, KnownSkill } from './player';
import type { Enemy } from './enemy';
import type { SkillDef, SkillKey } from '../types';

/** the share of its cast at which a skill goes off, where its data says none (`SkillDef.fireAt`) */
const CAST_FIRES = 0.55;

export class HeroBrain {
  readonly keys = new BrainKeys();
  /** the foe it fights now */
  foe: Enemy | null = null;
  /** the foe its drawn shot or its area is best aimed at, while that skill is in hand (`bestMark`) */
  private mark: Enemy | null = null;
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
  /** where it aims (heroAim.ts) */
  private readonly aim: HeroAim;
  /** the foes about him as he sees them (heroSight.ts) */
  private readonly sight: HeroSight;
  /** what stands between him and his foe (heroCover.ts), and since when a drawn shot is held for a clear way */
  private readonly cover: HeroCover;
  private heldShut = 0;
  /** where he walks (heroFeet.ts) */
  private readonly feet: HeroFeet;
  /** how far off its foe's way it swings, to take in the most foes, looked for at each decision (rad), and the way
   *  that came to: kept while no other strikes more, whichever of them it fights */
  private swingTurn = 0;
  private swingWay: number | null = null;
  /** how much of that turn his hand has made: eased as his aim is */
  private turned = 0;
  /** till when its aim stays where a skill put it (a dash away, a heal at his feet) */
  private aimHeldUntil = 0;

  /** whether he's low on Health and getting away: no more fighting than what has caught him asks for, till he's
   *  healed (`AI_HERO.retreat`) */
  private low = false;

  /** the last stare he saw coming, and whether he minds it */
  private stare: Stare | null = null;
  private mindsIt = false;

  constructor(readonly hero: Player, readonly level: AiLevel, private readonly rand: () => number) {
    this.aim = new HeroAim(level, rand);
    this.sight = new HeroSight(hero);
    this.cover = new HeroCover(hero, this.sight);
    this.feet = new HeroFeet(hero, level, rand, this.sight, this.keys, this.cover);
  }

  /** Each frame before the hero's update: its keys for this frame. */
  frame(dt: number): void {
    this.keys.frameDone();
    this.letGo.clear();
    const p = this.hero;
    if (!p.active || p.truce) {
      this.letAll();
      this.keys.walk(0, 0);
      this.keys.foe = null;
      this.triedAt.clear();
      this.aimHeldUntil = this.heldShut = this.turned = 0;
      this.swingWay = null;
      this.foe = this.mark = null;
      this.thinkIn = 0;
      this.low = this.skillWanted = false;
      p.raising = -1;
      return;
    }
    if (this.turnsAway()) return;
    for (const [key, until] of this.held) {
      // (a key waiting in the hero's queue for him to be free, or an arrow still on its way from the quiver: its hold
      // runs from its draw's start, as a player's does, or the shot was loosed short. Read by whether the cast under
      // way was another key's, a shot waiting out the one before it on the same key ran its hold down)
      if (p.queuedKey === key || this.fetching(key)) {
        this.held.set(key, until + dt);
        continue;
      }
      // (a strike held to be a Power Strike goes as soon as it is one)
      if (G.time < until && !(key === 'mouse0' && p.casting?.brace?.peak)) continue;
      if (this.waitsForClear(key, dt)) continue;
      this.release(key);
    }
    this.thinkIn -= dt;
    if (this.thinkIn <= 0 || (this.foe && !this.foe.alive)) {
      this.thinkIn = this.level.think * (0.8 + this.rand() * 0.4);
      this.decide();
    }
    if (!this.low && this.raiseDowned()) return;
    this.follow(dt);
    if (this.low) {
      if (this.closeIsSafer()) this.feet.walk(this.foe, false);
      else this.feet.retreat();
      this.recover();
      return;
    }
    this.feet.walk(this.foe, this.melee());
    this.strike();
  }

  /** His back turned to a stare about to take whoever looks at it: what he had in hand let go, and he walks off. */
  private turnsAway(): boolean {
    const { pos } = this.hero;
    const stare = stareDue(pos, AI_HERO.stare.turns);
    if (!stare) return false;
    if (stare !== this.stare) {
      this.stare = stare;
      this.mindsIt = this.rand() >= this.level.miss * AI_HERO.stare.forgets;
    }
    if (!this.mindsIt) return false;
    this.letAll();
    const dx = pos.x - stare.x, dz = pos.z - stare.z, far = Math.hypot(dx, dz) || 1;
    this.keys.aimAt({ x: pos.x + dx / far * 6, z: pos.z + dz / far * 6 }, null);
    this.keys.walk(dx / far, dz / far);
    return true;
  }

  /** Whether the drawn shot on `key`, due now, is held on for a prop in its way: he steps clear of it, or his foe does,
   *  for `AI_HERO.cover.holds` s at most. */
  private waitsForClear(key: SkillKey, dt: number): boolean {
    const def = this.hero.skillAt(key)?.def;
    const foe = this.mark ?? this.foe;
    if (!def?.draw || !foe?.alive || !this.cover.blocks(def, foe) || this.heldShut >= AI_HERO.cover.holds) return false;
    this.heldShut += dt;
    return true;
  }

  /** Every key let go (a run left, the hero down). */
  letAll(): void {
    for (const key of [...this.held.keys()]) this.release(key);
  }

  // --- deciding -------------------------------------------------------------------------------------------------
  /** A decision: the foe to fight, where its aim strays, and a skill beyond the first if one is of use now. */
  private decide(): void {
    this.minds();
    this.foe = this.pickFoe();
    this.cover.decide(this.first(), this.foe);
    this.aim.roll();
    this.aimSwing();
    this.aimShot();
    this.keepBeam();
    this.feet.decide(this.melee());
    this.stepClear();
    // (a skill goes off between shots and blows, when no key is held: `strike`)
    if (this.rand() < this.level.skills) this.skillWanted = true;
  }

  /** Out of a danger he sees: a channel in hand, which slows him, is let go where it would hold him in it. */
  private stepClear(): void {
    const { casting, channel } = this.hero;
    const casts = !!casting && !casting.skill.def.freeMove;
    const slowed = channel ? channel.skill.def.moveMult ?? AI_HERO.channelPace : casts ? AI_HERO.castPace : 1;
    if (this.feet.decideClear(this.melee(), slowed) && channel) this.letAll();
  }

  /** Whether he's low on Health now: from under his level's share of it till he has a good deal more, or he'd turn back
   *  at the first drop healed. What he had in hand is let go as he breaks off. */
  private minds(): void {
    const { heals } = this.level;
    const { back, most } = AI_HERO.retreat;
    const life = this.hero.life / this.hero.stats.maxLife;
    const was = this.low;
    // A duel grants one draught. Once it's spent, keep fighting instead of
    // retreating to wait for a cooldown that lasts the entire round.
    const canDrink = (G.run?.duel?.drunk.get(this.hero.slot) ?? 0) < PVP.draughts;
    this.low = canDrink && life < (was ? Math.min(most, heals + back) : heals);
    if (this.low && !was) {
      this.letAll();
      this.skillWanted = false;
    }
    if (this.low) this.feet.decideRetreat();
  }

  /** Where a melee hero at a level that picks swings: his blow's way that strikes the most foes. */
  private aimSwing(): void {
    this.swingTurn = 0;
    if (!this.level.picks || !this.foe || !this.melee()) return;
    this.swingTurn = this.bestSwing(this.foe).turn;
    this.swingWay = this.sight.wayTo(this.foe) + this.swingTurn;
  }

  /** Who a drawn shot or an area in hand is aimed at, at a level that lines them up: looked for afresh as the foes
   *  move. */
  private aimShot(): void {
    const inHand = this.inHand();
    const marked = !!inHand && inHand !== this.first() && useOf(inHand) === 'attack'
      && (!!inHand.draw || !!inHand.length || isArea(inHand) || !!rollOf(inHand));
    this.mark = this.level.lines && marked ? this.bestMark(inHand).foe : null;
  }

  /** A beam held on while it passes through as many foes as it was cast for, at a level that picks: its opening, which
   *  deals nothing, is paid once. */
  private keepBeam(): void {
    const beam = this.inHand();
    const [key] = this.held.keys();
    if (!this.level.picks || !key || !beam?.channel || !beam.length) return;
    if (this.sight.nearestFoe() < AI_HERO.beam.from || this.hero.energy < AI_HERO.beam.leaves) return;
    if (this.bestMark(beam).worth < AI_HERO.beamFor) return;
    this.held.set(key, Math.max(this.held.get(key) ?? 0, G.time + this.level.think * 2));
  }

  /** What a drawn shot does a second, aimed at `foe`, or where a level that lines its shots up would aim it. */
  private worthAt(def: SkillDef, foe: Enemy): number {
    if (this.level.lines) return this.bestMark(def).worth;
    return shotWorth(def as Shot, this.sight.wayTo(foe), G.enemies.filter(e => fightable(e, this.hero)).map((e) => this.sight.bodyOf(e)));
  }

  /** The foe a skill does the most aimed at, and how much: the foes a beam or an area put down on him takes, or what a drawn shot
   *  deals a second (`combat/shotReach.ts`: the most foes in line for an arrow that goes through them, the most
   *  arrows home for a fan). */
  private bestMark(def: SkillDef): { foe: Enemy | null; worth: number } {
    const foes = G.enemies.filter(e => fightable(e, this.hero));
    const range = rangeOf(def), roll = rollOf(def);
    let bodies: Body[] | undefined;
    const best: { foe: Enemy | null; worth: number } = { foe: null, worth: 0 };
    for (const e of foes) {
      if (this.sight.distanceTo(e) > range || this.cover.blocks(def, e)) continue;
      let worth = def.length ? this.sight.lineWorth(e, def.length, (def.width ?? 0) / 2)
        : roll ? this.sight.lineWorth(e, roll, def.radius!)
        : isArea(def) ? areaWorth(e.pos, def.radius, this.hero)
        : shotWorth(def as Shot, this.sight.wayTo(e), bodies ??= foes.map(other => this.sight.bodyOf(other)));
      if (e === this.mark) worth *= AI_HERO.keepMark;
      if (worth > best.worth) { best.foe = e; best.worth = worth; }
    }
    return best;
  }

  /** The foe it goes for: the nearest it sees, or where the level picks, the weakest near and a player's foe first. */
  private pickFoe(): Enemy | null {
    const p = this.hero;
    let best: Enemy | null = null;
    let bestScore = Infinity;
    const first = p.skillAt('mouse0')?.def;
    const range = first ? rangeOf(first) : Infinity;
    const reach = range + 2;
    const strike = first?.impl === 'cleave' && this.level.picks ? strikeReach(range) : Infinity;
    for (const e of G.enemies) {
      if (e.spawning > 0 || !fightable(e, p)) continue;
      const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
      if (!e.standIn && d > AI_HERO.sees) continue;
      let score = d;
      // Prefer wounded and player-driven foes. After a knockback, don't chase
      // one past a target the Warrior could hit where he stands.
      const close = d <= strike + e.radius;
      if (this.level.picks && close && d <= reach) score -= (1 - e.life / e.maxLife) * 6 + (controlFor(e.id) ? 5 : 0);
      // (the foe it fights now kept unless another is plainly better: re-picked at each decision by a hair, a quick
      // level's aim went from foe to foe and never settled)
      if (e === this.foe && close) score -= AI_HERO.keepFoe;
      // (one he can shoot before one behind a prop)
      if (score < bestScore && this.cover.blocks(first, e)) score += AI_HERO.cover.behind;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  /** A skill beyond the first used if one is ready and of use now (one a decision). */
  private useSkill(): void {
    const p = this.hero;
    const foe = this.foe;
    const near = this.sight.foesWithin(7);
    const d = foe ? this.sight.distanceTo(foe) : Infinity;
    const melee = this.melee();
    // (its biggest first: the skills on the longest cooldowns, the ones with none, a fan shot, for the gaps)
    for (const key of this.byCooldown()) {
      // (a key let go this frame stays up for it: pressed again at once, the hero never saw it let go, and a drawn shot
      // was held on and never loosed)
      if (key === 'mouse0' || this.held.has(key) || this.letGo.has(key)) continue;
      const skill = p.skillAt(key);
      if (!skill || skill.def.charged || !this.ready(skill)) continue;
      // (a key tried a moment ago is let be: its cast may have been refused, and holding it again wastes the time)
      if (G.time - (this.triedAt.get(key) ?? -Infinity) < AI_HERO.retryAfter) continue;
      const use = useOf(skill.def);
      const life = p.life / p.stats.maxLife;
      const wanted =
        use === 'drink' ? false // (his own time for it: `recover`)
        : use === 'heal' ? life < 0.55
        : use === 'guard' ? this.level.picks && life < AI_HERO.guardBelow && this.sight.blowSeenComing()
        : use === 'buff' ? near >= 2 || (!!foe && d < rangeOf(p.skillAt('mouse0')?.def ?? skill.def))
        : use === 'dash' ? !!foe && (melee ? d > 7 && d < 16 : this.level.spacing && d < this.tooNear(foe))
        : !!foe && d <= rangeOf(skill.def) && d >= (skill.def.minRange ?? 0)
          && this.worthIt(skill.def, foe);
      if (!wanted) continue;
      // (a dash away from the foe for a ranged hero, at it for a melee one; a heal at his own feet)
      if (use === 'dash' && !melee && foe) this.aimAway(foe);
      if (use === 'heal') this.keys.aimAt(p.pos, null);
      if ((use === 'dash' && !melee) || use === 'heal') this.aimHeldUntil = G.time + 0.3;
      // (a guard held through the blow it was raised for, never a while on: it covers his front alone, and slows him)
      this.press(key, use === 'guard' ? AI_HERO.guardFor : holdFor(skill.def, p.haste, this.rand, this.level));
      this.triedAt.set(key, G.time);
      this.aimShot();
      // (one of no cast time goes this very frame, by where his pointer is as it's read)
      if (foe && G.time >= this.aimHeldUntil) this.point(foe);
      return;
    }
  }

  /** Low on Health, as he gets away: a draught as soon as his hands are free (pressed in a blow it was refused, and he
   *  fought on without it), else a dash off from foes near him, else a blow or a shot for what he can't get away from
   *  or has room to shoot. */
  private recover(): void {
    if (this.held.size > 0 || this.busy()) return;
    const drink = this.readyFor((skill) => useOf(skill.def) === 'drink');
    if (drink) {
      this.press(drink, 0.12);
      return;
    }
    const near = this.sight.nearestFoe();
    const away = this.feet.away;
    if (away && near < AI_HERO.tooNear && !this.closeIsSafer()) {
      // (what draws the foes off him, left where he stands: they gather round it, not him)
      const lure = this.readyFor((skill) => !!skill.def.lures);
      if (lure) {
        this.keys.aimAt(this.hero.pos, null);
        this.aimHeldUntil = G.time + 0.3;
        this.press(lure, 0.12);
        this.triedAt.set(lure, G.time);
        return;
      }
      // (a blink, or a charge: whatever takes him off)
      const dash = this.readyFor((skill) => !!skill.impl.dashes);
      if (dash) {
        const { pos } = this.hero;
        const far = AI_HERO.keeps;
        this.keys.aimAt({ x: pos.x + away.x * far, z: pos.z + away.z * far }, null);
        this.aimHeldUntil = G.time + 0.3;
        this.press(dash, 0.12);
        this.triedAt.set(dash, G.time);
        return;
      }
    }
    this.skillWanted = false;
    if (this.melee() || this.closeIsSafer() || near > AI_HERO.tooNear || near < AI_HERO.retreat.caught) this.strike();
  }

  /** The key of a skill `fits` takes that can be cast now, and wasn't tried a moment ago. */
  private readyFor(fits: (skill: KnownSkill) => boolean): SkillKey | null {
    for (const key of SKILL_KEYS) {
      const skill = this.hero.skillAt(key);
      if (!skill || !fits(skill) || !this.ready(skill) || this.letGo.has(key)) continue;
      if (G.time - (this.triedAt.get(key) ?? -Infinity) >= AI_HERO.retryAfter) return key;
    }
    return null;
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
    if (this.mark && (!this.mark.alive || this.inHand() === this.first())) this.mark = null;
    const foe = this.mark ?? this.foe;
    if (!foe) return;
    const d = this.sight.distanceTo(foe);
    const eased = this.aim.follow(foe, d, this.flightTo(foe, d), dt);
    this.turned += (this.swingTurn - this.turned) * eased;
    if (G.time >= this.aimHeldUntil) this.point(foe);
  }

  /** His pointer put where his aim is, for what he has in hand: a blow's turned to take in the most foes, anything
   *  else straight at his foe (a charge turned as his sweep was passed his foe and every other). */
  private point(foe: Enemy): void {
    const p = this.hero;
    const { at } = this.aim;
    const inHand = this.inHand();
    if (inHand?.draw) {
      this.keys.aimThrough(at, foe);
      return;
    }
    if (inHand?.arc && this.turned) {
      const way = Math.atan2(at.x - p.pos.x, at.z - p.pos.z) + this.turned;
      const out = Math.hypot(at.x - p.pos.x, at.z - p.pos.z);
      this.keys.aimAt({ x: p.pos.x + Math.sin(way) * out, z: p.pos.z + Math.cos(way) * out }, null);
      return;
    }
    // (on the foe's body where the aim lands on it: the shot then goes at the body, as a player's does)
    const onBody = Math.hypot(at.x - foe.pos.x, at.z - foe.pos.z) < foe.radius;
    this.keys.aimAt(at, onBody ? foe : null);
  }

  /** How long what he casts now takes to reach a foe `d` m off (s), which his aim leads it by: a shot's flight. None for
   *  a blow, which turns with his aim till it lands, for a beam, there at once, or for a bolt that seeks: aimed at the
   *  foe's body it goes for that foe, aimed ahead of it for none (led like an arrow's, the better a level led and the
   *  quicker its aim, the less it dealt). */
  private flightTo(foe: Enemy, d: number): number {
    const first = this.first();
    const def = this.inHand();
    if (!def || def.arc || def.length || def.homing) return 0;
    if (def.falls) return this.landsIn(def, foe, d);
    // (what drifts or stands for a while isn't a shot: put down where a shot of his first skill would meet the foe)
    const speed = def.speed && !def.duration ? def.speed : first?.speed;
    return speed ? d / speed : 0;
  }

  /** How long till what `def` calls down lands, let go now (s): its cast, then its fall. A foe who comes at him is led
   *  no nearer than where he'll stop to strike. */
  private landsIn(def: SkillDef, foe: Enemy, d: number): number {
    const lands = (def.castTime * (def.fireAt ?? CAST_FIRES)) / this.hero.haste + (def.falls ?? 0);
    const room = Math.max(0, d - foe.def.range);
    const pace = Math.hypot(foe.vel.x, foe.vel.z);
    return pace * lands > room ? room / pace : lands;
  }

  /** The first skill held while the foe is in its reach (a bow drawn and loosed, a blow after a blow). */
  private strike(): void {
    const foe = this.foe;
    const first = this.hero.skillAt('mouse0');
    if (!foe || !first || this.held.has('mouse0') || this.letGo.has('mouse0')) return;
    // (another key held: its skill goes first, nothing drawn over it)
    if (this.held.size > 0) return;
    // (a skill wanted goes now, between shots and blows, as a player casts one: once the last blow is done. Pressed
    // while it still swung, the cast was refused, the key let go before he was free, and the skill let be for 2 s)
    if (this.skillWanted) {
      if (this.busy()) return;
      this.skillWanted = false;
      this.useSkill();
      if (this.held.size > 0) return;
    }
    if (this.sight.distanceTo(foe) > strikeReach(rangeOf(first.def)) + foe.radius) return;
    if (this.cover.blocks(first.def, foe)) return;
    this.heldShut = 0;
    // (held on till it's a Power Strike wherever it can be one, as a player's: its own key casts nothing)
    const gathers = first.def.impl === 'cleave' && powerReady(this.hero);
    this.press('mouse0', gathers ? AI_HERO.gatherFor : holdFor(first.def, this.hero.haste, this.rand, this.level));
  }

  /** A partner down nearby raised, where the level does and no foe is close: walked to, then the revive held. */
  private raiseDowned(): boolean {
    const p = this.hero;
    p.raising = -1;
    if (G.run?.duel || !this.level.raises || this.sight.nearestFoe() < 5) return false;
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

  /** Whether, low on Health, he's safer where he fights than away: a ranged hero whose foe is a boss of volleys. Run
   *  from, it fills his way with them. */
  private closeIsSafer(): boolean {
    return this.level.picks && !this.melee() && !!this.foe && volleysAfar(this.foe);
  }
  /** How near a foe may come before a ranged hero dashes off from it. */
  private tooNear(foe: Enemy): number {
    return this.level.picks && volleysAfar(foe) ? AI_HERO.slammer.tooNear : AI_HERO.tooNear;
  }

  // --- helpers --------------------------------------------------------------------------------------------------
  /** Whether he can cast nothing now: in a cast or a channel (a shield raised is lowered for the next), staggered, or
   *  in a dash that lets nothing be cast. */
  private busy(): boolean {
    const p = this.hero;
    return !!p.casting || (!!p.channel && !p.channel.skill.def.block) || p.staggered || p.dashShut();
  }
  /** Whether `key`'s shot is still taking its arrows from the quiver. */
  private fetching(key: SkillKey): boolean {
    const cast = this.hero.casting;
    return cast?.key === key && !cast.fired && cast.t < (cast.nockT ?? 0);
  }
  /** What he casts now or has the key down for, else his first skill: what his aim is for. */
  private inHand(): SkillDef | undefined {
    const p = this.hero;
    const under = (p.casting ?? (p.channel?.skill.def.block ? null : p.channel))?.skill;
    const [pressed] = this.held.keys();
    return (under ?? (pressed && p.skillAt(pressed)) ?? p.skillAt('mouse0'))?.def;
  }
  private press(key: SkillKey, seconds: number): void {
    this.keys.hold(key);
    this.held.set(key, G.time + seconds);
  }
  private release(key: SkillKey): void {
    this.keys.letGo(key);
    this.held.delete(key);
    this.letGo.add(key);
  }
  /** Its aim turned from the foe (a dash away; one low on Health goes by his clearest way instead, `recover`: taken
   *  here too, it cost an Expert mage some 800 a round of his trade). */
  private aimAway(foe: Enemy): void {
    const p = this.hero;
    this.keys.aimAt({ x: p.pos.x * 2 - foe.pos.x, z: p.pos.z * 2 - foe.pos.z }, null);
  }
  /** Whether it fights up close: its first skill's reach is a blow's. */
  private melee(): boolean {
    const first = this.hero.skillAt('mouse0')?.def;
    return !!first && rangeOf(first) < 6;
  }
  /** His first skill, the left button's. */
  private first(): SkillDef | undefined {
    return this.hero.skillAt('mouse0')?.def;
  }
  /** Whether an attack is worth its time over the first skill: at a level that picks, an area's only where it
   *  takes `AI_HERO.areaFor` foes or more (round him for one cast round himself, round the foe for one cast at a
   *  spot), as a strong player keeps a spin or a nova for a crowd, and a beam's or a rolling storm's only where
   *  `beamFor` stand in its line, a boss counted as `bossWorth` of them; at the others, any. */
  private worthIt(def: SkillDef, foe: Enemy): boolean {
    // The same mark answers both whether a shot gets through and what it would deal.
    // Share it within this decision only. Pressing a key can change the aim.
    const aimed = stopsAtProps(def) && this.level.lines && (def.draw || def.length) ? this.bestMark(def) : null;
    if (aimed ? !aimed.foe : this.cover.blocks(def, foe)) return false;
    const first = this.first();
    // (an arrow only where it does more for its time than one more of his first skill's, at any level: a fan loosed at
    // one foe across the field put one arrow of five into him, in more than the time of a full shot)
    if (def.draw && !def.radius && first?.draw) {
      const plain = shotWorth(first as Shot, this.sight.wayTo(foe), [this.sight.bodyOf(foe)]);
      return (aimed?.worth ?? this.worthAt(def, foe)) > plain * AI_HERO.shotOver;
    }
    if (!this.level.picks) return true;
    if (def.length || rollOf(def)) return (aimed ?? this.bestMark(def)).worth >= AI_HERO.beamFor;
    if (isArea(def)) return (aimed ?? this.bestMark(def)).worth >= AI_HERO.areaFor;
    if (!def.radius) return true;
    const count = foesRound(this.hero.pos, def.radius, this.hero);
    // (a spin deals each foe what a blow does, a second: it's for the foes a blow would miss, those behind him and
    // not at his elbows, whom a blow strikes too. Counted by the blow's arc alone, a crowd round him asked for a spin
    // each time he decided: 570 to 720 a second dealt, where his blows dealt 850)
    if (def.channel && !def.range && this.melee() && count < this.bestSwing(foe).foes + AI_HERO.spinFor) return false;
    return count >= AI_HERO.areaFor;
  }

  /** Where the blow in hand, else his first skill's, strikes the most foes, `foe` among them (`combat/blowReach.ts`). */
  private bestSwing(foe: Enemy): { turn: number; foes: number } {
    const inHand = this.inHand();
    const def = inHand?.arc ? inHand : this.hero.skillAt('mouse0')?.def;
    if (!def?.arc) return { turn: 0, foes: 0 };
    const others = G.enemies.filter(e => fightable(e, this.hero)).map((e) => this.sight.bodyOf(e));
    const blow = { range: rangeOf(def), arc: def.arc };
    return widestSwing(blow, this.sight.bodyOf(foe), others, this.swingWay, AI_HERO.swing);
  }

}

const strikeReach = (range: number) => range * 1.05;
