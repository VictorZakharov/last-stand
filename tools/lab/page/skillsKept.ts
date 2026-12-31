// `lab skillskept`: a skill added never takes one away (from Kenneth, on Moonleap: "the ability that it replaces does
// not get removed from the game, should be able to still use it and replace with other thing"). Every skill each class
// had at another commit (main's, read by the Node side from its class files) must still be in the class's skills, have
// its behaviour, its guide entry, and stay each key's default as it was; the hero's own class's must each be in the
// loadout book, bound to its key, and still there once the saved loadout is loaded again. A skill main had that this
// tree retired on purpose, through the class's `replaced` to a successor it lists, is said and passes.
// `canary` takes the hero's class's key 3 default out of its skills and his book for the check: it must be caught.
import type { Report } from './lab';
import type { ClassDef, SkillKey } from '../../../src/types';
import type { KnownSkill } from '../../../src/entities/player';
import { G } from '../../../src/state';
import { CLASSES } from '../../../src/data/classes';
import { CLASS_NOTES } from '../../../src/data/guide';
import { SKILL_IMPLS } from '../../../src/combat/skills';
import { defaultLoadout, saveLoadout } from '../../../src/loot/loadout';

/** A skill as a class file lists it. */
export interface ListedSkill { key: string; impl: string }

/** What `lab skillskept` is handed: the commit it holds this tree to and each class's skills there. */
export interface SkillsKeptOptions {
  against: string;
  classes: Record<string, ListedSkill[]>;
  canary: boolean;
}

/** The key the canary takes the default of. */
const CANARY_KEY: SkillKey = '3';

/** Each key's default as a class's list gives it: the last skill listed for the key (`defaultLoadout`). */
function defaultsOf(skills: ListedSkill[]): Map<string, string> {
  return new Map(skills.map((skill) => [skill.key, skill.impl]));
}

/** The skill this tree has in its place: itself, or the successor its class's `replaced` names. */
function keptAs(cls: ClassDef, impl: string): { impl: string; retired: boolean } | null {
  if (cls.skills.some((def) => def.impl === impl)) return { impl, retired: false };
  const successor = cls.replaced?.[impl];
  if (successor && cls.skills.some((def) => def.impl === successor)) return { impl: successor, retired: true };
  return null;
}

/** A class's problems against its skills at the other commit, and what was said of retired ones. */
function classProblems(cls: ClassDef, before: ListedSkill[], said: string[]): string[] {
  const problems: string[] = [];
  const notes = CLASS_NOTES[cls.id]?.skills ?? {};
  for (const { impl } of before) {
    const kept = keptAs(cls, impl);
    if (!kept) {
      problems.push(`${cls.id}: ${impl} is gone from its skills`);
      continue;
    }
    if (kept.retired) said.push(`${cls.id}: ${impl} retired for ${kept.impl} (its replaced)`);
    if (!SKILL_IMPLS[kept.impl]) problems.push(`${cls.id}: ${kept.impl} has no behaviour`);
    if (!notes[kept.impl]) problems.push(`${cls.id}: ${kept.impl} has no guide entry`);
  }
  const now = defaultLoadout(cls);
  for (const [key, impl] of defaultsOf(before)) {
    const expected = keptAs(cls, impl)?.impl ?? impl;
    const found = now[key as SkillKey];
    if (found !== expected) problems.push(`${cls.id}: key ${key}'s default is ${found ?? 'nothing'}, was ${impl}`);
  }
  return problems;
}

/** The hero's own class's skills, each in his loadout book, bound to its key and kept through a reload of the save. */
function heroProblems(before: ListedSkill[]): string[] {
  const hero = G.player;
  const problems: string[] = [];
  const kept = { ...hero.loadout };
  try {
    for (const { key, impl } of before) {
      const own = keptAs(hero.cls, impl);
      if (!own) continue;
      if (!hero.known.has(own.impl)) {
        problems.push(`${hero.cls.id}: ${own.impl} is not in his loadout book`);
        continue;
      }
      if (!hero.usable(hero.known.get(own.impl)!.def)) continue;
      hero.bind(key as SkillKey, own.impl);
      reloadSaved();
      const loaded = hero.skillAt(key as SkillKey)?.def.impl;
      if (loaded !== own.impl)
        problems.push(`${hero.cls.id}: ${own.impl} bound to ${key} loaded ${loaded ?? 'nothing'}`);
    }
  } finally {
    hero.loadout = kept;
    saveLoadout(hero.cls, hero.gear, kept);
    reloadSaved();
  }
  return problems;
}

/** His loadout loaded again from what's saved, as the game loads it. */
function reloadSaved(): void {
  const hero = G.player as unknown as { loadout: unknown; fitToGear(): void };
  hero.loadout = null;
  hero.fitToGear();
}

/** The canary: the hero's class's key 3 default out of its skills and his book; put back by the function returned. */
function plantMissing(): { impl: string; putBack: () => void } {
  const hero = G.player;
  const cls = hero.cls;
  const impl = defaultLoadout(cls)[CANARY_KEY];
  const at = cls.skills.findIndex((def) => def.impl === impl);
  if (!impl || at < 0) throw new Error(`lab: skillskept: ${cls.id} has no key ${CANARY_KEY} default to take`);
  const [def] = cls.skills.splice(at, 1);
  const known = hero.known.get(impl) as KnownSkill;
  hero.known.delete(impl);
  const putBack = (): void => {
    cls.skills.splice(at, 0, def);
    hero.known.set(impl, known);
  };
  return { impl, putBack };
}

/** Every skill the other commit's classes had, held to this tree's. */
export function skillsKept(options: SkillsKeptOptions): Report {
  const said: string[] = [];
  const problems: string[] = [];
  const planted = options.canary ? plantMissing() : null;
  try {
    for (const [id, before] of Object.entries(options.classes)) {
      const cls = CLASSES[id];
      if (!cls) {
        problems.push(`${id}: the class is gone`);
        continue;
      }
      problems.push(...classProblems(cls, before, said));
    }
    const own = options.classes[G.player.cls.id] ?? [];
    problems.push(...heroProblems(own));
  } finally {
    planted?.putBack();
  }
  const counts = Object.entries(options.classes)
    .map(([id, skills]) => `${id} ${skills.length}`)
    .join(', ');
  const lines = [
    `skills at ${options.against}: ${counts}; ${G.player.cls.id}'s bound, saved and loaded again`,
    ...said,
  ];
  if (!planted) return { text: lines.join('\n'), problems };
  const caught = problems.some((problem) => problem.includes(`${planted.impl} is gone`));
  lines.push(`canary: ${planted.impl} taken out ${caught ? 'caught' : 'missed'}`);
  return { text: lines.join('\n'), problems: caught ? [] : [`canary missed: ${planted.impl} taken out went unseen`] };
}
