// A hero as the server holds one: a partner's copy, as a host's game holds a guest's. Each game moves and judges its own
// hero (net/AGENTS.md), so what the fight would do to a hero's life or body here is his own game's to do: the copy
// takes it and leaves it, and his place, his state and his fall come from his game's reports. What a host's game rules
// of a partner it rules here too: his fall (as his game reports it), his bleeding out, his being raised. Only what the
// fight's modules read or call of a hero (the run's start and end, a foe's blow and hold, a boss's seize, the loot).
import { Node, Vec3 } from '../engine/api/index.ts';
import { COOP } from '../data/balance';
import { CLASSES } from '../data/classes/index';
import { emit } from '../events';
import { computeStats } from '../loot/items';
import { legalGear } from '../loot/legal';
import type { ClassDef, Profile } from '../types';
import type { Player, PlayerOut } from '../entities/player';
import { pushMost, rushTime } from '../entities/parting';
import { G } from '../state';

/** A partner's copy, placed by his game's reports (`local` false). */
export class HeroCopy {
  readonly local = false;
  alive = true;
  /** out of the fight's place (his reports say he's in the lobby, or none came yet) */
  away = false;
  out: PlayerOut = null;
  downed = false;
  /** a downed hero's seconds left, and how far he is raised (the host's: `updateDowned` in game/run.ts) */
  bleed = 0;
  revive = 0;
  /** the slot of the partner his game says he raises (game/revive.ts), -1: none */
  raising = -1;
  life = 1;
  deadT = -1;
  flying = false;
  readonly radius = 0.45;
  readonly obj = new Node();
  readonly pos = this.obj.position;
  readonly vel = new Vec3();
  readonly spawn = new Vec3();
  dash = null;
  readonly remote = { sit: null };
  tag = '';
  readonly cls: ClassDef;
  /** till when his hits are held to Colossus Form's slams' bound: his reports' seconds left of it (`StateReport.cs`) */
  slamsUntil = 0;
  /** when his last Bloodrush, which goes through the foes' bodies, ends or ended (game time) */
  private partedAt = -Infinity;
  /** (his game's: told by its reports, read here only as the run heals the party between waves; his damage's, from his
   *  gear as the host told it, cut down to legal: what his hits are held to, combat/hitMost.ts) */
  readonly stats = { maxLife: 1, armor: 0, resist: 0, damagePct: NaN, arcanePct: NaN, elementalPct: NaN, critDmg: NaN };

  constructor(readonly slot: number, x: number, z: number, cls = 'mage', eq?: Profile['equipped'], best?: number) {
    this.obj.position.set(x, 0, z);
    this.cls = CLASSES[cls as keyof typeof CLASSES] ?? Object.values(CLASSES)[0];
    if (!eq || typeof eq !== 'object') return;
    legalGear(eq, best);
    const { damagePct, arcanePct, elementalPct, critDmg } = computeStats(this.cls.base, eq);
    Object.assign(this.stats, { damagePct, arcanePct, elementalPct, critDmg });
  }

  get active(): boolean { return this.alive && !this.away && !this.out; }
  get inRun(): boolean { return !this.away && !this.out; }

  /** A run begun: standing, in it. */
  reset(): void {
    this.alive = true;
    this.downed = false;
    this.bleed = this.revive = 0;
    this.out = null;
    this.deadT = -1;
  }

  /** His fall, as his game reports it (its `died` action): the run rules what follows (`playerDied`). */
  die(): void {
    if (!this.alive) return;
    this.alive = false;
    this.deadT = 0;
    emit('playerDied', this.asPlayer());
  }

  goDown(): void {
    this.downed = true;
    this.bleed = COOP.bleedOut;
    this.revive = 0;
  }

  bleedOut(): void { this.downed = false; }

  /** Raised by a teammate (his life is his own game's, told by the `raise` the run reports). */
  raise(): void {
    this.downed = false;
    this.alive = true;
    this.deadT = -1;
    this.revive = 0;
  }

  /** A skill his game says he cast (its `fire` action): Bloodrush alone is the fight's to know, as it goes through foes. */
  cast(impl: string | undefined): void {
    const rush = impl === 'bloodrush' && this.cls.skills.find((s) => s.impl === impl);
    if (rush) this.partedAt = G.time + rushTime(rush);
  }

  /** His dash stopped short (its `halt`). */
  halt(): void { this.partedAt = Math.min(this.partedAt, G.time); }

  /** `Player.pushOff`, by what his game told. */
  pushOff(dt: number): number { return pushMost(G.time - this.partedAt, dt); }

  /** (his game's: his stats, a blow or a hold on him, what he casts) */
  recomputeStats(): void {}
  takeDamage(): null { return null; }
  heal(): void {}
  standDown(): void {}
  stopChannel(): void {}
  show(): void {}
  root(): boolean { return false; }

  /** The copy as the fight's modules take a hero. */
  asPlayer(): Player { return this as unknown as Player; }
}
