// The blows on the foes beside the first in a fight: how far his weapon was from each one as it was hurt. A cut that
// counts its hits by the clock, or by who stands in its arc, can hurt a foe its weapon left behind long before.
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import { Vec3 } from '../../../src/engine/api';

/** how many frames back the weapon is still read as there, and the furthest it may be from a body it hurts (m) */
const BACK = 4, NEAR = 0.6;
/** where along a weapon it is read, from its grip to its point */
const ALONG = [0, 0.25, 0.5, 0.75, 1] as const;

/** where a weapon's striking part is, how far it goes in a frame of a blow (m), and how near a hurt answers it
 * (frames) */
const OUTER = 0.85, FAST = 0.2, AROUND = 12;

/** how far a blade's striking part may be from the body of the foe it's aimed at as that is hurt (m), and a haft whose
 *  head goes ahead of it */
const SHORT = { blade: 0.3, haft: 0.5 } as const;
/** the parts of a weapon that strike, from its grip to its point, and how finely they're read between two frames */
const STRIKING = [0.55, 0.75, 0.95] as const, BETWEEN = [0, 0.25, 0.5, 0.75, 1] as const;

/** a chain's cuts in turn (`CLEAVE` in the game's cleaveMotion.ts) */
const CHAIN = ['opening cut', 'return', 'overhead', 'turning cut'] as const;

interface Hit { t: number; which: number; gap: number }

/** What each strike does to the foes beside the one it is aimed at. */
export class BesideHits {
  private readonly lives: number[];
  private readonly hits: Hit[] = [];
  /** the frames a weapon was in a body at a blow's speed */
  private readonly met: { t: number; which: number; how: string }[] = [];
  /** each cut begun, by its place in the chain */
  private readonly forms: { t: number; form: number }[] = [];
  private lastCast: Player['casting'] = null;
  /** how far his weapon's striking part was from the foe he aims at as it was hurt (m), and its life */
  private readonly aimed: { t: number; off: number }[] = [];
    private aimedLife: number;
  /** where each weapon's striking parts were in the last frame */
  private struckWith: Vec3[] = [];
  /** when the last frame was read */
  private readAt = -1;
  private readonly outer = new Map<string, Vec3>();
  /** the last frames' gaps from each foe's body to the nearest of his weapons */
  private readonly gaps: number[][];

  /** `foes`: those beside the one he aims at, `first`. */
  constructor(private readonly hero: Player, private readonly foes: readonly Enemy[], private readonly first: Enemy) {
    this.aimedLife = first.life;
    this.lives = foes.map(({ life }) => life);
    this.gaps = foes.map(() => []);
  }

  /** From `foe`'s side to the nearest part of a weapon in his hands, over the ground. */
  private gapTo(foe: Enemy): number {
    const spots = (this.hero.model.swung ?? []).flatMap((blade) => {
      const from = blade.from.getWorldPosition(new Vec3()), to = blade.to.getWorldPosition(new Vec3());
      return ALONG.map((share) => from.clone().lerp(to, share));
    });
    const away = spots.map(({ x, z }) => Math.hypot(x - foe.pos.x, z - foe.pos.z));
    return Math.max(0, Math.min(...away) - foe.radius);
  }

  /** How near a weapon's striking part came to `foe`'s side in this frame, over the ground, on its way from the last
   *  (a return goes its own width past a body in a frame). */
  private cameTo(foe: Enemy): number {
    const was = this.struckWith;
    this.struckWith = (this.hero.model.swung ?? []).flatMap((blade) => {
      const from = blade.from.getWorldPosition(new Vec3()), to = blade.to.getWorldPosition(new Vec3());
      return STRIKING.map((share) => from.clone().lerp(to, share));
    });
    const away = this.struckWith.flatMap((now, part) => BETWEEN.map((share) => {
      const { x, z } = (was[part] ?? now).clone().lerp(now, share);
      return Math.hypot(x - foe.pos.x, z - foe.pos.z);
    }));
    return Math.max(0, Math.min(...away) - foe.radius);
  }

  /** Whether the outer part of a weapon is in `foe`'s body and moving as a blow does. */
  private through(foe: Enemy, which: number): boolean {
    const top = foe.worldY + foe.height;
    return (this.hero.model.swung ?? []).some((blade, hand) => {
      const at = blade.from.getWorldPosition(new Vec3()).lerp(blade.to.getWorldPosition(new Vec3()), OUTER);
      const key = `${which}.${hand}`;
      const was = this.outer.get(key);
      this.outer.set(key, at);
      if (!was || at.distanceTo(was) < FAST) return false;
      const near = Math.hypot((at.x + was.x) / 2 - foe.pos.x, (at.z + was.z) / 2 - foe.pos.z);
      return near < foe.radius && at.y < top;
    });
  }

  read(t: number): void {
    const { casting } = this.hero;
    if (casting && casting !== this.lastCast && casting.form !== undefined) this.forms.push({ t, form: casting.form });
    this.lastCast = casting;
    const off = this.cameTo(this.first);
    // (told as the weapon comes to its side, a hit's sparks are drawn in the next frame, with the weapon in it)
    const last = this.aimed.at(-1);
    if (last?.t === this.readAt) last.off = Math.min(last.off, off);
    this.readAt = t;
    if (this.first.life < this.aimedLife) this.aimed.push({ t, off });
    this.aimedLife = this.first.life;
    this.foes.forEach((foe, which) => {
      if (this.through(foe, which)) this.met.push({ t, which, how: this.howFar(foe) });
      const recent = this.gaps[which];
      recent.push(this.gapTo(foe));
      if (recent.length > BACK) recent.shift();
      if (foe.life < this.lives[which]) this.hits.push({ t, which, gap: Math.min(...recent) });
      this.lives[which] = foe.life;
    });
  }

  /** Where the cut is in its time to land, and where `foe` stands of him: what a hit is let by. */
  private howFar(foe: Enemy): string {
    const { pos, facing, casting } = this.hero;
    const off = Math.atan2(foe.pos.x - pos.x, foe.pos.z - pos.z) - facing;
    const angle = Math.atan2(Math.sin(off), Math.cos(off)) * 180 / Math.PI;
    const away = Math.hypot(foe.pos.x - pos.x, foe.pos.z - pos.z) - foe.radius;
    const share = casting ? `${(casting.t / casting.fireAt).toFixed(2)} of the way to landing` : 'no cut';
    return `${share}, ${angle.toFixed(0)} degrees to his left, ${(away * 100).toFixed(0)} cm away`;
  }

  /** When a foe's body was met by a weapon at speed with no hurt near it. */
  private unfelt(): string[] {
    return this.met.filter(({ t, which }) => !this.hits.some((hit) =>
      hit.which === which && Math.abs(hit.t - t) < AROUND))
      .map(({ t, which, how }) => `${which ? 'left' : 'right'} at ${t} (${how})`);
  }

  report(): string {
    const said = this.hits.map(({ t, which, gap }) => `${which ? 'left' : 'right'} at ${t}: ${(gap * 100).toFixed(0)}`);
    return `The two beside it were hit ${this.hits.length} times (his weapon off each as it was hurt, cm): `
      + `${said.join(', ')}. `
      + `Went through unfelt: ${this.unfelt().join(', ') || 'none'}. `
      + `The one ahead was hurt with it off by (cm): `
      + `${this.aimed.map(({ t, off }) => `${t}: ${(off * 100).toFixed(0)}`).join(', ')}`;
  }

  problems(): string[] {
    if (!this.hits.length) return ['no swing reached the foes beside the first'];
    // (the pointer rests on the first foe all through: a cut that turns onto another breaks the chain)
    const turned = this.forms.filter(({ form }) => CHAIN[form] === 'turning cut')
      .map(({ t }) => `the cut at ${t} turned onto another foe, his pointer still on the first: no overhead`);
    const most = this.hero.gear.weapon?.includes('sword') || this.hero.gear.weapon === 'Sword' ? SHORT.blade
      : SHORT.haft;
    const short = this.aimed.filter(({ t, off }) => off > most && t < this.readAt)
      .map(({ t, off }) => `the foe ahead hurt at ${t} with his weapon ${(off * 100).toFixed(0)} cm short of it`);
    return [...turned, ...short, ...this.hits.filter(({ gap }) => gap > NEAR).map(({ t, which, gap }) =>
      `the foe on his ${which ? 'left' : 'right'} hurt at ${t} with his weapon ${(gap * 100).toFixed(0)} cm from it`)];
  }
}
