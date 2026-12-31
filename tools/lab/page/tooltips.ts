// Each skill's tooltip held to the hits it deals (tools/lab `tooltips`). The hero is given modifiers of every kind
// (all damage, arcane, elemental, a crit's chance and share, casting speed: his stats set, which the tooltip and the
// damage roll both read), each skill's tooltip is read as the player reads it, and the skill is cast at foes stood
// where it strikes (as `hits` casts it, a drawn shot at full draw). Every hit that lands must be within a figure the
// tooltip states per hit (a crit within it raised by the crit's share; down to the least share it says a hit of it
// can deal, and one of them at its full figure), a crit's chance must be the hero's, and a hit dealt over time must
// come as often as it says. First, the hotbar's tooltip is hovered, the weapon's all damage raised and the hero's
// stats made again from his gear, and hovered again: its figure must follow. Last, each skill whose tooltip states
// what it gives the hero (the draught's Health, Iron Bellow's ward) is cast: what it gave must be the figure. With the
// canary, all damage and the hero's most Health are raised once the tooltip is read, as a tooltip behind a change
// would be: the hits must be found above it, and what was given off it. A skill whose damage a way of holding the
// weapons tunes (Bull Rush's shield, #398; Rending Cleave's two-hander and blades) must state, held that way, its
// figure as a one-hander states it times that tuning's share of its own; with the canary the shield's tuning is
// dropped from the skill held so, as a bonus lost would be: its figure must be found short. (Issue #256: the
// tooltips showed the base damage alone, not what the hero deals.)
import { middleOf } from './lab';
import type { Fixture, Lab, Report } from './lab';
import type { DerivedStats, HeldStyle, SkillDef, StyleTuning } from '../../../src/types';
import { G } from '../../../src/state';
import { RAMPAGE } from '../../../src/data/balance';
import { skillHits } from '../../../src/ui/skillDamage';
import { skillTooltip } from '../../../src/ui/tooltip';
import { holdFor, type BoundSkill } from './cast';
import { castAt, type Cast, type Hit, type Planting } from './hits';
import type { Enemy } from '../../../src/entities/enemy';
import type { Vec3 } from './sceneApi.ts';
import { gearsOf } from './gears';

/** Skills to compare against the damage shown in their tooltips. */
export interface TooltipsOptions {
  fixture: Fixture;
  /** the skills cast: their keys, behaviours or names (every one dealing damage the hero can use when none) */
  skills: string[];
  /** raise all damage once each tooltip is read: the hits must be found above what it states; and drop the shield's
   *  tuning from a skill held so: its figure must be found short of the one-hander's times that tuning */
  canary: boolean;
}

/** the way of holding weapons each style's figure is held against: a one-hander alone, as a skill's own tuning is */
const OWN_STYLE: HeldStyle = 'oneHanded';
/** the style the canary drops a skill's tuning from */
const DROPPED_STYLE: HeldStyle = 'shield';

/** the hero's modifiers while measured, one of every kind, so a tooltip leaving one out is caught */
const MODIFIERS: Partial<DerivedStats> = {
  damagePct: 40, arcanePct: 30, elementalPct: 25, crit: 35, critDmg: 70, castSpeed: 20,
};
/** the channels that build as they're held, and how long one is held to reach its most (s): Rampage's blows hit
 *  harder each punch landed (one a pace at least, every punch landing on the foes held in reach), and a hit at its
 *  full figure comes only once it's built all the way up */
const BUILDS: Record<string, number> = { rampage: RAMPAGE.most / RAMPAGE.perPunch * RAMPAGE.pace + 0.5 };
/** the canary's raise of all damage once a tooltip is read (%) */
const CANARY_PCT = 50;
/** the raise of the weapon's all damage for the hotbar's tooltip to follow (%) */
const GEAR_PCT = 30;
/** how far a hit may be off a figure shown, which is whole (half a point each way), and a followed figure (a point) */
const ROUNDING = 0.5;
const FOLLOW_SLACK = 1;
/** how far a stated pace may be off the hits' own, as a share: they fall on whole frames */
const PACE_SLACK = 0.06;
/** the hits on a foe its pace is taken after (a spin coming up to speed) */
const PACE_FROM = 3;
/** the hits outside what's stated listed of a skill at most */
const LISTED = 3;
/** the elemental tags (combat/damage) */
const ELEMENTAL = ['cold', 'fire', 'lightning'];

/** A kind of hit as the tooltip states it: what one is, its figure per hit as it rolls, the least share of it a hit
 *  can deal, and how often one comes, for one dealt over time (s). */
interface Stated {
  per: string;
  low: number;
  high: number;
  least: number;
  every?: number;
}

/** A skill's tooltip as read: its kinds of hit, a crit's chance and share (%), and its damage block's lines. */
interface Read {
  kinds: Stated[];
  crit: number;
  critDmg: number;
  lines: string[];
}

const frameTime = (): number => window.__labClock.frame / 1000;
const whole = (v: number): string => String(Math.round(v));

/** `low–high` as two numbers, or null. */
function rangeOf(text: string | null | undefined): [number, number] | null {
  const found = /(\d+)–(\d+)/.exec(text ?? '');
  return found ? [Number(found[1]), Number(found[2])] : null;
}

/** The kind of hit a line of the tooltip states, or null if it states none. */
function statedIn(line: Element): Stated | null {
  const range = rangeOf(line.querySelector('.tt-each')?.textContent);
  if (!range) return null;
  const text = line.textContent ?? '';
  const per = (line as HTMLElement).dataset.per ?? /per ([a-z ]+?)(,|$)/.exec(text)?.[1] ?? '?';
  const every = /every ([\d.]+) s/.exec(text)?.[1];
  const least = Number((line as HTMLElement).dataset.least ?? 1);
  return { per, low: range[0], high: range[1], least, ...(every ? { every: Number(every) } : {}) };
}

/** `def`'s tooltip as the hero's hotbar shows it, read as the player reads it. */
function readTooltip(def: SkillDef): Read {
  const card = document.createElement('div');
  card.innerHTML = skillTooltip(def)().html;
  const kinds = [...card.querySelectorAll('.tt-hit')].map(statedIn).filter((kind) => kind !== null);
  const crit = /([\d.]+)% chance for \+([\d.]+)%/.exec(card.querySelector('.tt-crit')?.textContent ?? '');
  const block = card.querySelectorAll('.tt-dmg > *');
  const lines = [...block].map((part) => part.textContent?.trim() ?? '').filter(Boolean);
  return { kinds, crit: Number(crit?.[1] ?? 0), critDmg: Number(crit?.[2] ?? 0), lines };
}

/** Whether `hit` is within what `kind` states: its figure (raised by a crit's share for a crit), down to its least. */
function within(hit: Hit, kind: Stated, critDmg: number): boolean {
  const raise = hit.crit ? 1 + critDmg / 100 : 1;
  const top = (kind.high + ROUNDING) * raise;
  const bottom = (kind.low - ROUNDING) * raise * kind.least;
  return hit.amount <= top && hit.amount >= bottom;
}

/** Whether `hit` reaches `kind`'s full figure (its least share aside). */
function full(hit: Hit, kind: Stated, critDmg: number): boolean {
  const raise = hit.crit ? 1 + critDmg / 100 : 1;
  return hit.amount >= (kind.low - ROUNDING) * raise;
}

/** The hits' amounts as `count low–high` (none: `none`). */
function spread(hits: Hit[], what: string): string {
  if (!hits.length) return `no ${what}s`;
  const amounts = hits.map((hit) => hit.amount);
  const counted = `${hits.length} ${what}${hits.length === 1 ? '' : 's'}`;
  return `${counted} ${whole(Math.min(...amounts))}–${whole(Math.max(...amounts))}`;
}

/** The time between hits on the foe struck most, past its first `PACE_FROM` (s), or null with too few. */
function paceOf(hits: Hit[]): number | null {
  const counts = new Map<number, Hit[]>();
  for (const hit of hits) counts.set(hit.foe, [...(counts.get(hit.foe) ?? []), hit]);
  const most = [...counts.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  if (most.length < PACE_FROM + 2) return null;
  const from = most[PACE_FROM];
  const last = most[most.length - 1];
  return ((last.frame - from.frame) * frameTime()) / (most.length - 1 - PACE_FROM);
}

/** A cast's lines and problems: each hit against what the tooltip states, a crit's chance, the pace over time. */
function judged(name: string, read: Read, cast: Cast): { lines: string[]; problems: string[] } {
  const problems: string[] = [];
  const lines = [`    ${read.lines.join(' | ')}`];
  if (!read.kinds.length) return { lines, problems: [`${name}: its tooltip states no damage it deals`] };
  // (what a Hollow Star swallows is stated in words: how many foes, not a figure)
  const struck = cast.hits.filter((hit) => !hit.swallowed);
  const crits = struck.filter((hit) => hit.crit);
  const plain = struck.filter((hit) => !hit.crit);
  const outside = struck.filter((hit) => !read.kinds.some((kind) => within(hit, kind, read.critDmg)));
  lines.push(`    landed ${spread(plain, 'hit')}, ${spread(crits, 'crit')}: ${outside.length} outside what it states`);
  if (!struck.length) problems.push(`${name}: no hit landed`);
  if (outside.length) {
    const listed = outside.slice(0, LISTED).map((hit) => `${whole(hit.amount)}${hit.crit ? ' (crit)' : ''}`);
    const of = `${outside.length} of ${struck.length} hits`;
    problems.push(`${name}: ${of} outside what it states (${listed.join(', ')})`);
  }
  for (const kind of read.kinds.filter((stated) => stated.least < 1)) {
    if (cast.hits.length && !cast.hits.some((hit) => full(hit, kind, read.critDmg))) {
      problems.push(`${name}: no hit at its full figure per ${kind.per} (${kind.low}–${kind.high})`);
    }
  }
  if (Math.abs(read.crit - G.player.stats.crit) > 0.05) {
    problems.push(`${name}: its crit chance is ${read.crit}%, the hero's ${G.player.stats.crit}%`);
  }
  const timed = read.kinds.find((kind) => kind.every);
  // (the hits of the kind that states a pace: a skill's other hits come as they come, and counted in they stretched
  // the pace on the foe struck most)
  const pace = timed ? paceOf(cast.hits.filter((hit) => within(hit, timed, read.critDmg))) : null;
  if (timed?.every && pace !== null) {
    lines.push(`    a hit every ${pace.toFixed(3)} s on a foe, as it states every ${timed.every} s`);
    if (Math.abs(pace - timed.every) > timed.every * PACE_SLACK) {
      problems.push(`${name}: a hit every ${pace.toFixed(3)} s on a foe, not every ${timed.every} s as it states`);
    }
  }
  return { lines, problems };
}

/** The hero's damage modifiers set to `MODIFIERS`. */
function setModifiers(): void {
  Object.assign(G.player.stats, MODIFIERS);
}

/** The canary's plant: all damage raised as the cast begins, its tooltip read before. */
function raiseDamage(): boolean {
  G.player.stats.damagePct += CANARY_PCT;
  return true;
}

/** A channel held to its most as the player holds it (`BUILDS`): its foes held where they stood, as he walks after
 *  those its blows drive back (stood still, Rampage's knock drove them out of its reach within a second), and his
 *  Energy kept full (its drain rises as it builds) for `seconds`; the canary's raise as it begins. */
function heldUp(canary: boolean, seconds: number): Planting {
  const spots = new Map<Enemy, Vec3>();
  let raised = false;
  return (frame, cast) => {
    if (canary && !raised) raised = raiseDamage();
    for (const foe of cast.foes) {
      const spot = spots.get(foe) ?? foe.pos.clone();
      spots.set(foe, spot);
      foe.pos.copy(spot);
    }
    G.player.energy = G.player.stats.maxEnergy;
    return frame * window.__labClock.frame >= seconds * 1000;
  };
}

/** The damage skills cast held that way: those asked for, or every one he knows, can use and that deals damage. */
function skillsOf(options: TooltipsOptions): SkillDef[] {
  const usable = [...G.player.known.values()].map((known) => known.def).filter((def) => G.player.usable(def));
  if (!options.skills.length) return usable.filter((def) => (def.damage ?? 0) > 0);
  const named = (def: SkillDef, wanted: string) => [def.key, def.impl, def.name].includes(wanted);
  return usable.filter((def) => options.skills.some((wanted) => named(def, wanted)));
}

/** The class's own entry for `def` (its tuning for each style with it), as its data has it. */
function ownDefOf(def: SkillDef): SkillDef | undefined {
  return G.player.cls.skills.find((skill) => skill.impl === def.impl);
}

/** With the canary, `def`'s damage tuning for the style held dropped from the skill the hero knows, as a bonus lost
 *  would be: the skill as its class's own entry has it (as it was, for another style or a skill with no tuning). */
function dropTuning(def: SkillDef, gear: HeldStyle | undefined): SkillDef {
  const own = ownDefOf(def);
  const known = G.player.known.get(def.impl);
  if (gear !== DROPPED_STYLE || !own?.styles?.[gear]?.damage || !known) return def;
  known.def = own;
  return own;
}

/** Each damage skill held `gear`'s way, its tooltip read and cast at its foes; each one's first figure per hit noted
 *  by its name in `figures`. */
async function gearRound(
  lab: Lab, options: TooltipsOptions, gear: HeldStyle | undefined, figures: Map<string, number>,
): Promise<Found> {
  const fixture: Fixture = { ...options.fixture, gear };
  await lab.setup(fixture);
  const found: Found = { lines: [gear ?? G.player.cls.id], problems: [] };
  for (const held of skillsOf(options)) {
    const def = options.canary ? dropTuning(held, gear) : held;
    setModifiers();
    const read = readTooltip(def);
    if (read.kinds.length) figures.set(def.name, read.kinds[0].high);
    const lasting = read.kinds.some((kind) => kind.every) && !def.channel ? def.duration ?? 0 : 0;
    const plant = options.canary ? raiseDamage : null;
    const builds = BUILDS[def.impl];
    const holding = (skill: BoundSkill) => builds ?? holdFor(skill.def);
    const planting = builds ? heldUp(options.canary, builds) : plant;
    // (his modifiers set again on the hero the cast's set-up builds afresh: set on this one alone, every hit was dealt
    // and every crit rolled at his own stats, under the figures read with them)
    const cast = await castAt(lab, fixture, def.name, holding, planting, undefined, lasting, setModifiers);
    const name = gear ? `${def.name} (${gear})` : def.name;
    const judgedCast = judged(name, read, cast);
    found.lines.push(`  ${def.name}`, ...judgedCast.lines);
    found.problems.push(...judgedCast.problems);
  }
  return found;
}

/** A style's figure for a skill against what its tuning says: the one-hander's times the tuning's share of its own. */
interface StyleFigure {
  name: string;
  style: HeldStyle;
  figure: number;
  /** the tuning's damage as a share of the skill's own */
  share: number;
  wanted: number;
}

/** The base of the first kind of hit `def` states, by the weapon held where it's tuned for one (a chain's first cut
 *  is a share of its damage, and of another size with a great weapon). */
function firstBase(def: SkillDef): number {
  return skillHits(def, null)[0]?.base ?? def.damage ?? 0;
}

/** Each skill whose damage a style tunes, its figure held that way against the one-hander's times that tuning's
 *  share of its own damage: the figures as lines, and those off as problems. */
function styleFigures(figures: Map<HeldStyle, Map<string, number>>): Found {
  const own = figures.get(OWN_STYLE);
  const found: Found = { lines: [], problems: [] };
  if (!own) return found;
  const compared: StyleFigure[] = [];
  for (const def of G.player.cls.skills) {
    const base = own.get(def.name);
    for (const [style, tuning] of Object.entries(def.styles ?? {}) as [HeldStyle, StyleTuning][]) {
      const figure = figures.get(style)?.get(def.name);
      if (!tuning.damage || !def.damage || base === undefined || figure === undefined) continue;
      const share = firstBase({ ...def, ...tuning } as SkillDef) / firstBase(def);
      compared.push({ name: def.name, style, figure, share, wanted: base * share });
    }
  }
  if (!compared.length) return found;
  found.lines.push('styles');
  for (const one of compared) {
    const said = `${one.name} (${one.style}): states ${one.figure} at most`;
    found.lines.push(`  ${said}, its tuning's share of the one-hander's ${whole(one.wanted)}`);
    // (each figure is whole, half a point each way: the one-hander's off by that times the share, this one's by that)
    if (Math.abs(one.figure - one.wanted) > ROUNDING * (1 + one.share)) {
      found.problems.push(`${said}, not its tuning's share of the one-hander's ${whole(one.wanted)}`);
    }
  }
  return found;
}

/** What a round found: lines for the report, and its problems. */
interface Found {
  lines: string[];
  problems: string[];
}

/** What a tooltip states its skill gives the hero (Health restored, a ward's blows absorbed, a wall's life), and its
 *  figure. */
interface Given {
  what: 'heal' | 'ward' | 'wall';
  figure: number;
}

/** What `def`'s tooltip states it gives the hero, or null if it states nothing given. */
function givenIn(def: SkillDef): Given | null {
  const card = document.createElement('div');
  card.innerHTML = skillTooltip(def)().html;
  for (const what of ['heal', 'ward', 'wall'] as const) {
    const figure = card.querySelector(`.tt-${what}`)?.textContent;
    if (figure) return { what, figure: Number(figure) };
  }
  return null;
}

/** the Health the hero was asked to restore since `catchHeals` (`Player.heal`'s amounts, before his most caps them) */
let healed: number[] = [];
/** the heroes whose heals are caught (a set-up keeps the hero: caught twice, each heal counted twice) */
const catching = new WeakSet<object>();

/** A plant: every heal asked of the hero caught from now on (with the canary, his most Health raised first, as a
 *  tooltip behind a change would be). */
function catchHeals(canary: boolean): () => boolean {
  return () => {
    const hero = G.player;
    if (canary) hero.stats.maxLife *= 1 + CANARY_PCT / 100;
    healed = [];
    if (catching.has(hero)) return true;
    catching.add(hero);
    const heal = hero.heal.bind(hero);
    hero.heal = (amount, silent) => {
      healed.push(amount);
      heal(amount, silent);
    };
    return true;
  };
}

/** A wall the cast raised: its life as it first stood (0: none rose), and the frame it rose on. */
interface WallSeen {
  life: number;
  frame: number;
}

/** A plant: `plant`'s, and with `wall`, the life of the wall standing last (`life`) once one rises, noted in `seen`;
 *  planted once both are (a plant is asked again only until it says it's planted: `castAt`, so a watch that said so
 *  at once never saw the wall rise). */
function watchingWalls(plant: () => boolean, wall: boolean, life: () => number, seen: WallSeen): Planting {
  let planted = false;
  return (frame) => {
    planted ||= plant();
    const now = wall ? life() : 0;
    if (now > 0 && !seen.life) Object.assign(seen, { life: now, frame });
    return planted && (!wall || seen.life > 0);
  };
}

/** The life of the wall standing last (0: none), through the lab's own module of the walls, loaded only for a wall:
 *  one importing the game's walls itself wouldn't load in an A/B's commit from before them, and one put together by
 *  hand is a second copy of them, never raised. */
async function wallLife(): Promise<() => number> {
  return (await import('./hedgeward')).lastWallLife;
}

/** What a skill gave the hero as its `what` once cast: the Health it restored, the ward it raised, or the life of the
 *  wall it raised (`seen`, read as it rose). */
function gaveOf(what: Given['what'], seen: WallSeen): number {
  if (what === 'heal') return healed.reduce((sum, amount) => sum + amount, 0);
  if (what === 'wall') return seen.life;
  return G.player.ward?.amount ?? 0;
}

/**
 * Each skill whose tooltip states what it gives the hero (the draught's Health, Iron Bellow's ward), cast as the
 * player casts it: what it gave must be the figure stated.
 */
async function givenRound(lab: Lab, options: TooltipsOptions): Promise<Found> {
  const fixture: Fixture = { ...options.fixture, gear: undefined, weapon: undefined };
  await lab.setup(fixture);
  const found: Found = { lines: ['given'], problems: [] };
  const usable = [...G.player.known.values()].map((known) => known.def).filter((def) => G.player.usable(def));
  const named = (def: SkillDef) => [def.key, def.impl, def.name].some((name) => options.skills.includes(name));
  for (const def of usable.filter((each) => !options.skills.length || named(each))) {
    setModifiers();
    const first = givenIn(def);
    if (!first) continue;
    // (its figure read on the hero the cast's own set-up builds, before the canary's raise: read on the one before,
    // the last cast's canary had raised his most Health already, the figure with it, and the raise went unseen)
    let given = first;
    const readFresh = (): void => {
      setModifiers();
      given = givenIn(def) ?? given;
    };
    const seen: WallSeen = { life: 0, frame: -1 };
    const wall = given.what === 'wall';
    const life = wall ? await wallLife() : () => 0;
    const plant = watchingWalls(catchHeals(options.canary), wall, life, seen);
    await castAt(lab, fixture, def.name, (skill) => holdFor(skill.def), plant, undefined, 0, readFresh);
    const gave = gaveOf(given.what, seen);
    const stood = wall ? (seen.life ? ` (risen on the cast's frame ${seen.frame})` : ' (none rose)') : '';
    found.lines.push(`  ${def.name}: states a ${given.what} of ${given.figure}, gave ${whole(gave)}${stood}`);
    if (Math.abs(gave - given.figure) > ROUNDING) {
      found.problems.push(`${def.name}: gave a ${given.what} of ${whole(gave)}, not the ${given.figure} it states`);
    }
  }
  return found;
}

/** The share the hero's modifiers make `def`'s hits of their base, by the rule the issue sets out (#256). */
function scaleOf(def: SkillDef, stats: DerivedStats): number {
  let pct = stats.damagePct;
  if (def.tags.includes('arcane')) pct += stats.arcanePct;
  if (def.tags.some((tag) => ELEMENTAL.includes(tag))) pct += stats.elementalPct;
  return 1 + pct / 100;
}

/** The hotbar's first slot hovered afresh (the mouse off it and back), and its tooltip's first figure per hit. */
async function hovered(lab: Lab, slot: Element): Promise<[number, number] | null> {
  await lab.mouseTo({ x: 1, y: 1 });
  await lab.mouseTo(middleOf(slot));
  return rangeOf(document.querySelector('#tooltip .tt-each')?.textContent);
}

/**
 * The hotbar's first skill hovered, the weapon's all damage raised by `GEAR_PCT` and the hero's stats made again from
 * his gear (as equipping it does), and hovered again: its figure must follow his stats. His stats made again after.
 */
async function followsGear(lab: Lab, options: TooltipsOptions): Promise<Found> {
  // (his own weapons, as his profile has them: stats made again from it hold its weapons again, and a style `--gear`
  // set ahead of them went back to the profile's, its skills with it)
  await lab.setup({ ...options.fixture, gear: undefined, weapon: undefined });
  const slot = document.querySelector('#hotbar .slot');
  const def = G.player.skillAt('mouse0')?.def;
  const weapon = G.profile.equipped.weapon;
  if (!slot || !def || !weapon) throw new Error('lab: tooltips: no hotbar slot, basic attack or weapon to follow');
  const before = await hovered(lab, slot);
  const scaleBefore = scaleOf(def, G.player.stats);
  const had = weapon.stats.damagePct;
  weapon.stats.damagePct = (had ?? 0) + GEAR_PCT;
  G.player.recomputeStats(G.profile.equipped);
  const after = await hovered(lab, slot);
  const ratio = scaleOf(def, G.player.stats) / scaleBefore;
  if (had === undefined) delete weapon.stats.damagePct;
  else weapon.stats.damagePct = had;
  G.player.recomputeStats(G.profile.equipped);
  await lab.mouseTo({ x: 1, y: 1 });
  const shown = (range: [number, number] | null) => (range ? `${range[0]}–${range[1]}` : 'no figure');
  const lines = [
    `gear: the hotbar's ${def.name}: ${shown(before)}; the weapon's all damage +${GEAR_PCT}%: ${shown(after)} `
      + `(the hero's stats ×${ratio.toFixed(3)})`,
  ];
  if (!before || !after) return { lines, problems: ['gear: the hotbar\'s tooltip states no damage per hit'] };
  const wanted = before[1] * ratio;
  if (Math.abs(after[1] - wanted) > FOLLOW_SLACK + ROUNDING * ratio) {
    return { lines, problems: [`gear: the hotbar's tooltip says ${after[1]} at most, not ${whole(wanted)}`] };
  }
  return { lines, problems: [] };
}

/** `lab tooltips`: each damage skill's tooltip held to the hits it deals, and the hotbar's to the gear. */
export async function tooltips(lab: Lab, options: TooltipsOptions): Promise<Report> {
  const gear = await followsGear(lab, options);
  const lines = [...gear.lines];
  const problems = [...gear.problems];
  const figures = new Map<HeldStyle, Map<string, number>>();
  for (const style of gearsOf(options.fixture)) {
    const stated = new Map<string, number>();
    if (style) figures.set(style, stated);
    const round = await gearRound(lab, options, style, stated);
    lines.push(...round.lines);
    problems.push(...round.problems);
  }
  const styled = styleFigures(figures);
  lines.push(...styled.lines);
  problems.push(...styled.problems);
  const given = await givenRound(lab, options);
  lines.push(...given.lines);
  problems.push(...given.problems);
  lines.push(...problems.map((problem) => `! ${problem}`));
  if (!options.canary) return { text: lines.join('\n'), problems };
  const missed: string[] = [];
  const caught = problems.some((problem) => problem.includes('outside what it states'));
  lines.push(`canary: ${caught ? 'the raised damage caught' : 'the raised damage went unseen'}`);
  if (!caught) missed.push('the canary\'s raised damage went unseen');
  if (styled.lines.length && figures.has(DROPPED_STYLE)) {
    const dropped = problems.some((problem) => problem.includes(`(${DROPPED_STYLE}): states`));
    lines.push(`canary: the ${DROPPED_STYLE}'s tuning dropped ${dropped ? 'caught' : 'went unseen'}`);
    if (!dropped) missed.push(`the canary's ${DROPPED_STYLE} tuning dropped went unseen`);
  }
  if (given.lines.length > 1) {
    const raised = problems.some((problem) => / gave a .* not the /.test(problem));
    lines.push(`canary: ${raised ? 'the raised Health caught' : 'the raised Health went unseen'}`);
    if (!raised) missed.push('the canary\'s raised Health went unseen');
  }
  return { text: lines.join('\n'), problems: missed };
}
