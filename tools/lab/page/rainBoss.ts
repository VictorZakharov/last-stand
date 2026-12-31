// Hailfletch on a boss (tools/lab `rainboss`, #1520): each boss stood alone where the rain is aimed, held to its spot
// and kept from striking, the rain held over it as the player holds it, then what's in the air followed down. Every
// arrow that strikes it is counted, and each volley's shower (the channel's `showers`). A shower's arrows come down on
// spots anywhere in the area, so a foe standing in its middle should take the share of them its own ground covers: its
// radius and an arrow's strike over the area's radius, squared. The arrows leave the split together, though, and struck
// wherever a point met a body a tall boss under the split caught a whole shower before it spread (the Deepstone
// Guardian took 24 of 24, and the ranger killed bosses in a few volleys). More than its share a volley (with slack for
// the dice) is a problem, and so is no arrow at all: the rain never fell.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Frame, Lab, Report } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import type { SkillDef } from '../../../src/types';
import { G } from '../../../src/state';
import { ENEMIES } from '../../../src/data/enemies';
import * as rain from '../../../src/combat/skills/arrowRain';
import { bindKnown, pressing, skillNamed, type BoundSkill } from './cast';

/** Boss placement for measuring Hailfletch. */
export interface RainBossOptions {
  /** the bosses, by id (every boss when empty) */
  foes: string[];
  /** arrows strike wherever their point meets a body, as they did: a boss over its share must be caught */
  canary: boolean;
}

/** a falling arrow strikes a foe within its radius and this (m: arrowRain's `STRIKE`) */
const STRIKE = 0.3;
/** where he stands (x, z) and the way he faces (rad): rainreach's spot, clear of props */
const SPOT: [number, number] = [-11, -12];
const FACING = Math.PI / 2;
/** how far ahead the boss stands, the rain aimed on it (m: past the skill's least, 9.5) */
const AHEAD = 13;
/** how long the key is held, and how long what's in the air is followed after (s) */
const HOLD = 8;
const AFTER = 2;
/** a volley may take this many times its share, and this many arrows more, before it's a problem (the dice) */
const SLACK = 1.6;
const SLACK_ARROWS = 2;
/** frames a boss has to rise */
const RISE_FRAMES = 240;
/** a boss's life: past every arrow */
const LIVING = 1e6;

const frameTime = (): number => window.__labClock.frame / 1000;

/** The bosses asked for, or every one. */
function bossesOf(named: string[]): EnemyId[] {
  const bosses = (Object.keys(ENEMIES) as EnemyId[]).filter((id) => ENEMIES[id].boss);
  return named.length ? bosses.filter((id) => named.includes(id)) : bosses;
}

/** The point `ahead` m before him as he faces. */
function before(ahead: number): Vec3 {
  const way = new Vec3(Math.sin(FACING), 0, Math.cos(FACING));
  return G.player.pos.clone().setY(0).addScaledVector(way, ahead);
}

/** A boss held for the rain: its spot, the arrows that struck it and the showers seen while it stood. */
interface Held {
  foe: Enemy;
  spot: Vec3;
  struck: number;
  showers: Set<object>;
}

/** The boss of `kind` risen at `spot`, standing as the training dummy does, the arrows that strike it counted. */
async function standBoss(lab: Lab, kind: EnemyId, spot: Vec3): Promise<Held> {
  const foe = lab.spawnFoe(kind, spot);
  Object.assign(foe, { def: { ...foe.def, ai: 'idle', evade: undefined } });
  const held: Held = { foe, spot: spot.clone(), struck: 0, showers: new Set() };
  const takeDamage = foe.takeDamage.bind(foe);
  foe.takeDamage = (amount, info) => {
    held.struck++;
    return takeDamage(amount, info);
  };
  await lab.until(() => foe.spawning <= 0, RISE_FRAMES, `the ${kind} never rose`);
  return held;
}

/** The boss back on its spot, kept from striking and dying, the hero's energy full, the showers in the air noted. */
function keep(held: Held): void {
  const foe = held.foe;
  foe.pos.set(held.spot.x, foe.pos.y, held.spot.z);
  foe.cd = 99;
  foe.life = LIVING;
  G.player.energy = G.player.stats.maxEnergy;
  const state = G.player.channel?.state as { showers?: object[] } | undefined;
  for (const shower of state?.showers ?? []) held.showers.add(shower);
}

/** The rain held on the boss, then what's in the air followed down. */
async function rainOn(lab: Lab, skill: BoundSkill, held: Held): Promise<void> {
  const holdFrames = Math.round(HOLD / frameTime());
  const afterFrames = Math.round(AFTER / frameTime());
  const at = held.spot.clone();
  const input = (): Frame => ({ ...pressing(skill.key, at, true), aim: at });
  await lab.step(holdFrames, input, () => keep(held));
  await lab.step(afterFrames, (): Frame => ({ aim: at }), () => keep(held));
}

/** A boss's share of a shower: its ground (its radius and an arrow's strike) over the area's. */
function shareOf(foe: Enemy, def: SkillDef): number {
  const area = def.radius ?? 1;
  return Math.min(1, ((foe.radius + STRIKE) / area) ** 2);
}

/** One boss under the rain: its line and its problems. */
async function measureBoss(lab: Lab, kind: EnemyId, def: SkillDef): Promise<Report> {
  const fixture: Fixture = { at: SPOT, facing: FACING, view: 'top' };
  await lab.setup(fixture);
  bindKnown('arrowRain');
  const skill = skillNamed('arrowRain');
  const held = await standBoss(lab, kind, before(AHEAD));
  await rainOn(lab, skill, held);
  const volleys = held.showers.size;
  const missiles = def.missiles ?? 0;
  const share = shareOf(held.foe, def);
  const most = missiles * share * SLACK + SLACK_ARROWS;
  const each = volleys ? held.struck / volleys : 0;
  const line = `${kind}: radius ${held.foe.radius.toFixed(2)} m, height ${held.foe.height.toFixed(2)} m, `
    + `${held.struck} arrows in ${volleys} volleys, ${each.toFixed(1)} a volley `
    + `(its share ${(missiles * share).toFixed(1)}, ${most.toFixed(1)} at most)`;
  const problems: string[] = [];
  if (!volleys) problems.push(`${kind}: no volley was loosed`);
  else if (!held.struck) problems.push(`${kind}: no arrow struck it (no rain fell)`);
  else if (each > most) problems.push(`${kind}: took ${each.toFixed(1)} arrows a volley, over ${most.toFixed(1)}`);
  return { text: line, problems };
}

/** The hero's Hailfletch, as he knows it. */
function rainDef(): SkillDef | undefined {
  return [...G.player.known.values()].map((known) => known.def).find((def) => def.impl === 'arrowRain');
}

/** The rain's strike rule where this commit has it (`RAIN_STRIKE`; an A/B's main side hasn't). */
function strikeRule(): { underSpot: number } | undefined {
  return (rain as { RAIN_STRIKE?: { underSpot: number } }).RAIN_STRIKE;
}

/** `lab rainboss`: Hailfletch held over each boss, its arrows a volley against its ground's share of the shower. */
export async function rainBoss(lab: Lab, options: RainBossOptions): Promise<Report> {
  if (G.player.cls.id !== 'ranger') throw new Error('lab: rainboss needs --class ranger');
  const def = rainDef();
  if (!def) throw new Error('lab: rainboss: the ranger has no Hailfletch');
  const rule = strikeRule();
  const kept = rule?.underSpot;
  if (options.canary && rule) rule.underSpot = 0;
  const lines = [`Hailfletch: ${def.missiles} arrows a volley over ${def.radius} m`];
  const problems: string[] = [];
  try {
    for (const kind of bossesOf(options.foes)) {
      const measured = await measureBoss(lab, kind, def);
      lines.push(measured.text, ...measured.problems.map((problem) => `  ! ${problem}`));
      problems.push(...measured.problems);
    }
  } finally {
    if (rule && kept !== undefined) rule.underSpot = kept;
  }
  if (!options.canary) return { text: lines.join('\n'), problems };
  const caught = problems.some((problem) => problem.includes('arrows a volley, over'));
  lines.push(`canary: a boss over its share ${caught ? 'caught' : 'missed'}`);
  return { text: lines.join('\n'), problems: caught ? [] : ['the canary\'s whole showers on a boss went unseen'] };
}
