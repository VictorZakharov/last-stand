// A hero's page of the guide: one screen, made from his data (data/classes). Down its left he stands in action, the
// chosen weapon in his hands (`heroArt.ts`), under his name and over his figures. Beside him, a tab a way to fight
// (`heroWays.ts`: what he holds, or his staff's school), and for the one chosen its good and bad sides, his skills as
// a wall of their paintings, the combos they make, and one card that tells whatever was picked last: a skill as its
// tooltip states it, a combo, how to play him, or his gear. What is picked is `HeroPick`: each way is a page of its
// own and each card one of its own in it, made apart and kept (`leaves.ts`), a click turning to it. The words are
// data/guide.ts's.
import { SLOTS, SLOT_INFO, STATS } from '../../data/items';
import { CLASS_NOTES, type ClassNote, type ComboNote } from '../../data/guide';
import { basesFor, gearOf, implicitsFor } from '../../loot/items';
import { SKILL_KEYS, defaultLoadout, forStyle, usableWith } from '../../loot/loadout';
import { input } from '../../core/input';
import { G } from '../../state';
import { skillTooltip } from '../tooltip';
import { skillIconHTML } from '../skillArt';
import { itemIconSVG } from '../itemIcons';
import type { ClassDef, SkillDef, SkillKey, Slot } from '../../types';
import { keyCap, num, pic, secs, whole } from './parts';
import { skillHits } from '../skillDamage';
import { CLASSES } from '../../data/classes/index';
import { rangerShot } from '../../data/classes/ranger';
import { sample, waysOf, type HeroWay } from './heroWays';

const EMPTY_NOTE: ClassNote = { overview: '', tips: [], skills: {}, combos: [] };

/** A class's notes (none yet: an empty one, its page made from its data alone). */
export const classNote = (cls: ClassDef): ClassNote => CLASS_NOTES[cls.id] ?? EMPTY_NOTE;

/** Each of the class's skills once (the draught is listed under several keys' defaults alike). */
const skillsOf = (cls: ClassDef): SkillDef[] =>
  cls.skills.filter((skill, i) => cls.skills.findIndex((other) => other.impl === skill.impl) === i);
const skillOf = (cls: ClassDef, impl: string | null): SkillDef | undefined =>
  (impl ? cls.skills.find((skill) => skill.impl === impl) : undefined);

// --- what is picked ---------------------------------------------------------------------------------------------------

/** What a hero's page shows: his way to fight, and what its card tells (`skill:nockShot`, `combo:2`, `play`, `gear`). */
export interface HeroPick { way: string; card: string }
const picks = new Map<string, HeroPick>();

/** Whether `way` is how the hero being played fights now: his own figures then. */
function inHand(cls: ClassDef, way: HeroWay): boolean {
  if (G.player?.cls.id !== cls.id) return false;
  const now = defaultLoadout(cls, gearOf(cls, G.profile.equipped));
  return SKILL_KEYS.every((key) => now[key] === way.loadout[key]);
}

/** What `cls`'s page shows: what was last picked, else the way the hero played holds his weapons now and how to play it
 *  (kept once his page is up, `setPick`: his picture is asked for as the guide opens on another's, his weapons changed
 *  before he's looked at). */
export function pickOf(cls: ClassDef): HeroPick {
  const pick = picks.get(cls.id);
  if (pick) return pick;
  const ways = waysOf(cls);
  return { way: (ways.find((each) => inHand(cls, each)) ?? ways[0]).id, card: 'play' };
}

const wayOf = (cls: ClassDef, id: string): HeroWay => {
  const ways = waysOf(cls);
  return ways.find((way) => way.id === id) ?? ways[0];
};

/** What his page shows once the way `id` is chosen on it. The card keeps to its key: the skill the new way has there. */
export function withWay(cls: ClassDef, id: string, { way: from, card } = pickOf(cls)): HeroPick {
  if (id === from) return { way: from, card };
  const before = wayOf(cls, from), way = wayOf(cls, id);
  const [kind, what] = card.split(':');
  if (kind === 'combo') return { way: id, card: `skill:${way.loadout.mouse0}` };
  const key = kind === 'skill' ? SKILL_KEYS.find((each) => before.loadout[each] === what) : undefined;
  return { way: id, card: key ? `skill:${way.loadout[key] ?? way.loadout.mouse0}` : card };
}

/** `cls`'s page shows `pick` from now on. */
export function setPick(cls: ClassDef, pick: HeroPick): void { picks.set(cls.id, { ...pick }); }

/** The picture of him his page of the way `id` shows (`heroArt.ts`). */
export const artOf = (cls: ClassDef, id = pickOf(cls).way): `art:${string}:${string}` => `art:${cls.id}:${wayOf(cls, id).id}`;

// --- his skills as the way holds them -----------------------------------------------------------------------------------

/** `def` as it is with the way's weapon in hand (the first of its bases, or `base`): its figures, and a bolt's art. */
function held(def: SkillDef, way: HeroWay, base = way.weapons[0] ?? null): SkillDef {
  return def.impl === 'nockShot' ? rangerShot(def, base) : forStyle(def, (way.style || null) as never, base);
}

/** The way's skills: those on his keys, in their order (null: a key left free), then those he can bind besides. */
function wall(cls: ClassDef, way: HeroWay): { key: SkillKey | null; def: SkillDef | null }[] {
  const gear = gearOf(cls, way.equipped);
  const bar = SKILL_KEYS.map((key) => ({ key, def: skillOf(cls, way.loadout[key]) ?? null }));
  const bound = new Set(bar.map(({ def }) => def?.impl));
  const spare = skillsOf(cls).filter((def) => !bound.has(def.impl) && usableWith(def, gear));
  return [...bar, ...spare.map((def) => ({ key: null, def }))];
}

/** The combos of the notes this way can do. */
function combosOf(cls: ClassDef, way: HeroWay): ComboNote[] {
  const has = new Set(wall(cls, way).map(({ def }) => def?.impl));
  return classNote(cls).combos.filter((combo) => combo.steps.every((impl) => has.has(impl)));
}

/** The cap of the key a skill is on; none on touch, whose buttons wear the skills' own paintings. */
const capOf = (key: SkillKey | null | undefined): string => (key && !input.touchMode ? keyCap(key) : '');
/** A skill's painting. */
const art = (def: SkillDef): string => `<span class="gd-ic">${skillIconHTML(def)}</span>`;
const tint = (def: SkillDef): string => `--c:${def.icon.color}`;

// --- the page's parts -------------------------------------------------------------------------------------------------

/** His name in the logo's forged steel, as the hall of heroes has it, without the hall's red glow behind it, hardly seen
 *  over his scene. Its filter is worked a strip a frame (`data-strips`, `kit/svgArt.ts`): whole, it held the frame his
 *  page is made in 14 to 21 ms. */
const steelName = (cls: ClassDef): string =>
  `<div class="gh-name" role="heading" aria-level="2" aria-label="${cls.name}">`
  + '<svg viewBox="0 0 600 110" data-strips aria-hidden="true"><text x="300" y="86" text-anchor="middle" '
  + 'font-family="Cinzel, Georgia, serif" font-weight="900" font-size="92" letter-spacing="10" fill="url(#logo-steel)" '
  + `filter="url(#logo-metal)">${cls.name.toUpperCase()}</text></svg></div>`;

/** His own figures; under the first three, a bar of their share of the most any hero has (under a percentage it read as
 *  the percentage's own: 5% over a bar two thirds full). */
function figures(cls: ClassDef): string {
  const base = cls.base;
  const most = (of: (from: ClassDef['base']) => number): number =>
    Math.max(...Object.values(CLASSES).map((each) => of(each.base)), 1e-6);
  const cell = (label: string, text: string, more: string, style = ''): string =>
    `<div class="gh-fig"${style}><small>${label}</small><div class="gh-num"><b>${text}</b> <span>${more}</span></div></div>`;
  const bar = (of: (from: ClassDef['base']) => number, colour: string): string =>
    ` style="--c:${colour};--v:${(100 * of(base)) / most(of)}%"`;
  return `<div class="gh-figs">${[
    cell('Health', whole(base.life), `+${num(base.lifeRegen)}/s`, bar((from) => from.life, 'var(--life-bar)')),
    cell('Energy', whole(base.energy), `+${num(base.energyRegen)}/s`, bar((from) => from.energy, 'var(--energy-bar)')),
    cell('Speed', num(base.moveSpeed), 'm/s', bar((from) => from.moveSpeed, 'var(--highlight)')),
    cell('Critical', `${num(base.crit)}%`, 'chance'),
    cell('Armour', `${num(base.armor)}%`, 'physical'),
    cell('Resistance', `${num(base.resist)}%`, 'magic'),
  ].join('')}</div>`;
}

/** How he plays, five pips a trait. */
function traits(cls: ClassDef): string {
  const pips = (n: number): string => Array.from({ length: 5 }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('');
  return `<div class="gh-traits">${(cls.hall?.traits ?? []).map((trait) =>
    `<div class="gh-trait" aria-label="${trait.label}, ${trait.value} of 5"><small>${trait.label}</small><em>${pips(trait.value)}</em></div>`).join('')}</div>`;
}

/** The light of the way chosen: his staff's crystal, or his own colour. */
const glowOf = (cls: ClassDef, way: HeroWay): string => way.colour ?? cls.accent;

const scene = (cls: ClassDef, way: HeroWay): string =>
  `${pic(artOf(cls, way.id), 'gh-hero')}<i class="gh-spin" aria-hidden="true"></i>${steelName(cls)}<div class="gh-role">${cls.hall?.role ?? ''}</div>`
  + `<div class="gh-foot">${traits(cls)}${figures(cls)}</div>`;

/** What a way's tab shows beside its name: what he holds, painted; a school's spell; bare hands' own blow. */
function wayArt(cls: ClassDef, way: HeroWay): string {
  const { weapon, offhand } = way.equipped;
  if (cls.schools || !(weapon || offhand)) {
    const spell = skillOf(cls, way.loadout.mouse0) ?? skillOf(cls, cls.schools?.bare ?? null);
    return spell ? art(spell) : '';
  }
  return [weapon, offhand].map((item) => (item ? `<span class="gh-item">${itemIconSVG(item)}</span>` : '')).join('');
}

/** A tab's name, one of two words on two lines. */
const onLines = (name: string): string => name.replace(/([- ])(?=\S)/, (between) => `${between.trim()}<br>`);

const wayTabs = (cls: ClassDef, chosen: HeroWay): string => waysOf(cls).map((way) => {
  const on = way === chosen;
  return `<button class="gh-tab${on ? ' active' : ''}" data-gw="${way.id}" role="tab" aria-selected="${on}"`
    + `${way.colour ? ` style="--c:${way.colour}"` : ''}><span class="gh-arms">${wayArt(cls, way)}</span>`
    + `<b>${onLines(way.tab)}</b></button>`;
}).join('');

type Figure = [figure: string, of: string] | null;
/** A spell's figures: what it deals a second on one foe (its first kind of hit over its cast and draw), how fast and how
 *  wide: what a staff is chosen by. */
function spellFigures(def: SkillDef): Figure[] {
  const hit = skillHits(def, null)[0];
  const each = hit ? (hit.rate ? hit.base * hit.rate : hit.base / Math.max(0.1, def.castTime + (def.draw ?? 0))) : 0;
  return [def.heal && !def.damage ? [whole(def.heal), 'healed a second'] : [whole(each), 'damage a second'],
    def.channel ? null : def.draw ? [num(def.draw, 2), 's to charge'] : [num(def.castTime, 2), 's a cast'],
    def.radius ? [num(def.radius), 'm burst'] : def.width ? [num(def.width), 'm wide']
      : def.splitCount ? [`${def.splitCount}`, 'splinters'] : null];
}
/** A weapon's: what its plain attack deals, how fast it comes, and what it gives back or how far it reaches. */
function attackFigures(def: SkillDef): Figure[] {
  const hit = skillHits(def, null)[0];
  const shot = def.impl === 'nockShot';
  return [hit ? [whole(hit.base), shot && !def.snap ? 'damage, fully drawn' : shot ? 'damage a shot' : 'damage a hit'] : null,
    shot && !def.snap ? [num(def.draw ?? 0, 2), 's to draw'] : [num(def.castTime, 2), shot ? 's to reload' : 's to strike'],
    def.gain ? [`+${def.gain}`, 'Energy a hit'] : def.range ? [num(def.range), 'm reach'] : null];
}
/** The figures of the way's plain attack, the units in small print (in the figures' own capitals "2.8 m" read as 2.8
 *  million). */
function wayFigures(cls: ClassDef, way: HeroWay): string {
  const attack = skillOf(cls, way.loadout.mouse0);
  if (!attack) return '';
  const figures = cls.schools ? spellFigures(attack) : attackFigures(held(attack, way));
  return `<div class="gh-spell">${figures.map((said) => (said ? `<span><b>${said[0]}</b> ${said[1]}</span>` : '')).join('')}</div>`;
}

/** The way in words: how it's fought with, and its good and bad sides. */
function wayWords(cls: ClassDef, way: HeroWay): string {
  const side = (kind: 'good' | 'bad', lines: string[]): string =>
    `<ul class="gh-side ${kind}">${lines.map((line) => `<li>${line}</li>`).join('')}</ul>`;
  return `<div class="gh-how"><h3>${way.name}</h3><p>${way.how}</p>${wayFigures(cls, way)}</div>`
    + side('good', way.strengths) + side('bad', way.weaknesses);
}

/** `each` laid in rows, the first of `first` and the rest under it. */
function rows(each: string[], first: number): string {
  const row = (of: string[]): string => (of.length ? `<div class="gh-row n${of.length}">${of.join('')}</div>` : '');
  return row(each.slice(0, first)) + row(each.slice(first));
}

/** The wall of his skills: two rows of four. */
function tiles(cls: ClassDef, way: HeroWay, picked: string): string {
  const each = wall(cls, way).map(({ key, def }) => {
    // (on no key as he starts: "Any key" there read as the key that casts it, "Bind it" as an order)
    const cap = key ? capOf(key) : '<kbd class="gd-key any" title="Bind it to any key">Not on bar</kbd>';
    if (!def) return `<div class="gh-tile none">${cap}<b>Free</b><small>Bind any skill here</small></div>`;
    const card = `skill:${def.impl}`;
    return `<button class="gh-tile${card === picked ? ' active' : ''}" data-gp="${card}" style="${tint(def)}">`
      + `${art(held(def, way))}${cap}<b>${def.name}</b></button>`;
  });
  return rows(each, 4);
}

/** The combos the way can do, each its skills' paintings in order. */
function combos(cls: ClassDef, way: HeroWay, picked: string): string {
  const known = combosOf(cls, way);
  const each = known.map((combo, i) => {
    const steps = combo.steps.map((impl) => art(held(skillOf(cls, impl)!, way))).join('');
    return `<button class="gh-combo${picked === `combo:${i}` ? ' active' : ''}" data-gp="combo:${i}">`
      + `<span class="gh-steps">${steps}</span><b>${combo.name}</b></button>`;
  });
  return rows(each, known.length > 3 ? Math.ceil(known.length / 2) : 3);
}

// --- the card ---------------------------------------------------------------------------------------------------------

/** The card's head: a painting across it, its title over the painting's foot. */
const banner = (def: SkillDef, title: string, under: string, cap = ''): string =>
  `<div class="gh-banner" style="${tint(def)}">${art(def)}${cap}<h3>${title}</h3><small>${under}</small></div>`;
const lines = (said: string[], kind = ''): string => `<ul class="gh-lines ${kind}">${said.map((line) => `<li>${line}</li>`).join('')}</ul>`;

/** The figures of `as` that differ from `def`'s. */
function changed(def: SkillDef, as: SkillDef): string {
  return [as.damage !== def.damage && `base damage ${whole(as.damage ?? 0)} (from ${whole(def.damage ?? 0)})`,
    as.castTime !== def.castTime && `${secs(as.castTime)} ${as.combo ? 'to open' : def.draw ? 'a reload' : 'a swing'} (from ${secs(def.castTime)})`,
    as.gain !== def.gain && `+${as.gain} Energy a hit`,
    as.burn && as.burn !== def.burn && `a full draw burns for ${whole(as.burn.perSecond)} a second over ${secs(as.burn.seconds)}`,
  ].filter(Boolean).join(', ');
}

/** The way's other weapons that change the skill, each its picture and the figures it changes. */
function otherWeapons(cls: ClassDef, way: HeroWay, def: SkillDef): string {
  const first = held(def, way);
  const rows = way.weapons.slice(1).map((base) => ({ base, figures: changed(first, held(def, way, base)) }))
    .filter(({ figures }) => figures);
  return rows.map(({ base, figures }) => `<div class="gh-other"><span class="gh-item">${itemIconSVG(sample(cls, 'weapon', base))}</span>`
    + `<span><b>${base}</b> ${figures}</span></div>`).join('');
}

function skillCard(cls: ClassDef, way: HeroWay, impl: string): string {
  const def = skillOf(cls, impl) ?? skillsOf(cls)[0];
  const mine = inHand(cls, way);
  const as = held(def, way);
  const tip = classNote(cls).skills[def.impl];
  const key = SKILL_KEYS.find((each) => way.loadout[each] === def.impl);
  return banner(as, def.name, def.tags.join(' · '), capOf(key))
    + `<div class="gh-text"><div class="gd-scard">${skillTooltip(mine ? def : as, mine)().html}</div>`
    + otherWeapons(cls, way, def)
    + (tip ? lines(Array.isArray(tip) ? tip : [tip], 'tips') : '')
    + `<small class="gh-whose">${mine ? 'Your own figures, with your gear.' : 'Base figures, before gear.'}</small></div>`;
}

/** the longest a skill's line runs before it's cut at a comma */
const LINE_MOST = 90;
/** What a skill does in a line: its description's first sentence, a long one's first clause. */
function inShort(def: SkillDef): string {
  const said = def.desc.split(/[.:;](?:\s|$)/)[0];
  const comma = said.indexOf(',', LINE_MOST / 3);
  return `${said.length > LINE_MOST && comma > 0 ? said.slice(0, comma) : said}.`;
}

/** A combo's card: its skills across the head, how it goes, and each skill in turn with its key, a click away from its
 *  own card. */
function comboCard(cls: ClassDef, way: HeroWay, combo: ComboNote): string {
  const steps = combo.steps.map((impl) => held(skillOf(cls, impl)!, way));
  const rows = steps.map((def) => {
    const key = SKILL_KEYS.find((each) => way.loadout[each] === def.impl);
    return `<button class="gh-step" data-gp="skill:${def.impl}" style="${tint(def)}"><span class="gh-shot">${art(def)}${capOf(key)}</span>`
      + `<span class="gh-does"><b>${def.name}</b><small>${inShort(def)}</small></span></button>`;
  });
  return `<div class="gh-banner combo">${steps.map(art).join('')}<h3>${combo.name}</h3><small>Combo</small></div>`
    + `<div class="gh-text"><p>${combo.how}</p><div class="gh-line-up n${steps.length}">${rows.join('')}</div></div>`;
}

function playCard(cls: ClassDef, way: HeroWay): string {
  const note = classNote(cls);
  // (under the way's own attack: under the hero's one showpiece the card looked the same whatever way was chosen)
  const face = held(skillOf(cls, way.loadout.mouse0) ?? skillsOf(cls)[0], way);
  return banner(face, `How to play the ${cls.name}`, cls.hall?.role ?? '')
    + `<div class="gh-text"><p class="gh-line">${cls.tagline}</p><p>${note.overview}</p>${lines(note.tips, 'tips')}`
    + (way.more.length ? `<h4>${way.name}</h4>${lines(way.more, 'tips')}` : '') + '</div>';
}

/** The stats every item of `slot` has, whatever else it rolls, as the item's own card names them. */
const always = (cls: ClassDef, slot: Slot): string =>
  implicitsFor(slot, cls).map(([stat]) => STATS[stat].fmt.replace(/^[+-]?\{v\}%?\s*/, '')).join(', ');

/** the letters past which an item's name takes half the card's width, not a third */
const LONG_NAME = 12;
/** The gear for this way: what it's fought with, then what he wears, each slot with the stats it always gives. */
function gearCard(cls: ClassDef, way: HeroWay): string {
  const row = (label: string, slot: Slot, bases: string[]): string =>
    `<div class="gh-slot"><div class="gh-gives"><h4>${label}</h4><small>${always(cls, slot)}</small></div>`
    + `<div class="gh-wears${bases.some((base) => base.length > LONG_NAME) ? ' long' : ''}">${bases.map((base) => `<span class="gh-wear"><span class="gh-item">${
      itemIconSVG(sample(cls, slot, base))}</span><span class="gh-worn">${base}</span></span>`).join('')}</div></div>`;
  const shield = way.equipped.offhand?.slot === 'offhand';
  const both = way.equipped.offhand?.slot === 'weapon';
  // (a mage's off-hand is his whatever his staff is)
  const other = shield ? way.offhands : cls.schools ? basesFor('offhand', cls) : [];
  const hands = [way.weapons.length ? row(both ? 'In each hand' : 'Weapon', 'weapon', way.weapons) : '',
    other.length ? row('Off-hand', 'offhand', other) : ''].join('');
  const worn = SLOTS.filter((slot) => slot !== 'weapon' && slot !== 'offhand' && !cls.excludeSlots?.includes(slot))
    .map((slot) => row(SLOT_INFO[slot].label, slot, basesFor(slot, cls)));
  return `<div class="gh-text gh-gear"><p>${hands ? '' : 'Keep both hands empty: a weapon or a shield changes your skills. '}`
    + `Every piece gives the stats beside its name, and the rarer it is, the more it adds.</p>${hands}${worn.join('')}</div>`;
}

/** The card of his page that tells `pick`'s card. */
export function heroCard(cls: ClassDef, pick: HeroPick): string {
  const way = wayOf(cls, pick.way);
  const [kind, what] = pick.card.split(':');
  const known = combosOf(cls, way);
  const combo = kind === 'combo' ? known[Number(what)] : undefined;
  const tab = (id: string, label: string, on: boolean): string =>
    `<button class="gh-turn${on ? ' active' : ''}" data-gp="${id}" role="tab" aria-selected="${on}">${label}</button>`;
  const told = kind === 'play' ? playCard(cls, way) : kind === 'gear' ? gearCard(cls, way)
    : combo ? comboCard(cls, way, combo) : skillCard(cls, way, what);
  const skill = kind === 'skill' ? pick.card : `skill:${way.loadout.mouse0}`;
  return `<div class="gh-turns" role="tablist">${tab('play', 'How to play', kind === 'play')}`
    + `${tab(skill, 'Skill', kind === 'skill')}${known.length ? tab(combo ? pick.card : 'combo:0', 'Combo', !!combo) : ''}`
    + `${tab('gear', 'Gear', kind === 'gear')}</div><div class="gh-told">${told}</div><i class="gh-fade"></i>`;
}

/** A class's page of one way to fight, but for its card (`heroCard`), which stands in its `.gh-cards`. */
export function heroPage(cls: ClassDef, pick = pickOf(cls)): string {
  const way = wayOf(cls, pick.way);
  return `<div class="gh" data-c="${cls.id}" style="--c:${glowOf(cls, way)}"><div class="gh-scene">${scene(cls, way)}</div>`
    + `<div class="gh-main"><div class="gh-tabs" role="tablist">${wayTabs(cls, way)}</div><div class="gh-way">${wayWords(cls, way)}</div>`
    + `<div class="gh-floor"><div class="gh-left"><div class="gh-wall">${tiles(cls, way, pick.card)}</div>`
    + `<div class="gh-head"><i></i><b>Combos</b><i></i></div><div class="gh-combos">${combos(cls, way, pick.card)}</div></div>`
    + '<div class="gh-cards"></div></div></div></div>';
}

/** What a class's notes are missing (a skill with no advice, no notes at all), for the dev build's warning. */
export function missingNotes(cls: ClassDef): string[] {
  const note = CLASS_NOTES[cls.id];
  if (!note) return [`class ${cls.id}`];
  return skillsOf(cls).filter((skill) => !note.skills[skill.impl]).map((skill) => `${cls.id} skill ${skill.impl}`);
}
