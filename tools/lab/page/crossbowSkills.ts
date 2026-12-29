// The crossbow's own skills (tools/lab `crossbow`; Victor's review of #1685: "we need to replace 5 arrow shot on
// crossbows, it doesn't make sense. Maybe other skills too"). Two things are read: the bar (a bow's saved keys become
// the crossbow's as he takes it up and come back with the bow, and no key holds a skill he can't cast), and what each
// new skill deals a second beside the bow's skill on the same key, at one foe and at a pack held still. Every other
// aimed shot is tapped: it must leave at full power. `film` sends a skill's cast frame by frame.
import { Vec3 } from './sceneApi.ts';
import type { Frame, Lab, Report } from './lab';
import type { ViewMode } from '../../../src/core/renderer';
import type { SkillKey } from '../../../src/types';
import type { EnemyId } from '../../../src/data/enemies';
import { G } from '../../../src/state';
import { readCookie, removeCookie, writeCookie } from '../../../src/core/cookies';
import { saveKey } from '../../../src/loot/saveSlots';
import { PIPELINES_ASKED } from '../../../src/engine/pipelinesAside';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import { clearFloaters } from '../../../src/ui/floaters';
import { WEAPON_WEIGHT } from '../../../src/data/classes/ranger';
import { damageScale } from '../../../src/combat/damage';
import { computeStats, makeItem } from '../../../src/loot/items';
import { laneClear } from './lanes';
import { bindKnown } from './cast';

/** Scenarios and capture settings for the crossbow checks. */
export interface CrossbowOptions {
  parts: ('bar' | 'damage' | 'tap' | 'weight')[];
  /** the crossbow's skill whose pair alone is weighed, by its `impl` (both by default) */
  skill?: string;
  /** the skills' casts filmed instead, by their `impl` */
  film?: string[];
  views: ViewMode[];
  /** what is filmed: a cast at a still pack in each view, its effect close up, a fight against foes that come */
  shots: ('cast' | 'close' | 'battle')[];
  /** the bow's skills left on the crossbow (their `holds` taken away): the bar must be caught, or one filmed with it */
  canary: boolean;
}

const SPOT: [number, number] = [-11, -12];
const FACING = Math.PI / 2;
const AHEAD = 12;
/** the pack: each foe's place from its middle (m) */
const PACK: [number, number][] = [[0, 0], [1.3, 0.4], [-1.2, 0.6], [0.3, 1.5], [-0.4, -1.4], [1.2, -1.2]];
const PLAYED = 12;
const AFTER = 2;
const LIVING = 1e6;
/** what a crossbow's skill may deal a second of the bow's on its key, at a pack */
const SHARE = { least: 0.6, most: 1.5 };
/** each pair at the range its bow's skill is used from (m): the fan spreads past a pack further off, and the rain
 *  falls no nearer than 9.5 */
const PAIRS: { key: SkillKey; bow: string; crossbow: string; off: number }[] = [
  { key: 'mouse2', bow: 'fanShot', crossbow: 'powderhead', off: 6 },
  { key: '2', bow: 'arrowRain', crossbow: 'rattlebox', off: AHEAD },
];
const TAPPED: [SkillKey, string][] = [
  ['mouse0', 'nockShot'], ['mouse2', 'powderhead'], ['1', 'piercingShot'], ['3', 'snarebloom']];

const frameTime = (): number => window.__labClock.frame / 1000;
const press = (key: SkillKey): Frame => (key === 'mouse0' ? { m0: true } : key === 'mouse2' ? { m2: true }
  : { keys: [key] });

async function stand(lab: Lab, weapon: string, view: ViewMode, at = SPOT): Promise<void> {
  await lab.setup({ at, facing: FACING * 180 / Math.PI, view, nocked: true, gear: 'twoHanded', weapon });
  // (put on as the player puts it on, a plain one: the set-up only shows it in hand, and its weight is in the stats
  // made from what is worn; without this both weapons walked and hit the same)
  const hero = G.player, plain = makeItem({ slot: 'weapon', base: weapon, rarity: 'common', ilvl: 1, cls: hero.cls });
  hero.recomputeStats({ ...hero.equipped, weapon: { ...plain, stats: {} } });
}

/** The foes held still round `middle`, every hit on them told. */
async function pack(lab: Lab, middle: Vec3, many: number, hit: (amount: number) => void): Promise<() => void> {
  const foes = PACK.slice(0, many).map(([x, z]) => {
    const spot = middle.clone().add(new Vec3(x, 0, z));
    const foe = lab.spawnFoe('husk', spot);
    Object.assign(foe, { def: { ...foe.def, ai: 'idle', evade: undefined } });
    const take = foe.takeDamage.bind(foe);
    foe.takeDamage = (amount, info) => {
      hit(amount);
      return take(amount, info);
    };
    return { foe, spot };
  });
  await lab.until(() => foes.every(({ foe }) => foe.spawning <= 0), 120, 'the pack never rose');
  return () => {
    for (const { foe, spot } of foes) {
      foe.pos.set(spot.x, foe.pos.y, spot.z);
      foe.life = LIVING;
      foe.cd = 99;
    }
    G.player.stats.crit = 0;
    G.player.energy = G.player.stats.maxEnergy;
  };
}

/** Low on the pack's middle foe, clear of the head (always a critical hit). */
const aimAt = (middle: Vec3): Vec3 => middle.clone().setY(1);
const ahead = (): Vec3 => new Vec3(Math.sin(FACING), 0, Math.cos(FACING));

/** The damage a second of `impl` played for `PLAYED` s: a drawn shot let go once full, a channel held. */
async function dealt(lab: Lab, weapon: string, key: SkillKey, impl: string, many: number,
  off: number): Promise<number> {
  await stand(lab, weapon, 'top');
  bindKnown(impl);
  const hero = G.player, held = hero.skillAt(key);
  if (held?.def.impl !== impl) throw new Error(`lab: ${key} casts ${held?.def.impl}, not ${impl}`);
  const middle = hero.pos.clone().setY(0).addScaledVector(ahead(), off);
  let sum = 0;
  const keep = await pack(lab, middle, many, (amount) => { sum += amount; });
  const aim = aimAt(middle);
  await lab.step(20, () => ({ aim }), keep);
  const channel = !!held.impl.channel;
  // (a crossbow's shot is tapped every other frame, a bow's let go for a frame each time it's full)
  let up = false;
  for (let f = 0; f < PLAYED / frameTime(); f++) {
    up = !channel && !up && (weapon === 'Crossbow' ? f % 2 === 1 : hero.drawnFull);
    const down = !up;
    await lab.step(1, () => (down ? { ...press(key), aim } : { aim }), keep);
  }
  await lab.step(Math.round(AFTER / frameTime()), () => ({ aim }), keep);
  return sum / PLAYED;
}

async function damagePart(lab: Lab, skill: string | undefined, lines: string[], problems: string[]): Promise<void> {
  for (const pair of PAIRS.filter((each) => !skill || each.crossbow === skill)) for (const many of [1, PACK.length]) {
    const bow = await dealt(lab, 'Hunting Bow', pair.key, pair.bow, many, pair.off);
    const cross = await dealt(lab, 'Crossbow', pair.key, pair.crossbow, many, pair.off);
    const share = cross / bow;
    lines.push(`${many === 1 ? 'one foe'
      : `a pack of ${many}`}: ${pair.bow} ${bow.toFixed(0)} a second, ${pair.crossbow} ${cross.toFixed(0)} (${
        share.toFixed(2)})`);
    if (!(bow > 0 && cross > 0)) problems.push(`${pair.crossbow} or ${pair.bow} struck nothing (measured nothing)`);
    else if (many > 1 && (share < SHARE.least
      || share > SHARE.most)) problems.push(`${pair.crossbow} deals ${share.toFixed(2)} of ${
        pair.bow} at a pack (${SHARE.least} to ${SHARE.most})`);
  }
}

/** Each shot tapped for a frame: when it leaves, and at what power. */
async function tapPart(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  for (const [key, impl] of TAPPED) {
    await stand(lab, 'Crossbow', 'third');
    bindKnown(impl);
    const hero = G.player, shots: { at: number; power: number }[] = [];
    let f = 0;
    const fire = hero.fire.bind(hero);
    hero.fire = (known, target, power = 1) => { shots.push({
      at: f, power });
      fire(known, target, power);
    };
    const aim = hero.pos.clone().addScaledVector(ahead(), AHEAD);
    await lab.step(20, () => ({ aim, sight: aim }));
    for (; f < 60; f++) await lab.step(1, () => ({ ...(f === 0 ? press(key) : {}), aim, sight: aim }));
    const shot = shots[0];
    lines.push(`${impl} tapped: ${shot ? `leaves after ${(shot.at
      * frameTime()).toFixed(2)} s at ${Math.round(shot.power * 100)}% power` : 'never left'}`);
    if (!shot || shot.power < 0.99 || shot.at
      * frameTime() > 0.32) problems.push(`${impl} tapped on a crossbow isn't a full-power shot at once`);
  }
}

/** The walk and the hits of each weapon, as shares of what the hero's items alone give him. */
async function weightPart(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  const read = async (weapon: string): Promise<{ pace: number; damage: number }> => {
    await stand(lab, weapon, 'top', openSpot());
    const hero = G.player, items = computeStats(hero.cls.base, hero.equipped);
    // (up to speed first, then a second's way)
    await lab.step(40, () => ({ keys: ['d'] }));
    const from = hero.pos.clone(), frames = Math.round(1 / frameTime());
    await lab.step(frames, () => ({ keys: ['d'] }));
    const speed = hero.pos.distanceTo(from) / (frames * frameTime());
    return { pace: speed / items.moveSpeed, damage: damageScale(hero.stats, ['physical']) / damageScale(items,
      ['physical']) };
  };
  const bow = await read('Hunting Bow'), cross = await read('Crossbow');
  const pace = cross.pace / bow.pace, damage = cross.damage / bow.damage, meant = WEAPON_WEIGHT.Crossbow!;
  lines.push(`weight: a crossbow's walk ${pace.toFixed(3)} of a bow's, its hits ${damage.toFixed(3)}`);
  if (!(bow.pace > 0.5)) problems.push('the hero never walked (measured nothing)');
  if (Math.abs(pace
    - meant.pace) > 0.01) problems.push(`a crossbow's walk is ${pace.toFixed(3)} of a bow's, not ${meant.pace}`);
  if (Math.abs(damage
    - meant.damage) > 0.001) problems.push(`a crossbow's hits are ${damage.toFixed(3)} of a bow's, not ${
      meant.damage}`);
}

/** A bow's bar with his own changes, saved: what the crossbow's bar holds the first time, and the bow's after it. */
async function barPart(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<void> {
  const names = ['', '-crossbow'].map((style) => saveKey(`last-stand-loadout-ranger${style}`));
  const kept = names.map((name) => readCookie(name));
  const defs = canary ? G.player.cls.skills.filter((s) => s.holds === 'bow') : [];
  const found: string[] = [];
  try {
    removeCookie(names[1]);
    writeCookie(names[0], JSON.stringify({ mouse2: 'arrowRain', '1': 'strawman', '2': 'fanShot',
      '4': 'piercingShot' }));
    const bar = (): Record<string, string | null> => Object.fromEntries(SKILL_KEYS.map((k) => [k,
      G.player.loadout[k]]));
    await stand(lab, 'Hunting Bow', 'top');
    const bow = bar();
    for (const def of defs) def.holds = undefined;
    await stand(lab, 'Crossbow', 'top');
    const cross = bar();
    for (const k of SKILL_KEYS) {
      const id = cross[k];
      if (id === 'fanShot' || id === 'arrowRain' || (id
        && !G.player.usable(G.player.known.get(id)!.def))) found.push(`key ${k} holds ${id} with a crossbow`);
      if (bow[k] && !id) found.push(`key ${k} is empty with a crossbow`);
    }
    if (cross.mouse2 !== 'rattlebox' || cross['2'] !== 'powderhead'
      || cross['1'] !== 'strawman') found.push('the crossbow\'s first bar isn\'t the bow\'s, key by key');
    for (const def of defs) def.holds = 'bow';
    await stand(lab, 'Hunting Bow', 'top');
    const back = bar();
    if (JSON.stringify(back) !== JSON.stringify(bow)) found.push('the bow\'s bar came back changed');
    const said = (l: Record<string, string | null>) => SKILL_KEYS.map((k) => `${k} ${l[k]}`).join(', ');
    lines.push(`bow: ${said(bow)}`, `crossbow: ${said(cross)}`, `bow again: ${said(back)}`);
  } finally {
    for (const def of defs) def.holds = 'bow';
    names.forEach((name, i) => (kept[i] === null ? removeCookie(name) : writeCookie(name, kept[i]!)));
  }
  if (!canary) problems.push(...found);
  else {
    lines.push(`canary: the bow's skills left on a crossbow ${found.length ? 'caught' : 'missed'}`);
    if (!found.length) problems.push('the canary\'s fan on a crossbow went unseen');
  }
}

const FILM = { seconds: 3.4, press: 0.3, held: 2.3, tap: 0.4 };

/** The nearest spot to `SPOT` with nothing before him, over his shoulder or round the pack. */
function openSpot(): [number, number] {
  const spots: [number, number][] = [];
  for (let x = -16; x <= 6; x++) for (let z = -16; z <= 16; z++) spots.push([x, z]);
  const off = ([x, z]: [number, number]): number => Math.hypot(x - SPOT[0], z - SPOT[1]);
  const found = spots.sort((a, b) => off(a) - off(b)).find(([x, z]) => laneClear([x - 3, z], FACING, { long: 15,
    wide: 2.4 }));
  if (!found) throw new Error('lab: crossbow: no open spot to film from');
  return found;
}

type Send = (name: string, index: number, jpeg: string) => Promise<void>;

/** (what a player's screen doesn't show: the dev tab, and the hint of a pointer the lab never locks) */
function clearScreen(): void {
  document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
  for (const id of ['look-hint', 'dev-tab']) document.getElementById(id)?.style.setProperty('display', 'none',
    'important');
}

/** Where each effect is watched from its side, 45 degrees up: the blast at the pack, the box on the crossbow. */
const CLOSE: Record<string, { ahead: number; high: number; distance: number }> = {
  powderhead: { ahead: 6, high: 0.8, distance: 6.5 },
  rattlebox: { ahead: 1.1, high: 1.3, distance: 2.6 },
};

/** `impl` cast at a still pack, its effect filmed close up from the side. */
async function filmClose(lab: Lab, send: Send, impl: string, lines: string[], problems: string[]): Promise<void> {
  const spot = CLOSE[impl], def = G.player.cls.skills.find((s) => s.impl === impl);
  if (!spot || !def) throw new Error(`lab: crossbow: no close-up of ${impl}`);
  await stand(lab, 'Crossbow', 'third', openSpot());
  bindKnown(impl);
  const hero = G.player, middle = hero.pos.clone().setY(0).addScaledVector(ahead(), 6);
  const hud = document.getElementById('hud');
  let hits = 0, index = 0;
  const keep = await pack(lab, middle, PACK.length, () => { hits++; });
  const aim = aimAt(middle), at = hero.pos.clone().addScaledVector(ahead(), spot.ahead);
  at.y += spot.high;
  const held = hero.skillAt(def.key)?.impl.channel ? FILM.held : FILM.tap;
  await lab.step(30, () => ({ aim, sight: aim }), keep);
  for (let f = 0; f * frameTime() < FILM.seconds; f++) {
    const t = f * frameTime();
    const down = t >= FILM.press && t < FILM.press + held;
    await lab.step(1, () => ({ ...(down ? press(def.key) : {}), aim, sight: aim }), keep);
    if (t + 1e-6 < index / 30) continue;
    clearScreen();
    // (its numbers and the bar are placed for the game's own camera, not this one)
    clearFloaters();
    hud?.style.setProperty('display', 'none', 'important');
    const [{ canvas }] = lab.drawn(['leftHigh'], { at, distance: spot.distance });
    await send(`${impl}-close`, index++, canvas.toDataURL('image/jpeg', 0.92).split(',')[1]);
  }
  hud?.style.removeProperty('display');
  lines.push(`${impl}, close: ${index} frames, ${hits} hits`);
  if (!hits) problems.push(`${impl}, close: struck nothing on film`);
}

/** The fight filmed: who comes, from how far ahead (m) and to which side. */
const COMING: [EnemyId, number, number][] = [
  // (husks and imps alone: a brute's lava lit the whole picture over the skill's own light)
  ['husk', 10, -0.8], ['husk', 10.4, 0.7], ['husk', 11.4, 0], ['husk', 11.8, -1.5], ['husk', 14, 1.4], ['husk',
    14.6, 0],
  ['husk', 15, -1.4], ['imp', 15.6, 2.6], ['husk', 17, 0.8], ['husk', 17.4, -0.7], ['husk', 18, 2], ['imp', 18, -2.6]];
const BATTLE = { seconds: 9, turn: 0.12 };

/** `impl` used in a fight: foes with their own minds and lives come at him, Nockshot between its casts. */
async function filmBattle(lab: Lab, send: Send, impl: string, lines: string[], problems: string[]): Promise<void> {
  const def = G.player.cls.skills.find((s) => s.impl === impl);
  if (!def) throw new Error(`lab: the ranger has no ${impl}`);
  await stand(lab, 'Crossbow', 'third', openSpot());
  bindKnown(impl);
  const hero = G.player, side = new Vec3(Math.cos(FACING), 0, -Math.sin(FACING));
  const channel = !!hero.skillAt(def.key)?.impl.channel;
  const foes = COMING.map(([type, off, across]) =>
    lab.spawnFoe(type, hero.pos.clone().setY(0).addScaledVector(ahead(), off).addScaledVector(side, across)));
  await lab.until(() => foes.every((foe) => foe.spawning <= 0), 120, 'the foes never rose');
  const aim = aimAt(foes[0].pos);
  let index = 0;
  for (let f = 0; f * frameTime() < BATTLE.seconds; f++) {
    const t = f * frameTime();
    const nearest = foes.filter((foe) => foe.alive).sort((a, b) => a.pos.distanceTo(hero.pos)
      - b.pos.distanceTo(hero.pos))[0];
    if (nearest) aim.lerp(aimAt(nearest.pos), BATTLE.turn);
    // (a tapped shot's key is let go every other frame; the channel is held while any foe stands)
    const ready = (hero.cooldowns.get(impl) ?? 0) <= 0;
    const key = channel || ready ? def.key : 'mouse0';
    const down = !!nearest && t >= FILM.press && (channel || f % 2 === 0);
    await lab.step(1, () => ({ ...(down ? press(key) : {}), aim, sight: aim }));
    if (t + 1e-6 < index / 30) continue;
    clearScreen();
    const [{ canvas }] = lab.drawn(['third'], { fullFrame: true });
    await send(`${impl}-battle`, index++, canvas.toDataURL('image/jpeg', 0.92).split(',')[1]);
  }
  const fell = foes.filter((foe) => !foe.alive).length;
  lines.push(`${impl}, battle: ${index} frames, ${fell} of ${foes.length} foes fell`);
  if (!fell) problems.push(`${impl}, battle: no foe fell on film`);
}

/** `impl` cast at a pack, each view's frames at 30 a second sent to `__labCrossbowFrame`. */
async function film(lab: Lab, send: Send, impl: string, views: ViewMode[], old: boolean, lines: string[],
  problems: string[]): Promise<void> {
  const cls = G.player.cls, def = cls.skills.find((s) => s.impl === impl);
  if (!def) throw new Error(`lab: the ranger has no ${impl}`);
  const at = openSpot(), holds = def.holds;
  if (old) def.holds = undefined;
  for (const view of views) {
    await stand(lab, holds === 'bow' && !old ? 'Hunting Bow' : 'Crossbow', view, at);
    clearScreen();
    bindKnown(impl);
    const hero = G.player, middle = hero.pos.clone().setY(0).addScaledVector(ahead(), 9);
    let hits = 0;
    const keep = await pack(lab, middle, PACK.length, () => { hits++; });
    const side = new Vec3(Math.cos(FACING), 0, -Math.sin(FACING));
    const channel = !!hero.skillAt(def.key)?.impl.channel;
    let index = 0;
    const asked = PIPELINES_ASKED.length;
    await lab.step(30, () => ({ aim: aimAt(middle), sight: aimAt(middle) }), keep);
    for (let f = 0; f * frameTime() < FILM.seconds; f++) {
      const t = f * frameTime();
      const sweep = channel ? 1.6 * Math.sin((t - FILM.press) * 2.4) : 0;
      const aim = aimAt(middle).addScaledVector(side, sweep);
      const drawn = channel ? FILM.held : holds === 'crossbow' ? FILM.tap : 1.5;
      const down = t >= FILM.press && t < FILM.press + drawn;
      await lab.step(1, () => ({ ...(down ? press(def.key) : {}), aim, sight: aim }), keep);
      if (t + 1e-6 < index / 30) continue;
      const [{ canvas }] = lab.drawn([view === 'first' ? 'eyes' : view], { fullFrame: true });
      await send(`${impl}-${view}`, index++, canvas.toDataURL('image/jpeg', 0.92).split(',')[1]);
    }
    lines.push(`${impl}, ${view}: ${index} frames, ${hits} hits, ${PIPELINES_ASKED.length
      - asked} pipelines first asked for`);
    if (PIPELINES_ASKED.length > asked) problems.push(`${impl}, ${view}: a pipeline wasn't ready before the cast`);
    if (!hits) problems.push(`${impl}, ${view}: struck nothing on film`);
  }
  def.holds = holds;
}

/** Check the Ranger's crossbow skills in the selected scenarios. */
export async function crossbowSkills(lab: Lab, options: CrossbowOptions): Promise<Report> {
  if (G.player.cls.id !== 'ranger') throw new Error('lab: crossbow needs --class ranger');
  const lines: string[] = [], problems: string[] = [];
  if (options.film) {
    const send = (window as Window & { __labCrossbowFrame?: Send }).__labCrossbowFrame;
    if (!send) throw new Error('lab: no film writer');
    for (const impl of options.film) {
      if (options.shots.includes('cast')) await film(lab, send, impl, options.views, options.canary, lines, problems);
      if (options.shots.includes('close')) await filmClose(lab, send, impl, lines, problems);
      if (options.shots.includes('battle')) await filmBattle(lab, send, impl, lines, problems);
    }
  }
  else {
    if (options.parts.includes('bar')) await barPart(lab, options.canary, lines, problems);
    if (options.parts.includes('tap')) await tapPart(lab, lines, problems);
    if (options.parts.includes('weight')) await weightPart(lab, lines, problems);
    if (options.parts.includes('damage')) await damagePart(lab, options.skill, lines, problems);
  }
  return { text: lines.join('\n'), problems };
}
