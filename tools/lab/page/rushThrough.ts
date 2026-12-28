// Bloodrush through what stands in his way (tools/lab `rush --scenarios through`; from the owner: "skill 2 should go
// through enemies, thats its point for berserker"). A line of common foes, a boss and a training dummy each stand on
// his line and he dashes at them bare-handed: he must go his whole way, come out behind every one of them, strike each,
// push none on ahead of him, and no body may be flung out of another in a frame as he stops. The canary dashes with his
// passing through them taken away, as it was: a boss and a dummy must then stop him (common foes gave way to him
// before).
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import type { EnemyId } from '../../../src/data/enemies';
import { G } from '../../../src/state';
import { BIOMES } from '../../../src/data/biomes';
import { bindKnown, pressing, skillNamed } from './cast';
import { foeKind } from './death';
import { fixtureOf, waysOf, type RushOptions } from './rush';

interface Row {
  name: string;
  /** m ahead, and m to his left */
  foes: { ahead: number; across: number }[];
  kind: () => EnemyId;
}

const ROWS: Row[] = [
  {
    name: 'a line of foes',
    foes: [{ ahead: 2.2, across: 0 }, { ahead: 3.2, across: 0.15 }, { ahead: 4.2, across: -0.15 }],
    kind: foeKind,
  },
  { name: 'a foe where he stops', foes: [{ ahead: 7, across: 0.1 }], kind: foeKind },
  { name: 'a boss', foes: [{ ahead: 5, across: 0 }], kind: () => BIOMES[G.arena.biome].bosses[0].id },
  { name: 'a training dummy', foes: [{ ahead: 4, across: 0 }], kind: () => 'dummy' },
];

const RISE_FRAMES = 300;
/** frames followed from the press: the dash, its hold and the bodies eased apart after it */
const FRAMES = 75;
const LIVING = 1e6;
/** he may go this much short of his range (m) */
const SHORT_BY = 0.4;
/** a foe pushed further than this on along his way was shoved before him (m) */
const SHOVED = 1.2;
/** the most a body moves in a frame once he has stopped (m) */
const FLUNG = 0.2;

interface Dashed {
  went: number;
  /** each foe: whether it was struck, how far ahead of him it ended and how far on it was pushed (m) */
  foes: { struck: boolean; ahead: number; pushed: number }[];
  /** the most he or a foe moved in one frame after the stop (m) */
  flung: number;
}

const metres = (value: number): string => `${value.toFixed(2)} m`;
const flat = (from: Vec3, to: Vec3): number => Math.hypot(to.x - from.x, to.z - from.z);

/** His passing through bodies taken away: what the canary plants. */
function stopped(hero: Player): () => void {
  const own = hero.pushOff;
  hero.pushOff = () => Infinity;
  return () => {
    hero.pushOff = own;
  };
}

async function dashThrough(lab: Lab, options: RushOptions, row: Row): Promise<Dashed> {
  G.arena.restoreProps();
  const fixture = { ...fixtureOf(options), gear: 'bare' as const };
  await lab.setup(fixture);
  const hero = G.player;
  bindKnown('bloodrush');
  const { key, def } = skillNamed('bloodrush');
  hero.cooldowns.clear();
  hero.energy = hero.stats.maxEnergy;
  const { forward, left } = waysOf(fixture.facing ?? hero.facing);
  const start = hero.pos.clone();
  const foes: Enemy[] = row.foes.map(({ ahead, across }) => {
    const spot = start.clone().addScaledVector(forward, ahead).addScaledVector(left, across);
    return lab.spawnFoe(row.kind(), spot);
  });
  await lab.until(() => foes.every((foe) => foe.spawning <= 0), RISE_FRAMES, 'the foes never rose');
  const struck = new Set<Enemy>();
  for (const foe of foes) {
    foe.dazed = 999;
    foe.life = LIVING;
    const takeDamage = foe.takeDamage.bind(foe);
    foe.takeDamage = (amount, info) => {
      struck.add(foe);
      return takeDamage(amount, info);
    };
  }
  const aim = start.clone().addScaledVector(forward, def.range ?? 0);
  const began = foes.map((foe) => foe.pos.clone());
  const mend = options.canary ? stopped(hero) : null;
  await lab.step(10, () => ({ aim, sight: aim }));
  let flung = 0;
  // (aimed while its key is held, and cast as it's let go: the first frame followed)
  await lab.step(1, () => ({ ...pressing(key, aim, true), sight: aim }));
  for (let index = 0; index < FRAMES; index++) {
    const before = [hero.pos.clone(), ...foes.map((foe) => foe.pos.clone())];
    const running = hero.dash !== null && hero.dash.t < hero.dash.dur;
    await lab.step(1, () => (index === 0 ? { aim, sight: aim } : { aim }));
    if (running || index < 2) continue;
    for (const [i, body] of [hero, ...foes].entries()) flung = Math.max(flung, flat(before[i], body.pos));
  }
  mend?.();
  const along = (from: Vec3, to: Vec3): number => (to.x - from.x) * forward.x + (to.z - from.z) * forward.z;
  return {
    went: along(start, hero.pos),
    foes: foes.map((foe, i) => ({
      struck: struck.has(foe),
      ahead: along(hero.pos, foe.pos),
      pushed: along(began[i], foe.pos),
    })),
    flung,
  };
}

function problemsOf({ name }: Row, { went, foes, flung }: Dashed, range: number): string[] {
  const problems: string[] = [];
  if (went < range - SHORT_BY) problems.push(`${name}: he was stopped at ${metres(went)} of ${metres(range)}`);
  if (foes.some(({ struck }) => !struck)) problems.push(`${name}: one he went through was never struck`);
  // (one he stops in may be eased out to either side of him)
  const passes = name !== 'a foe where he stops';
  if (passes && foes.some(({ ahead }) => ahead > 0)) problems.push(`${name}: one was still ahead of him at his stop`);
  const pushed = Math.max(...foes.map((foe) => foe.pushed));
  if (pushed > SHOVED) problems.push(`${name}: one was pushed ${metres(pushed)} on before him`);
  if (flung > FLUNG) problems.push(`${name}: a body was flung ${metres(flung)} in a frame after his stop`);
  return problems;
}

/** `lab rush`'s Bloodrush: each row dashed through; with the canary, whether his being stopped was caught. */
export async function throughOf(lab: Lab, options: RushOptions): Promise<{
  lines: string[]; problems: string[]; canary: string[];
}> {
  const lines = ['Bloodrush, through them:'];
  const problems: string[] = [];
  for (const row of ROWS) {
    const dashed = await dashThrough(lab, options, row);
    const range = skillNamed('bloodrush').def.range ?? 0;
    const said = dashed.foes.map(({ struck, ahead, pushed }) =>
      `${struck ? 'struck' : 'missed'}, ${metres(-ahead)} behind him, pushed ${metres(pushed)}`);
    lines.push(`  ${row.name}: went ${metres(dashed.went)}; ${said.join('; ')}; at most ${metres(dashed.flung)} a `
      + `frame after`);
    const found = problemsOf(row, dashed, range);
    problems.push(...found);
    for (const problem of found) lines.push(`    ! ${problem}`);
  }
  const unseen = ['a boss', 'a training dummy'].filter((name) =>
    !problems.some((problem) => problem.startsWith(name)));
  if (options.canary) lines.push(`canary: ${unseen.length ? 'missed' : 'caught'}`);
  return { lines, problems, canary: unseen.map((name) => `the canary's stop went unseen: ${name}`) };
}
