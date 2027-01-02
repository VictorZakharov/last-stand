// The button held on one foe: which cut each swing was, and whether it landed. The chain goes round one, two, three
// whatever it's swung at. On a training dummy it once swung its first cut over and over, passing in front of it.
import type { Player } from '../../../src/entities/player';
import type { Enemy } from '../../../src/entities/enemy';
import { EdgeLed, SLAPS } from './edgeLed';
import { bladeAsked } from './touchToHit';
import { atDamage, type ContactReading } from './strikeContact';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { WOUND_FROM, woundGap } from '../../../src/fx/wound';

/** the cuts of the chain, by their place in it */
const CUTS = ['across', 'back', 'overhead'];
const MOST_FORMS = 3;
/** the turning cut, by which he goes from the foe before him to one beside it */
const TURNS = 3;

interface Swung {
  t: number;
  form: number;
  landed: number;
  /** the damage it dealt */
  dealt: number;
  /** the nearest the blade came to the foe's middle, up its height (m) */
  near: number;
  /** where the blade was then, off the foe's middle */
  way: string;
  /** and which of its frames that was */
  nearAt: number;
  /** the blade over each frame of it, as drawn and as asked */
  rises: string[];
  /** the frame of it that landed */
  landedAt?: number;
  contact?: ContactReading[];
  gaps?: number[][];
  /** The cut tracks left on the dummy after the strike flashes have faded. */
  scar?: { count: number; gap: number };
  /** how far the edge was off its way as it landed (degrees) */
  led?: number;
  /** it struck a foe beside the first */
  beside?: boolean;
  /** ...and at its furthest off it over the whole swing: a reading that never moves reads nothing */
  most: number;
}

/** the blade must pass this near a dummy's middle: into its sack (m) */
const THROUGH = 0.3;
/** how far an axe's edge stands off its haft's line (m), and how long a cut takes through a body (frames) */
const HEAD_OUT = 0.1, GOES_THROUGH = 3;

/** A chain of held strikes, each from the last one's end. */
export class HeldChain {
  private readonly swings: Swung[] = [];
  private cast: unknown;
  private readonly edge: EdgeLed;
  private life = 0;
  /** ...and of the foes beside it */
  private readonly livesBeside: number[] = [];
  /** where the blade was nearest the foe's middle, as last read */
  private nearest = '';
  /** each hand's blade as it was at the last tick */
  private readonly lastBlade: { from: Vec3; to: Vec3 }[] = [];

  /** `beside`: the foes within a swing of `foe`. With it knocked out of reach he turns to one of them. */
  constructor(private readonly hero: Player, private readonly foe: Enemy, private readonly beside: Enemy[] = []) {
    this.edge = new EdgeLed(hero);
    const meter = foe.meter;
    if (!meter) return;
    const record = meter.record;
    meter.record = (...given) => {
      const now = this.swings.at(-1);
      if (now && given[0] > 0) {
        now.landed++;
        now.dealt += given[0];
      }
      return record.apply(meter, given);
    };
  }

  /** Read the frame at `t` (60ths of a second). */
  read(t: number): void {
    // (a foe with no meter shows a hit by its life)
    const { life } = this.foe;
    if (!this.foe.meter && life < this.life && this.swings.length) {
      const struck = this.swings.at(-1)!;
      struck.landed++;
      struck.dealt += this.life - life;
    }
    this.life = life;
    this.beside.forEach((other, index) => {
      if (other.life < this.livesBeside[index] && this.swings.length) this.swings.at(-1)!.beside = true;
      this.livesBeside[index] = other.life;
    });
    const cast = this.hero.casting;
    if (cast && cast !== this.cast) this.swings.push({ t, form: cast.form ?? 0, landed: 0, dealt: 0, near: Infinity,
      way: '', nearAt: 0, rises: [], most: 0 });
    this.cast = cast;
    const now = this.swings.at(-1), led = this.edge.read();
    if (!now) return;
    now.most = Math.max(now.most, led ?? 0);
    const off = this.offMiddle();
    if (off < now.near) {
      now.near = off;
      now.way = this.nearest;
      now.nearAt = now.rises.length;
    }
    now.rises.push(bladeAsked(this.hero));
    if ((this.foe.def.dummy || this.foe.model.joints) && !this.hero.eyes && !this.hero.gear.twoHanded &&
        (now.landedAt === undefined || now.rises.length - now.landedAt <= 3)) {
      const edges = atDamage(this.hero, this.foe, now.form);
      (now.gaps ??= []).push(edges.map(({ gap }) => Math.round(gap * 100)));
      if (now.landed && !now.contact) now.contact = edges;
    }
    if (now.landed) {
      now.landedAt ??= now.rises.length;
      const finisher = this.foe.def.dummy && now.form === 2 && this.hero.weaponStyle === 'dual';
      if (finisher && now.rises.length - now.landedAt === 18) {
        const code = this.foe.model.kit.u.uWound.value.w, gap = woundGap(code);
        // A fresh Vec4 has w = 1. Only the shader's wound range draws a scar.
        now.scar = { count: gap ? 2 : code <= WOUND_FROM ? 1 : 0, gap };
      }
      // (among several, a cut meant for one brushes another first: its best over the next frames, as it goes through)
      const going = this.beside.length && now.rises.length - now.landedAt <= GOES_THROUGH;
      if (going) now.led = Math.min(now.led ?? 90, led ?? 90);
      else now.led ??= led;
    }
  }

  /** How far the blade is from the middle of the foe it goes nearest, within that foe's height (m): among several, a
   * cut
   *  may be meant for any of them. */
  private offMiddle(): number {
    return Math.min(...[0, 1].map((hand) => this.bladeOff(hand)));
  }

  private bladeOff(hand: number): number {
    const blade = this.hero.model.swung?.[hand];
    if (!blade) return Infinity;
    const from = blade.from.getWorldPosition(new Vec3());
    const to = blade.to.getWorldPosition(new Vec3());
    // (read over its way since the last tick too: a pair's cut crosses a foe between two ticks, and was read beside it)
    const last = this.lastBlade[hand] ?? { from, to };
    this.lastBlade[hand] = { from, to };
    return Math.min(...[0.25, 0.5, 0.75, 1].map((share) =>
      this.nearestAlong(last.from.clone().lerp(from, share), last.to.clone().lerp(to, share))));
  }

  /** How far a blade from `from` to `to` is from the foe's middle, within his height (m). */
  private nearestAlong(from: Vec3, to: Vec3): number {
    let least = Infinity;
    for (const foe of [this.foe, ...this.beside]) {
      for (let i = 0; i <= 20; i++) {
        const at = from.clone().lerp(to, i / 20);
        const up = at.y - foe.worldY;
        if (up < 0.4 || up > foe.height) continue;
        const off = Math.hypot(at.x - foe.pos.x, at.z - foe.pos.z);
        if (off >= least) continue;
        least = off;
        this.nearest = this.wayOff(at, up, foe);
      }
    }
    return least;
  }

  /** Where a point of the blade is from the foe's middle, as he faces it. */
  private wayOff(at: Vec3, up: number, foe: Enemy): string {
    const { facing } = this.hero, x = at.x - foe.pos.x, z = at.z - foe.pos.z;
    const left = x * Math.cos(facing) - z * Math.sin(facing), past = x * Math.sin(facing) + z * Math.cos(facing);
    const cm = (metres: number) => (metres * 100).toFixed(0);
    return `${cm(left)} left, ${cm(past)} past, ${cm(up)} up`;
  }

  report(): string {
    return this.swings.map(({ t, form, landed, dealt, near, way, nearAt, rises, led = 90, most, landedAt = 0 }) =>
      `${CUTS[form] ?? `turn ${form}`} at ${t} hit ${landed} for ${dealt.toFixed(0)}, the blade `
        + `${(near * 100).toFixed(0)} cm off its middle (${way}; ${nearAt + 1 - landedAt} frames after the hit), its `
        + `edge ${led.toFixed(0)} degrees off its way (${most.toFixed(0)} at most in the swing) `
      + `(the beat, the blade's rise as drawn and as asked: `
      + `${rises.slice(Math.max(0, landedAt - 5), landedAt + 1).join(', ')})`)
      .join('; ') + this.swings.map(({ scar }) => !scar ? '' :
        `\nAfter the paired overhead: ${scar.count} cuts, ${Math.round(100 * scar.gap)} cm apart at 300 ms`).join('')
      + this.swings.map(({ form, contact, gaps, landedAt = 0 }) => !contact ? '' :
        '\nAt damage ' + CUTS[form] + ' (gap, left/up/past in cm): ' +
          contact.map(c => c.hand + ' ' + (100 * c.gap).toFixed(1) + ' ' + c.at).join(', ') +
          ' | ' + gaps?.slice(Math.max(0, landedAt - 4)).map(g => g.join('/')).join(' ')).join('');
  }

  /** What is wrong with it: a cut out of turn, or one that hit nothing (the last may still be on its way). */
  problems(completed = false): string[] {
    const all = completed ? this.swings : this.swings.slice(0, -1);
    // (one that struck a foe beside the first and not it was meant for that one)
    const whole = all.filter(({ landed, beside }) => landed || !beside);
    const faults = whole.filter(({ landed }) => landed !== 1).map(({ t, landed }) =>
      `the swing at ${t} hit ${landed} times`);
    // (a dummy stands still to be cut through its middle; one of several is reeling, and is cut by any of the
    // head in any of his body: the blade's line is read, and an axe's edge stands off it)
    const through = this.beside.length ? this.foe.radius + HEAD_OUT : THROUGH;
    for (const { t, near } of whole) {
      if (near > through) faults.push(`the swing at ${t} passed ${(near * 100).toFixed(0)} cm from its middle`);
    }
    if (completed) for (const { form, contact, scar } of whole) {
      if (form === 2 && this.foe.def.dummy && this.hero.weaponStyle === 'dual') {
        const { weapon, offWeapon } = this.hero.gear;
        const blades = [weapon, offWeapon].filter(w => w === 'Sword' || w === 'Axe').length;
        if (scar?.count !== blades) {
          faults.push(`paired overhead: expected ${blades} cuts, saw ${scar?.count ?? 'no sample'}`);
        }
      }
      for (const { hand, gap } of contact ?? []) {
        if (gap > 0.03) faults.push(`${CUTS[form]}: ${hand} was ${(gap * 100).toFixed(0)} cm clear at damage`);
      }
    }
    // (a mace has no edge to lead with; a pair's hands take turns, and only the right's is read)
    if (this.hero.weaponStyle !== 'dual' && this.hero.gear.weapon !== 'Mace' && this.hero.gear.weapon !== 'Maul') {
      for (const { t, led = 90 } of whole)
        if (led > SLAPS) faults.push(`the swing at ${t} landed with its edge ${led.toFixed(0)} degrees off its way`);
    }
    if (all.length < MOST_FORMS) faults.push(`${all.length} swings in all`);
    this.swings.forEach(({ t, form }, i) => {
      // (the first draws a lone Sword, and stands before the three)
      const due = this.hero.sword && !this.hero.eyes ? i ? (i - 1) % MOST_FORMS : 0 : i % MOST_FORMS;
      // (among several, the third may be the turn to another)
      if (this.beside.length && form === TURNS && due === MOST_FORMS - 1) return;
      if (form !== due) faults.push(`the swing at ${t} was cut ${form + 1}, not ${due + 1}`);
    });
    return faults;
  }
}
