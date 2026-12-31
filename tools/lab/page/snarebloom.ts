// The ranger's Snarebloom Arrow (tools/lab `snarebloom`; src/combat/skills/snarebloom.ts, #1056): the arrow drawn and
// loosed at a pack as the player looses it, and what its vines hold. The pack is six husks round where it's aimed, an
// elite husk, a Cinder Brute (a big foe) and the biome's first boss, held on their spots until the arrow is loosed and
// then let walk at the hero. Every foe the bloom caught must stand where it was caught (5 cm at most) for as long as
// its kind is held: a small foe the full draw's time, an elite and a big foe `heavy` of it, a boss `boss` s; a short
// draw holds the small foes `least` s. A rooted foe must take `ROOTED.taken` more from a hit, and a husk rooted at the
// hero's side must still strike him. `--canary` walks every rooted husk on at its pace, as a root that let it walk
// would: its stand must be caught.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Report } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { Projectile } from '../../../src/combat/projectiles';
import type { EnemyId } from '../../../src/data/enemies';
import type { SkillDef, SnareDef } from '../../../src/types';
import { G } from '../../../src/state';
import { BIOMES } from '../../../src/data/biomes';
import { ROOTED } from '../../../src/data/balance';
import { hitEnemy } from '../../../src/combat/damage';
import { bindKnown, pressing, skillNamed, type BoundSkill } from './cast';
import { savedHedgeward } from './snarebloomLoadout';

/** Targets and shot setup for Snarebloom Arrow. */
export interface SnarebloomOptions {
  /** plant the fault the checks must catch: every rooted husk walked on at its pace */
  canary: boolean;
}

/** where he stands (x, z) and the way he faces (rad): off the dais, clear of props (as `rainreach`'s) */
const SPOT: [number, number] = [-11, -12];
const FACING = Math.PI / 2;
/** how far ahead the pack stands (m), the ring its husks stand on round its middle (m), and where the big foe and
 *  the boss stand to its sides (m across) */
const PACK_AHEAD = 9;
const RING = 1.3;
const BIG_ACROSS = 2.4;
const BOSS_ACROSS = -2.6;
const SMALL: EnemyId = 'husk';
const BIG: EnemyId = 'brute';
/** how long the key is held for a full draw and for a tap (s) */
const FULL_HOLD = 2;
const TAP_HOLD = 0.05;
/** frames a foe has to rise, the arrow to land, and how long a bloom is followed after it lands (s) */
const RISE_FRAMES = 180;
const FLIGHT_FRAMES = 120;
const FOLLOW = 3.5;
/** a foe's life: past every arrow */
const LIVING = 1e6;
/** how far a rooted foe may move while held (m), and how far off its time a hold may come (s, past a frame) */
const STILL = 0.05;
const TIME_SLACK = 0.02;
/** the husk at his side: how far off his middle (m), past both bodies */
const BESIDE = 0.9;

const frameTime = (): number => window.__labClock.frame / 1000;

/** Where the last arrow loosed ended: where it bloomed. */
let bloomAt = new Vec3();

/** The hero's arrow in flight, if one is. */
const arrowInFlight = (): Projectile | undefined => G.projectiles.find((shot) => shot.alive && shot.by === G.player);

/** A foe of the pack: its kind's part in the measure, and what its hold came to. */
interface Followed {
  foe: Enemy;
  part: 'small' | 'elite' | 'big' | 'boss';
  spot: Vec3;
  /** seconds it was rooted, from the first frame it was (0: never) */
  held: number;
  /** how far its body stood from where the arrow bloomed as it bloomed (m: within the skill's radius, it's caught) */
  offBloom: number;
  /** where it was as it was first rooted, and the furthest it went from there while rooted (m) */
  caughtAt: Vec3 | null;
  moved: number;
}

/** The skill's def as the hero knows it (its snare and draw). */
function snareDef(): SkillDef & { snare: SnareDef } {
  const def = [...G.player.known.values()].map((known) => known.def).find((each) => each.impl === 'snarebloom');
  if (!def?.snare) throw new Error('lab: snarebloom: the ranger has no Snarebloom Arrow');
  return def as SkillDef & { snare: SnareDef };
}

/** The point `ahead` m before him and `across` m to his left. */
function before(ahead: number, across = 0): Vec3 {
  const way = new Vec3(Math.sin(FACING), 0, Math.cos(FACING));
  const left = new Vec3(way.z, 0, -way.x);
  return G.player.pos.clone().setY(0).addScaledVector(way, ahead).addScaledVector(left, across);
}

/** The hero set up at his spot with the skill bound on its key. */
async function setUp(lab: Lab): Promise<BoundSkill> {
  G.arena.restoreProps();
  const fixture: Fixture = { at: SPOT, facing: FACING, nocked: true };
  await lab.setup(fixture);
  bindKnown('snarebloom');
  return skillNamed('snarebloom');
}

/** A foe risen at `spot`, kept from dying. */
function spawn(lab: Lab, kind: EnemyId, spot: Vec3, part: Followed['part']): Followed {
  const foe = lab.spawnFoe(kind, spot, part === 'elite' ? { hero: true } : {});
  return { foe, part, spot: spot.clone(), offBloom: Infinity, held: 0, caughtAt: null, moved: 0 };
}

/** The pack round where the arrow is aimed: six husks, an elite husk, a big foe and the boss. */
async function standPack(lab: Lab): Promise<Followed[]> {
  const middle = before(PACK_AHEAD);
  const pack: Followed[] = [];
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * Math.PI * 2;
    const spot = middle.clone().add(new Vec3(Math.sin(turn) * RING, 0, Math.cos(turn) * RING));
    pack.push(spawn(lab, SMALL, spot, 'small'));
  }
  pack.push(spawn(lab, SMALL, middle.clone().addScaledVector(before(0, 1).sub(before(0)), 0.4), 'elite'));
  pack.push(spawn(lab, BIG, before(PACK_AHEAD, BIG_ACROSS), 'big'));
  pack.push(spawn(lab, BIOMES[G.arena.biome].bosses[0].id, before(PACK_AHEAD, BOSS_ACROSS), 'boss'));
  await lab.until(() => pack.every((one) => one.foe.spawning <= 0), RISE_FRAMES, 'the pack never rose');
  return pack;
}

/** The pack on its spots, kept from striking and dying, until the arrow is loosed. */
function holdPack(pack: Followed[]): void {
  for (const one of pack) {
    one.foe.pos.set(one.spot.x, one.foe.pos.y, one.spot.z);
    one.foe.cd = 99;
    one.foe.life = LIVING;
  }
  G.player.energy = G.player.stats.maxEnergy;
}

/** One frame of the followed foes' holds: how long each has been rooted and how far it went meanwhile (with the
 *  canary, a rooted husk walked on towards him at its pace). */
function follow(pack: Followed[], canary: boolean): void {
  const dt = frameTime();
  for (const one of pack) {
    const foe = one.foe;
    foe.life = LIVING;
    if (foe.rooted <= 0) continue;
    if (canary && one.part === 'small') {
      const toHero = G.player.pos.clone().sub(foe.pos).setY(0).normalize();
      foe.pos.addScaledVector(toHero, foe.speed * dt);
    }
    one.caughtAt ??= foe.pos.clone();
    one.held += dt;
    one.moved = Math.max(one.moved, Math.hypot(foe.pos.x - one.caughtAt.x, foe.pos.z - one.caughtAt.z));
  }
}

/** The arrow drawn for `hold` s at `aim` and let go, the pack held on its spots until it blooms. */
async function loose(lab: Lab, skill: BoundSkill, aim: Vec3, hold: number, pack: Followed[]): Promise<void> {
  const frames = Math.max(1, Math.round(hold / frameTime()));
  await lab.step(frames, () => pressing(skill.key, aim, true), () => holdPack(pack));
  if (pack.some((one) => one.foe.rooted > 0)) throw new Error('lab: snarebloom: it bloomed while the key was held');
  const bloomed = (): boolean => pack.some((one) => one.foe.rooted > 0);
  // (where it ends: the arrow as last seen in flight; one loosed point-blank ends in the frame it's loosed, at the aim)
  let arrow: Projectile | undefined;
  await lab.until(() => {
    arrow ??= arrowInFlight();
    if (!bloomed()) holdPack(pack);
    return bloomed();
  }, FLIGHT_FRAMES, 'the arrow never bloomed', () => ({ aim }));
  bloomAt = arrow ? arrow.pos.clone() : aim.clone();
  for (const one of pack) one.offBloom = offBloom(one.foe);
}

/** What a part is held for at a draw that holds small foes `drawn` s (s). */
function heldFor(part: Followed['part'], drawn: number, snare: SnareDef): number {
  if (part === 'boss') return snare.boss;
  return part === 'small' ? drawn : drawn * snare.heavy;
}

/** How far a foe's body stands from where the arrow bloomed (m). */
const offBloom = (foe: Enemy): number => Math.hypot(foe.pos.x - bloomAt.x, foe.pos.z - bloomAt.z) - foe.radius;

/** The pack's holds judged against what each part is held for: a line a part, its problems. */
function judgeHolds(
  label: string, pack: Followed[], drawn: number, snare: SnareDef, parts: Followed['part'][],
): Report {
  const lines: string[] = [];
  const problems: string[] = [];
  const slack = frameTime() + TIME_SLACK;
  for (const part of parts) {
    const ones = pack.filter((one) => one.part === part);
    const want = heldFor(part, drawn, snare);
    const held = ones.map((one) => one.held);
    const moves = ones.map((one) => one.moved);
    const moved = Math.max(...moves);
    const cm = moves.map((each) => (each * 100).toFixed(1)).join(', ');
    lines.push(`${label}, ${part}: held ${held.map((each) => each.toFixed(2)).join(', ')} s (wants ${want.toFixed(2)}),`
      + ` moved ${cm} cm while held`);
    for (const [i, each] of held.entries()) {
      const off = `${ones[i].offBloom.toFixed(2)} m from the bloom`;
      if (each <= 0) problems.push(`${label}: ${part} ${i + 1} was never rooted (${off})`);
      else if (Math.abs(each - want) > slack) {
        problems.push(`${label}: ${part} ${i + 1} held ${each.toFixed(2)} s, wants ${want.toFixed(2)}`);
      }
    }
    if (part !== 'boss' && moved > STILL) {
      problems.push(`${label}: a rooted ${part} moved ${(moved * 100).toFixed(1)} cm (at most ${STILL * 100})`);
    }
  }
  return { text: lines.join('\n'), problems };
}

/** The share more a rooted foe takes from one hit than the same foe unrooted, the roll held still. */
function takenShare(foe: Enemy, def: SkillDef): number {
  const random = Math.random;
  Math.random = () => 0.5;
  const crit = G.player.stats.crit;
  G.player.stats.crit = 0;
  try {
    const rooted = hitEnemy(foe, 100, { by: G.player, skill: def, unnumbered: true });
    const was = foe.rooted;
    foe.rooted = 0;
    const free = hitEnemy(foe, 100, { by: G.player, skill: def, unnumbered: true });
    foe.rooted = was;
    return rooted / free - 1;
  } finally {
    Math.random = random;
    G.player.stats.crit = crit;
  }
}

/** The arrow at the pack drawn for `hold` s: each part's hold, and at full draw the extra share a rooted foe takes. */
async function packCase(lab: Lab, label: string, hold: number, drawn: number, canary: boolean): Promise<Report> {
  const def = snareDef();
  const skill = await setUp(lab);
  const pack = await standPack(lab);
  await loose(lab, skill, before(PACK_AHEAD), hold, pack);
  await lab.step(Math.round(FOLLOW / frameTime()), () => ({ aim: before(PACK_AHEAD) }), () => follow(pack, canary));
  const parts: Followed['part'][] = hold === FULL_HOLD ? ['small', 'elite', 'big', 'boss'] : ['small'];
  const judged = judgeHolds(label, pack, drawn, def.snare, parts);
  if (hold !== FULL_HOLD) return judged;
  // (the root put back on a husk for the hit: its own has run out by now)
  const husk = pack[0].foe;
  husk.rooted = 1;
  const taken = takenShare(husk, def);
  husk.rooted = 0;
  const line = `${label}: a rooted husk takes ${(taken * 100).toFixed(1)}% more (wants ${ROOTED.taken * 100}%)`;
  const problems = Math.abs(taken - ROOTED.taken) > 1e-3 ? [`${line.split(': ')[1]}`] : [];
  return { text: `${judged.text}\n${line}`, problems: [...judged.problems, ...problems] };
}

/** A husk rooted at his side: it must still strike him while it's held. */
async function besideCase(lab: Lab): Promise<Report> {
  const skill = await setUp(lab);
  const spot = before(BESIDE + 0.6);
  const one = spawn(lab, SMALL, spot, 'small');
  await lab.until(() => one.foe.spawning <= 0, RISE_FRAMES, 'the husk never rose');
  await loose(lab, skill, spot, FULL_HOLD, [one]);
  one.foe.cd = 0;
  let strikes = 0;
  let acting = Boolean(one.foe.action);
  await lab.step(Math.round(FOLLOW / frameTime()), () => ({ aim: spot }), () => {
    one.foe.life = LIVING;
    const now = Boolean(one.foe.action);
    if (now && !acting && one.foe.rooted > 0) strikes++;
    acting = now;
  });
  const line = `beside him: the rooted husk began ${strikes} attacks while held`;
  return { text: line, problems: strikes ? [] : ['a husk rooted at his side never struck while held'] };
}

/** `lab snarebloom`: the arrow at a pack at full draw and at a tap, and at a husk beside him. */
export async function snarebloom(lab: Lab, options: SnarebloomOptions): Promise<Report> {
  if (G.player.cls.id !== 'ranger') throw new Error('lab: snarebloom needs --class ranger');
  const { snare } = snareDef();
  const reports = [
    await packCase(lab, 'full draw', FULL_HOLD, snare.most, options.canary),
    await packCase(lab, 'a tap', TAP_HOLD, snare.least, false),
    await besideCase(lab),
  ];
  const saved = savedHedgeward(options.canary);
  const text = [...reports, saved].map((report) => report.text).join('\n');
  const problems = reports.flatMap((report) => report.problems);
  if (!options.canary) return { text, problems: [...problems, ...saved.problems] };
  const caught = problems.some((problem) => problem.startsWith('full draw: a rooted small moved'));
  return {
    text: `${text}\ncanary: rooted husks walking on ${caught ? 'caught' : 'missed'}`,
    problems: [...(caught ? [] : ['the canary\'s husks walking on while rooted went unseen']), ...saved.problems],
  };
}
