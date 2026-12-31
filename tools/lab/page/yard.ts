// `lab yard`: every skill the hero can cast with his gear, cast in the village's training yard as the player casts it
// (its key pressed and held over an aim, `yardCast.ts`): at each of the three dummies, at four empty spots of the
// yard (near, far, left, right) and 2 m past its far fence. Each cast must land where it was aimed (a skill with a
// spot it lands on: Hailfletch's area, Veilstep's arrival, Strawman, a spell's lit strike, a shot's line), the dummy
// aimed at must register its damage, and nothing may go past the fence's fade band (#1193): its shots, its lights,
// its area, its falling arrows, a lure, the hero. `canary` pins every frame's aim to the yard's middle, whatever
// was aimed at (the owner's report after #1198: "arrow rain can only be cast at one spot, regardless of aiming"),
// which the landings must catch.
import type { Fixture, Lab, Pictured, Report } from './lab';
import { toLobby } from './hallMoves';
import { G } from '../../../src/state';
import { YARD, YARD_DUMMIES, YARD_FADE, yardClearance } from '../../../src/data/village';
import { SKILL_KEYS } from '../../../src/loot/loadoutFit';
import { weaponStyle } from '../../../src/loot/loadout';
import { castAt, clearUp, ground, readingOf, type Outcome, type Target } from './yardCast';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import type { SkillDef, SkillKey } from '../../../src/types';

/** Gear and skills to exercise in the training yard. */
export interface YardOptions {
  /** the hero as the set-up makes him (his gear), dressed so again in the village */
  fixture: Fixture;
  /** pin every frame's aim to the yard's middle, which every landing must catch */
  canary: boolean;
  /** only these skills (impl or name, any case); all the hero can cast when empty */
  skills: string[];
  /** picture the yard from above at each cast's landing, for the skills with one, aimed at the dummies */
  pictures: boolean;
}

/** How far past the fence anything may go (m): the fade band and a frame's flight. */
const PAST_FENCE = YARD_FADE + 0.15;
/** A dummy's chest, as a share of its height: where a mouse over it meets it. */
const CHEST = 0.56;
/** The dummies' names, left to right. */
const DUMMY_NAMES = ['left dummy', 'middle dummy', 'right dummy'];

/** A skill of the hero's on its key. */
interface Bound {
  key: SkillKey;
  def: SkillDef;
}

/** The hero's skills he can cast with his gear, each on its first key. */
function castable(hero: Player, wanted: string[]): Bound[] {
  const names = wanted.map((name) => name.toLowerCase());
  const found: Bound[] = [];
  for (const key of SKILL_KEYS) {
    const def = hero.skillAt(key)?.def;
    if (!def || found.some((skill) => skill.def.impl === def.impl)) continue;
    const named = names.includes(def.impl.toLowerCase()) || names.includes(def.name.toLowerCase());
    if (names.length && !named) continue;
    found.push({ key, def });
  }
  return found;
}

/** The yard's dummies, from left to right. */
function dummies(): Enemy[] {
  return YARD_DUMMIES.map(([x, z]) => {
    const dummy = G.enemies.find((foe) => foe.meter && Math.hypot(foe.pos.x - x, foe.pos.z - z) < 0.3);
    if (!dummy) throw new Error(`lab: yard: no training dummy at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    return dummy;
  });
}

/** Where every cast is aimed: each dummy's chest, four empty spots and past the far fence. */
function targets(standing: Enemy[]): Target[] {
  const atDummies = standing.map((dummy, i) => {
    const at = dummy.pos.clone();
    at.y = dummy.obj.position.y + dummy.height * CHEST;
    return { name: DUMMY_NAMES[i], at, dummy };
  });
  return [
    ...atDummies,
    { name: 'near spot', at: ground(0, -2.8) },
    // (clear of Stormcall's snap onto the middle dummy, 1.2 m past its body)
    { name: 'far spot', at: ground(-1.5, 4.2) },
    { name: 'left spot', at: ground(-5, 0) },
    { name: 'right spot', at: ground(5, 0) },
    { name: 'spot past the far fence', at: ground(1, YARD.halfZ + 2), outside: true },
  ];
}

/** Whether a skill deals damage (its `hits` say so). */
function damaging(hero: Player, def: SkillDef): boolean {
  const impl = hero.known.get(def.impl)?.impl;
  return (impl?.hits?.(def, hero.stats) ?? []).length > 0;
}

/** One skill's casts weighed: its line's parts and its problems. */
class Tally {
  readonly problems: string[] = [];
  private worstOff = 0;
  private worstOffAt = '';
  private worstPast = -Infinity;
  private worstPastAt = '';
  private struck = 0;
  private aimedAt = 0;
  landingsRead = 0;
  landingsOff = 0;
  /** dummies aimed at that a cast dealt nothing */
  dummiesMissed = 0;

  constructor(private readonly bound: Bound, private readonly hurts: boolean) {}

  private get name(): string {
    return `${this.bound.def.name} (${this.bound.key})`;
  }

  add(target: Target, outcome: Outcome): void {
    const name = `${this.name} aimed at the ${target.name}`;
    const reading = readingOf(this.bound.def);
    if (outcome.past > this.worstPast) {
      this.worstPast = outcome.past;
      this.worstPastAt = `${outcome.pastWhat}, aimed at the ${target.name}`;
    }
    if (outcome.past > PAST_FENCE) {
      this.problems.push(`${name}: ${outcome.pastWhat} went ${outcome.past.toFixed(2)} m past the fence`);
    }
    if (target.outside) {
      this.outside(name, outcome);
      return;
    }
    if (!outcome.cast && !outcome.needsFoe)
      this.problems.push(`${name} from ${outcome.stood.toFixed(1)} m: it was never cast`);
    if (target.dummy && this.hurts) {
      this.aimedAt++;
      if (outcome.struck) this.struck++;
      else {
        this.dummiesMissed++;
        if (outcome.cast) this.problems.push(`${name}: it registered no damage`);
      }
    }
    if (reading && outcome.off !== null) {
      this.landingsRead++;
      if (outcome.off > this.worstOff) {
        this.worstOff = outcome.off;
        this.worstOffAt = target.name;
      }
      if (outcome.off > outcome.allowed) {
        this.landingsOff++;
        this.problems.push(`${name} from ${outcome.stood.toFixed(1)} m: landed ${outcome.off.toFixed(2)} m from `
          + `where it was aimed (${outcome.allowed.toFixed(2)} m allowed)`);
      }
    } else if (reading && outcome.cast) {
      this.problems.push(`${name}: nothing to read where it landed`);
    }
  }

  /** Aimed past the fence: refused, or landed inside it. */
  private outside(name: string, outcome: Outcome): void {
    if (!outcome.landed || !readingOf(this.bound.def)) return;
    const inside = yardClearance(outcome.landed.x, outcome.landed.z);
    if (inside < -PAST_FENCE) this.problems.push(`${name}: landed ${(-inside).toFixed(2)} m past the fence`);
  }

  line(): string {
    const { def, key } = this.bound;
    const parts = [`${def.name} (${key}, ${def.impl})`];
    if (this.hurts) parts.push(`dummies struck as aimed ${this.struck}/${this.aimedAt}`);
    const reading = readingOf(def);
    if (reading) {
      const worst = this.worstOffAt || 'none';
      parts.push(`landed within ${this.worstOff.toFixed(2)} m of the aim (${reading}, worst at the ${worst})`);
    }
    parts.push(`furthest past the fence ${this.worstPast.toFixed(2)} m (${this.worstPastAt})`);
    return parts.join('; ');
  }
}

/** Picture the yard from above as a cast landed. */
function pictureOf(lab: Lab, def: SkillDef, target: Target, outcome: Outcome): Pictured {
  const label = `${def.name} aimed at the ${target.name}`;
  const notes = [outcome.off === null ? 'nothing read' : `landed ${outcome.off.toFixed(2)} m from the aim`];
  return lab.picture(label, ['plan'], notes, { at: ground(0, 0.5), distance: 15 });
}

/** Every castable skill at every target: its lines and problems. */
export async function measureYard(lab: Lab, options: YardOptions): Promise<Report> {
  await lab.setup({ ...options.fixture, fresh: true });
  await toLobby(lab);
  if (G.mode !== 'menu' || G.arena.place !== 'village') throw new Error('lab: yard: expected the village lobby');
  // (the lobby dresses him in his profile's gear as it shows: the fixture's again)
  lab.wield(options.fixture);
  const hero = G.player;
  const standing = dummies();
  await lab.until(() => standing.every((dummy) => !dummy.invulnerable), 150, 'the dummies never became targetable');
  const skills = castable(hero, options.skills);
  if (!skills.length)
    throw new Error(`lab: yard: the ${hero.cls.id} has no skill named ${options.skills.join(', ')}`);
  const lines: string[] = [
    `the ${hero.cls.id}, his weapons held ${weaponStyle(hero.cls, hero.gear) ?? 'as his class holds them'}:`,
  ];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let landingsRead = 0;
  let landingsOff = 0;
  let dummiesMissed = 0;
  for (const bound of skills) {
    const tally = new Tally(bound, damaging(hero, bound.def));
    for (const target of targets(standing)) {
      const outcome = await castAt(lab, bound.def, bound.key, target, options.canary);
      tally.add(target, outcome);
      if (options.pictures && readingOf(bound.def) && target.dummy) {
        moments.push(pictureOf(lab, bound.def, target, outcome));
      }
    }
    lines.push(tally.line());
    problems.push(...tally.problems);
    landingsRead += tally.landingsRead;
    landingsOff += tally.landingsOff;
    dummiesMissed += tally.dummiesMissed;
  }
  clearUp(hero);
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  lines.push(`canary (aim pinned to the yard's middle): ${landingsOff} of ${landingsRead} landings caught off, `
    + `${dummiesMissed} dummies aimed at struck by nothing`);
  // (what the casts found is the planted fault caught, said in their lines; a canary run fails only on missing it.
  // A hero with no landing to read, the warrior's blows, is caught by the dummies he no longer strikes)
  const missed = landingsOff === 0 && dummiesMissed === 0;
  return { text: lines.join('\n'), problems: missed ? ['canary: the pinned aim was caught by nothing'] : [], moments };
}
