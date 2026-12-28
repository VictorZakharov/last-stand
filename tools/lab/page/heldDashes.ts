// The Warrior's leap and charges held to aim (tools/lab `held`; src/combat/skills/dashPreview.ts): what the preview
// marks must be what the cast then strikes, over packs stood still in his way, and Pounce's distances: refused under
// `POUNCE.near` of a foe's body, and a boss broken off only from `POUNCE.far` of it (the owner's rules).
import { type Mesh, type UnlitMaterial, Vec3 } from './sceneApi.ts';
import type { Fixture, Lab } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import type { EnemyId } from '../../../src/data/enemies';
import { G } from '../../../src/state';
import { POUNCE } from '../../../src/data/balance';
import { MARKED } from '../../../src/fx/strikeGround';
import { bindKnown, skillNamed } from './cast';
import type { HeldSkill, Shown } from './heldArea';
import { holdingKey, type PreviewReader } from './heldCooldown';

/** a foe of a pack: its kind, and where from him (m) */
type Placed = [kind: EnemyId, ahead: number, across: number];

/** the skills held so, and the packs each is held over */
const PACKS: Record<string, Placed[][]> = {
  pounce: [
    [['husk', 9, 0], ['husk', 10, 1.4], ['husk', 10.5, -1.6], ['husk', 7, 4], ['husk', 4, 0.5]],
    [['brute', 11, 0], ['husk', 11, 2.4], ['husk', 12, -2.6], ['husk', 8.4, -3]],
    [['husk', 11, 0], ['colossus', 14, 1.2], ['husk', 11.4, -1.5]],
  ],
  bloodrush: [
    [['husk', 3, 0], ['husk', 5, 0.9], ['husk', 6.5, -1], ['husk', 4, 3.2], ['husk', 11, 0]],
    [['brute', 4, 0.6], ['husk', 7, 0], ['husk', 2.5, -2.6]],
  ],
  bullRush: [
    [['husk', 3, 0], ['husk', 5, 0.8], ['husk', 7, -0.9], ['husk', 5, 3.4], ['husk', 14, 0]],
    [['husk', 2.5, 0], ['husk', 2.9, 1], ['husk', 3.4, -1], ['brute', 5.5, 0], ['husk', 7, 0.7], ['husk', 8.6, 0]],
  ],
};
/** its life: no blow here kills it */
const LIVING = 1e6;
/** the most frames the foes may take to rise, those the key is held, and those the cast is followed */
const RISE_FRAMES = 300;
const HOLD_FRAMES = 30;
const FOLLOW_FRAMES = 75;
/** a lane clear of props */
const LANE: Pick<Fixture, 'at' | 'facing'> = { at: [-11, -12], facing: 90 };

/** the green in its light, of its red, under which it reads as red: its own gold has half, the red a twentieth */
const GOLDEN = 0.25;

/** The preview as drawn: his way on the ground, red or its gold. */
export const dashReader: PreviewReader = () => {
  const mesh = G.scene.getObjectByName('strike ground') as Mesh | undefined;
  if (!mesh) return { shown: false, red: false };
  const { color } = mesh.material as UnlitMaterial;
  return { shown: true, red: color.g < GOLDEN * color.r };
};

/** Whether a skill is one of those held so. */
export const isDash = (impl: string): boolean => impl in PACKS;

interface Stood { hero: Player; foes: Enemy[]; aim: Vec3 }

/** The run set up afresh, `pack` stood still before him and his cooldowns over. */
async function stood(lab: Lab, fixture: Fixture, impl: string, pack: Placed[]): Promise<Stood> {
  await lab.setup({ ...fixture, ...LANE, view: 'top' });
  bindKnown(impl);
  const hero = G.player;
  hero.cooldowns.clear();
  hero.energy = hero.stats.maxEnergy;
  const forward = new Vec3(Math.sin(hero.facing), 0, Math.cos(hero.facing));
  const left = new Vec3(forward.z, 0, -forward.x);
  const foes = pack.map(([kind, ahead, across]) => {
    const spot = hero.pos.clone().addScaledVector(forward, ahead).addScaledVector(left, across);
    return lab.spawnFoe(kind, spot);
  });
  await lab.until(() => foes.every((foe) => foe.spawning <= 0), RISE_FRAMES, 'the foes never rose');
  for (const foe of foes) {
    foe.life = LIVING;
    // (dazed, each stays where it stands: slowed instead, the swarm still walked them out of the way as he aimed)
    foe.dazed = 999;
  }
  return { hero, foes, aim: foes[0].pos.clone() };
}

/** Everyone of `foes` the cast let go now strikes, throws or stuns. */
async function struckBy(lab: Lab, foes: Enemy[], aim: Vec3): Promise<Set<Enemy>> {
  const struck = new Set<Enemy>();
  for (const foe of foes) {
    const takeDamage = foe.takeDamage.bind(foe);
    foe.takeDamage = (amount, info) => {
      struck.add(foe);
      return takeDamage(amount, info);
    };
    const daze = foe.daze.bind(foe);
    foe.daze = (seconds) => {
      struck.add(foe);
      daze(seconds);
    };
    const breakOff = foe.breakOff.bind(foe);
    foe.breakOff = () => {
      struck.add(foe);
      breakOff();
    };
  }
  await lab.step(FOLLOW_FRAMES, () => ({ aim }), () => {
    for (const foe of foes) if (foe.carried || foe.tossed) struck.add(foe);
  });
  return struck;
}

const named = (foes: Enemy[], of: Iterable<unknown>): string => {
  const these = new Set(of);
  const names = foes.flatMap((foe, i) => (these.has(foe) ? [`${foe.type} ${i + 1}`] : []));
  return names.join(', ') || 'none';
};

/** `skill` held over each of its packs and let go: marked and struck must be the same foes. */
async function marksAgainstBlows(lab: Lab, fixture: Fixture, skill: HeldSkill, canary: boolean): Promise<Shown> {
  const shown: Shown = { lines: [], problems: [], moments: [] };
  for (const [index, pack] of PACKS[skill.impl].entries()) {
    const { foes, aim } = await stood(lab, fixture, skill.impl, pack);
    const { key } = skillNamed(skill.impl);
    await lab.step(HOLD_FRAMES, () => holdingKey(key, aim));
    const marked = foes.filter((foe) => MARKED.targets.includes(foe));
    // (as it is on this frame: `screen` steps the game on with nothing held, which lets the key go)
    shown.moments.push(await lab.screenNow(`${skill.name}: pack ${index + 1}, held`));
    const struck = await struckBy(lab, foes, aim);
    const apart = foes.filter((foe) => marked.includes(foe) !== struck.has(foe));
    shown.lines.push(`  pack ${index + 1}: marked ${named(foes, marked)}; struck ${named(foes, struck)}`);
    if (!struck.size) shown.problems.push(`${skill.name}, pack ${index + 1}: nothing was struck`);
    if (apart.length) {
      shown.problems.push(`${skill.name}, pack ${index + 1}: marked or struck, not both: ${named(foes, apart)}`);
    }
    if (canary && marked.slice(1).length === struck.size) {
      shown.problems.push(`${skill.name}: the canary, one mark left out, went unseen`);
    }
  }
  return shown;
}

/** Pounce at a foe whose body is `off` m away: how far off it was as he let go (m), whether he leapt, and
 *  whether it was broken off. */
async function leaptFrom(lab: Lab, fixture: Fixture, kind: EnemyId, off: number): Promise<[number, boolean, boolean]> {
  const { hero, foes: [foe] } = await stood(lab, fixture, 'pounce', [[kind, 12, 0]]);
  const way = foe.pos.clone().sub(hero.pos).setY(0).normalize();
  hero.pos.copy(foe.pos).addScaledVector(way, -(off + foe.radius));
  let broken = false;
  const breakOff = foe.breakOff.bind(foe);
  foe.breakOff = () => {
    broken = true;
    breakOff();
  };
  const aim = foe.pos.clone();
  const { key } = skillNamed('pounce');
  await lab.step(HOLD_FRAMES, () => holdingKey(key, aim));
  const from = Math.hypot(foe.pos.x - hero.pos.x, foe.pos.z - hero.pos.z) - foe.radius;
  let leapt = false;
  await lab.step(FOLLOW_FRAMES, () => ({ aim }), () => { leapt ||= hero.dash?.anim === 'pounce'; });
  return [from, leapt, broken];
}

/** Pounce's distances, a little to either side of each. */
async function leapDistances(lab: Lab, fixture: Fixture): Promise<Shown> {
  const shown: Shown = { lines: [], problems: [], moments: [] };
  const expect = async (kind: EnemyId, off: number, leaps: boolean, breaks: boolean | null): Promise<void> => {
    const [from, leapt, broken] = await leaptFrom(lab, fixture, kind, off);
    const what = `${kind} ${from.toFixed(1)} m off`;
    shown.lines.push(`  ${what}: ${leapt ? 'leapt' : 'refused'}${broken ? ', broken off' : ''}`);
    if (leapt !== leaps) shown.problems.push(`Pounce, ${what}: ${leapt ? 'leapt' : 'refused'}`);
    if (breaks !== null && broken !== breaks) {
      shown.problems.push(`Pounce, ${what}: ${broken ? 'broken off' : 'not broken off'}`);
    }
  };
  await expect('brute', POUNCE.near - 0.3, false, false);
  await expect('brute', POUNCE.near + 0.8, true, null);
  await expect('colossus', POUNCE.far - 0.7, true, false);
  await expect('colossus', POUNCE.far + 0.7, true, true);
  return shown;
}

/** A dash's own rounds in `lab held`. */
export function dashRounds(lab: Lab, fixture: Fixture, skill: HeldSkill, canary: boolean): (() => Promise<Shown[]>)[] {
  const marks = async (): Promise<Shown[]> => [await marksAgainstBlows(lab, fixture, skill, canary)];
  const distances = async (): Promise<Shown[]> => [await leapDistances(lab, fixture)];
  return skill.impl === 'pounce' ? [marks, distances] : [marks];
}
