// Hollow Star's fall in (tools/lab `swallow`; src/entities/swallow.ts, src/combat/skills/hollowStar.ts): the mage's
// black hole cast at a husk, then at a mixed pack to check eligibility and capacity. The lone husk is followed
// frame by frame from the moment it's caught until it's gone into the core: how far its feet are from the core, how
// long its body is drawn (its root's scale against its own), how far it's tipped from upright, and whether it stays
// round. Far out (past `FAR` m, a man's, further by its height) none may be drawn out at all; no frame may jump in
// length or tip (`JUMP_LONG`, `JUMP_TIP`); it must stay round (as thin one way across as the other); and each
// must end drawn out (`ENDS_LONG`). From Kenneth: "mobs stretching while still far from it look flat
// and odd". `--canary` draws each far foe out as the old fall did (by the clock), which must be caught.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report, ViewName } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import type { ViewMode } from '../../../src/core/renderer';
import * as renderer from '../../../src/core/renderer';
import { BIOMES } from '../../../src/data/biomes';
import { CAMERA } from '../../../src/data/balance';
import { G } from '../../../src/state';
import { STAR_SOUND } from '../../../src/core/sounds/hollowStar';
import { SAMPLES_PLAYING } from '../../../src/core/samples';
import { bindKnown, pressing, skillNamed } from './cast';

/** Scene setup for the collapse of Hollow Star. */
export interface SwallowOptions {
  /** plant the fault the checks must catch: every far foe drawn out as the old fall drew it, by the clock */
  canary: boolean;
  /** the close-ups framed on the husk each moment of its fall is pictured from */
  views: ViewName[];
  /** the game's view the cast is played in, pictured too as the player sees it */
  view: ViewMode;
}

/** where he stands (x, z) and the way he faces (rad), and how far ahead the hole is aimed (m) */
const SPOT: [number, number] = [12, 22];
const FACING = Math.PI;
const AIM_AHEAD = 8;
/** each foe followed: its kind, whether it's an elite, how far from the hole's middle it stands, and how far round */
const STANDS: { label: string; kind: EnemyId; elite: boolean; off: number; turn: number }[] = [
  { label: 'husk', kind: 'husk', elite: false, off: 4.6, turn: 1.5 },
];
/** a man's height (m): a bigger foe's distances are by its height against it */
const MAN = 1.8;
/** past this far from the core (m, a man's) a foe keeps its shape: drawn out no more than `FAR_LONG` */
const FAR = 3.2;
const FAR_LONG = 1.06;
/** ... and leans back or tips no further than this from upright (rad): dragged, never yet lying along the way in */
const FAR_TIP = Math.PI / 4;
/** the most its length (times its own) and its tip (rad) may change from one frame to the next at 60 a second */
const JUMP_LONG = 0.2;
const JUMP_TIP = 0.35;
/** as thin one way across as the other, to this share (round, never a flat sheet) */
const ROUND = 0.02;
/** shrunk under this share of its own size, a body has no shape left to read */
const SHAPELESS = 0.03;
/** how long each must be drawn at its longest */
const ENDS_LONG = 1.6;
/** frames for the foes to rise, the hole to open and catch them, and the most a fall is followed */
const RISE_FRAMES = 180;
const CATCH_FRAMES = 240;
const FALL_FRAMES = 240;
/** a foe's life: past every tick of the hole until it's caught */
const LIVING = 1e6;
/** the shares of the husk's fall its moments are pictured at */
const PICTURED_AT = [0, 0.2, 0.4, 0.55, 0.7, 0.8, 0.9, 0.96];

/** the presses of V it may take to go from over the shoulder into the eyes */
const VIEW_PRESSES = 3;
/** the close-ups framed on the hole (its whole reach in sight): this far below its core (m), from this far (m) */
const CORE_BELOW = 0.8;
const FRAMED_FROM = 16;

const _up = new Vec3(0, 1, 0);
const _axis = new Vec3();

/** A frame of a foe's fall as the game posed it. */
interface Pose {
  /** its feet's distance from the core (m), its length and widths against its own scale, its tip from upright */
  d: number;
  long: number;
  wideX: number;
  wideZ: number;
  tip: number;
}

/** A foe followed into the hole. */
interface Followed {
  label: string;
  foe: Enemy;
  spot: Vec3;
  /** its height against a man's (at least 1) */
  size: number;
  /** its own scale as it was caught (its root's) */
  own: number;
  poses: Pose[];
  done: boolean;
}

/** The point `ahead` m before him. */
function before(ahead: number): Vec3 {
  return G.player.pos.clone().setY(0).add(new Vec3(Math.sin(FACING) * ahead, 0, Math.cos(FACING) * ahead));
}

/** The foes risen round where the hole will open, held there. */
async function standFoes(lab: Lab, middle: Vec3, stands = STANDS): Promise<Followed[]> {
  const followed = stands.map((stand) => {
    const spot = middle.clone().add(new Vec3(Math.sin(stand.turn) * stand.off, 0, Math.cos(stand.turn) * stand.off));
    const foe = lab.spawnFoe(stand.kind, spot, { hero: stand.elite, maxLife: LIVING });
    return { label: stand.label, foe, spot, size: 1, own: 0, poses: [] as Pose[], done: false };
  });
  await lab.until(() => followed.every((one) => one.foe.spawning <= 0), RISE_FRAMES, 'the foes never rose');
  for (const one of followed) {
    if (!one.foe.alive) throw new Error('lab: ' + one.label + ' died before Hollow Star was cast');
    one.size = Math.max(1, one.foe.height / MAN);
  }
  return followed;
}

/** Each foe not yet caught held on its spot, kept from striking and dying. */
function hold(followed: Followed[]): void {
  for (const one of followed) {
    if (one.foe.swallowed || one.done) continue;
    one.foe.pos.set(one.spot.x, one.foe.pos.y, one.spot.z);
    one.foe.cd = 99;
    one.foe.life = LIVING;
  }
}

/** The canary's fault: a caught foe still far out drawn long as the old fall drew it (by its fall's share alone). */
function stretchByClock(one: Followed): void {
  const fall = one.foe.swallowed;
  if (!fall || !one.own) return;
  const share = Math.min(1, fall.t / fall.dur);
  const root = one.foe.model.root;
  root.scale.y = root.scale.x * (1 + 2.2 * share ** 1.4) * 1.5;
}

/** This frame's pose of a caught foe, as its body is drawn. */
function poseOf(one: Followed): Pose | null {
  const fall = one.foe.swallowed;
  if (!fall) return null;
  const root = one.foe.model.root;
  if (!one.own) one.own = fall.s0 || root.scale.x || 1;
  const d = Math.hypot(one.foe.pos.x - fall.cx, one.foe.worldY - fall.cy, one.foe.pos.z - fall.cz);
  const across = Math.sqrt(root.scale.x * root.scale.z);
  // (shrunk all but away into the point: nothing left to read a shape of)
  if (across < one.own * SHAPELESS) return null;
  // (its length against its widths, the share shrunk into the core divided out: drawn `long` times and thinned by
  // its square root to keep its volume, its length to its width is `long` to the power 1.5)
  const long = (root.scale.y / across) ** (2 / 3);
  _axis.copy(_up).applyQuaternion(root.quaternion);
  return { d, long, wideX: root.scale.x / across, wideZ: root.scale.z / across, tip: Math.acos(Math.min(1, _axis.y)) };
}

/** One frame of every caught foe's fall, read as drawn. */
function follow(followed: Followed[], canary: boolean): void {
  for (const one of followed) {
    if (one.done) continue;
    // (gone in once the game lets it go: its fall's record stays on it)
    if (one.foe.removed) {
      one.done = one.poses.length > 0;
      continue;
    }
    if (!one.foe.swallowed) continue;
    if (canary) stretchByClock(one);
    const pose = poseOf(one);
    if (pose) one.poses.push(pose);
  }
}

/** Where each foe's fall stands, for an error: caught or not, frames followed, its life and place. */
function stateOf(followed: Followed[]): string {
  const hole = G.player.cooldowns.size ? 'cast' : 'never cast';
  const each = followed.map((one) => {
    const where = `${one.foe.pos.x.toFixed(1)},${one.foe.pos.z.toFixed(1)}`;
    const fall = one.foe.swallowed ? 'falling' : one.done ? 'gone in' : 'not caught';
    return `${one.label} ${fall} (${one.poses.length} frames, alive ${one.foe.alive}, at ${where})`;
  });
  return `the hole ${hole}; ${each.join('; ')}`;
}

/** A foe's fall judged: a line, and its problems. */
function judge(one: Followed): { line: string; problems: string[] } {
  const problems: string[] = [];
  const poses = one.poses;
  if (!poses.length) return { line: `${one.label}: never caught`, problems: [`the ${one.label} was never caught`] };
  const far = FAR * one.size;
  const farPoses = poses.filter((pose) => pose.d > far);
  const farLong = Math.max(1, ...farPoses.map((pose) => pose.long));
  const farTip = Math.max(0, ...farPoses.map((pose) => pose.tip));
  if (farTip > FAR_TIP) {
    problems.push(
      `the ${one.label} tipped ${(farTip * 57.3).toFixed(0)} degrees while ${far.toFixed(1)} m or more from ` +
        `the core (at most ${(FAR_TIP * 57.3).toFixed(0)})`
    );
  }
  if (farLong > FAR_LONG) {
    problems.push(`the ${one.label} drawn out ${farLong.toFixed(2)} times while ${far.toFixed(1)} m or more from the `
      + `core (at most ${FAR_LONG})`);
  }
  let jumpLong = 0;
  let jumpTip = 0;
  for (let i = 1; i < poses.length; i++) {
    jumpLong = Math.max(jumpLong, Math.abs(poses[i].long - poses[i - 1].long));
    jumpTip = Math.max(jumpTip, Math.abs(poses[i].tip - poses[i - 1].tip));
  }
  if (jumpLong > JUMP_LONG) problems.push(`the ${one.label}'s length jumped ${jumpLong.toFixed(2)} in a frame`);
  if (jumpTip > JUMP_TIP)
    problems.push(`the ${one.label}'s tip jumped ${(jumpTip * 57.3).toFixed(0)} degrees in a frame`);
  const flat = Math.max(...poses.map(pose => Math.abs(pose.wideX / pose.wideZ - 1)));
  if (flat > ROUND)
    problems.push(`the ${one.label} drawn flat: one width ${(flat * 100).toFixed(1)}% off the other`);
  const longest = Math.max(...poses.map(pose => pose.long));
  if (longest < ENDS_LONG) problems.push(`the ${one.label} was drawn out only ${longest.toFixed(2)} times`);
  const startD = poses[0].d;
  const longFrom = poses.find(pose => pose.long > FAR_LONG)?.d ?? 0;
  const line =
    `${one.label}: caught ${startD.toFixed(1)} m from the core, followed ${poses.length} frames; drawn out ` +
    `from ${longFrom.toFixed(1)} m (none past ${far.toFixed(1)}: at most ${farLong.toFixed(2)} there, tipped ` +
    `${(farTip * 57.3).toFixed(0)} degrees at most), at its longest ` +
    `${longest.toFixed(2)}; frame to frame at most ${jumpLong.toFixed(2)} in length and ` +
    `${(jumpTip * 57.3).toFixed(0)} degrees of tip; round to ${(flat * 100).toFixed(1)}%`;
  return { line, problems };
}

/** The hole cast at the foes stood round its aim, with him set up afresh: the foes followed, and where it's aimed. */
async function castAtFoes(
  lab: Lab,
  options: SwallowOptions,
  stands = STANDS
): Promise<{ followed: Followed[]; aim: Vec3 }> {
  // (through the eyes the hole goes where the crosshair is, metres past the foes: cast over the shoulder, at its aim)
  await lab.setup({ at: SPOT, facing: FACING, view: options.view === 'first' ? 'third' : options.view });
  bindKnown('hollowStar');
  const skill = skillNamed('hollowStar');
  const aim = before(AIM_AHEAD);
  const followed = await standFoes(lab, aim, stands);
  G.player.energy = G.player.stats.maxEnergy;
  G.player.cooldowns.clear();
  await lab.step(1, () => pressing(skill.key, aim, true), () => hold(followed));
  return { followed, aim };
}

/** Into the view through the eyes by V, as the player goes, the glide cut
 * to a frame and the foes followed meanwhile. */
async function intoEyes(lab: Lab, followed: Followed[], canary: boolean): Promise<void> {
  const camera = CAMERA as { switchTime: number };
  const glide = camera.switchTime;
  camera.switchTime = 1e-4;
  try {
    for (let press = 0; press < VIEW_PRESSES && renderer.viewMode() !== 'first'; press++) {
      await lab.step(1, () => ({ keys: ['v'] }));
      await lab.step(2);
      hold(followed);
      follow(followed, canary);
    }
  } finally {
    camera.switchTime = glide;
  }
  if (renderer.viewMode() !== 'first') throw new Error('lab: swallow: V never took him into the eyes');
}

/** Throws, saying where each fall stands, once the frames a catch and a fall may take are past. */
function giveUpPast(stepped: number, followed: Followed[]): void {
  if (followed.some(one => !one.foe.alive && !one.foe.swallowed)) {
    throw new Error('lab: unexpected death on frame ' + stepped + ': ' + stateOf(followed));
  }
  if (stepped < CATCH_FRAMES + FALL_FRAMES || followed.every((one) => one.done)) return;
  throw new Error(`lab: swallow: not every foe gone into the core: ${stateOf(followed)}`);
}

/** The label and note of the husk's moment at `share` of its fall. */
function momentOf(husk: Followed, share: number): { label: string; note: string } {
  const pose = husk.poses[husk.poses.length - 1];
  const note = pose ? `${pose.d.toFixed(1)} m from the core, ${pose.long.toFixed(2)} long` : '';
  return { label: `husk, ${(share * 100).toFixed(0)}% in`, note };
}

/** The first pass: every foe followed frame by frame into the core, the husk's moments pictured close up. */
async function followFalls(lab: Lab, options: SwallowOptions): Promise<{ followed: Followed[]; frames: number;
  moments: Pictured[] }> {
  const { followed, aim } = await castAtFoes(lab, options);
  const moments: Pictured[] = [];
  const husk = followed[0];
  let pictured = 0;
  let stepped = 0;
  const frames = await lab.until(() => {
    giveUpPast(++stepped, followed);
    hold(followed);
    follow(followed, options.canary);
    const fall = husk.foe.swallowed;
    if (fall && pictured < PICTURED_AT.length && fall.t / fall.dur >= PICTURED_AT[pictured]) {
      const { label, note } = momentOf(husk, PICTURED_AT[pictured]);
      const core = new Vec3(fall.cx, fall.cy - CORE_BELOW, fall.cz);
      moments.push(lab.picture(label, options.views, [note], { at: core, distance: FRAMED_FROM }));
      pictured++;
    }
    return followed.every((one) => one.done);
  }, CATCH_FRAMES + FALL_FRAMES, 'every foe caught and gone into the core', () => ({ aim }));
  return { followed, frames, moments };
}

/** The second pass: the hole cast again, the husk's moments pictured as the player sees them (`lab.screen` steps
 *  frames of its own, so this pass measures nothing). */
async function screensOfFall(lab: Lab, options: SwallowOptions): Promise<Pictured[]> {
  const { followed, aim } = await castAtFoes(lab, options);
  if (options.view === 'first') await intoEyes(lab, followed, options.canary);
  const husk = followed[0];
  const moments: Pictured[] = [];
  let pictured = 0;
  for (let stepped = 1; !followed.every((one) => one.done); stepped++) {
    giveUpPast(stepped, followed);
    await lab.step(1, () => ({ aim }));
    hold(followed);
    follow(followed, options.canary);
    const fall = husk.foe.swallowed;
    if (fall && pictured < PICTURED_AT.length && fall.t / fall.dur >= PICTURED_AT[pictured]) {
      const { label, note } = momentOf(husk, PICTURED_AT[pictured]);
      moments.push(await lab.screen(`${label}, ${options.view}`, [note]));
      pictured++;
    }
  }
  return moments;
}

/** A brute, an elite and a boss nearer the hole than any husk. Measure the inward
 * impulse and damage before resetting their places and life for the next tick. */
async function checkPack(lab: Lab, options: SwallowOptions, problems: string[]): Promise<string> {
  const limit = skillNamed('hollowStar').def.swallow!.most;
  const pack = Array.from({ length: limit + 2 }, (_, i) => ({
    label: 'husk', kind: 'husk' as const, elite: false, off: 2.35, turn: i * 2 * Math.PI / (limit + 2),
  }));
  const { followed, aim } = await castAtFoes(lab, { ...options, view: 'top' }, [
    { label: 'brute', kind: 'brute', elite: false, off: 2, turn: -2 },
    { label: 'elite husk', kind: 'husk', elite: true, off: 2, turn: 2 },
    { label: 'boss', kind: BIOMES[G.arena.biome].bosses[0].id, elite: false, off: 2, turn: 0 },
    ...pack,
  ]);
  if (!followed[1].foe.hero || !followed[2].foe.boss) throw new Error('lab: missing elite or boss in the pack');
  const protectedFoes = followed.slice(0, 3).map(({ label, foe, spot }) => ({
    label, foe, inward: aim.clone().sub(spot).setY(0).normalize(), pulled: false, damaged: false,
  }));
  await lab.step(CATCH_FRAMES, () => ({ aim }), () => {
    for (const one of protectedFoes) {
      one.pulled ||= one.foe.knock.dot(one.inward) > 0.001;
      one.damaged ||= one.foe.life < LIVING;
      one.foe.knock.set(0, 0, 0);
    }
    hold(followed);
  });
  const lines: string[] = [];
  for (const { label, foe, pulled, damaged } of protectedFoes) {
    const line = label + ': pulled ' + pulled + ', damaged ' + damaged + ', swallowed ' + !!foe.swallowed;
    lines.push(line);
    if (!foe.alive || foe.swallowed || !damaged || pulled === foe.boss) problems.push(line);
  }
  const small = followed.slice(protectedFoes.length);
  const taken = small.filter(({ foe }) => foe.swallowed).length;
  const alive = small.filter(({ foe }) => foe.alive).length;
  const cooldown = G.player.cooldownLeft('hollowStar');
  if (cooldown < 55 || cooldown > 60) problems.push('Unexpected Hollow Star cooldown ' + cooldown);
  const core = small.find(({ foe }) => foe.swallowed)?.foe.swallowed;
  if (core) {
    const farthest = Math.max(...small.map(({ spot }) => Math.hypot(spot.x - core.cx, spot.z - core.cz)));
    if (farthest > 5.1) problems.push('The pack was not fully inside the catch ring');
    lines.push('Farthest husk from the actual cast: ' + farthest.toFixed(1) + ' m');
  }
  const line = 'Pack of ' + pack.length + ' husks, swallowed ' + taken + ', alive ' + alive;
  if (taken !== limit || alive !== 2) problems.push(line + ', expected ' + limit + ' swallowed and two alive');
  return [...lines, line, 'Cooldown remaining after cast: ' + cooldown.toFixed(1) + ' s'].join('\n');
}

/** `lab swallow`: measure a husk's fall, then check which foes a mixed pack loses. */
export async function swallow(lab: Lab, options: SwallowOptions): Promise<Report> {
  if (G.player.cls.id !== 'mage') throw new Error('lab: swallow needs --class mage');
  G.arena.restoreProps();
  const { followed, frames, moments } = await followFalls(lab, options);
  const judged = followed.map(judge);
  const casts = SAMPLES_PLAYING.filter((s) => s.def === STAR_SOUND && !s.cut);
  const audio = casts[0]?.source.buffer;
  const text = [
    `Hollow Star: ${casts.length} sample(s), ${audio?.duration.toFixed(2) ?? 0} s`,
    `the hole's catches and falls over ${frames} frames:`,
    ...judged.map(each => `  ${each.line}`),
  ].join('\n');
  const problems = judged.flatMap(each => each.problems);
  if (casts.length !== 1 || !audio || Math.abs(audio.duration - 4) > 0.05)
    problems.push('expected one four-second black hole sound');
  if (!options.canary) {
    moments.push(...await screensOfFall(lab, options));
    const line = await checkPack(lab, options, problems);
    return { text: text + '\n' + line, problems, moments };
  }
  const caught = problems.some((problem) => problem.includes('while') && problem.includes('from the core'));
  return {
    text: `${text}\ncanary: far foes drawn out by the clock ${caught ? 'caught' : 'missed'}`,
    problems: caught ? [] : ['the canary\'s far foes drawn out by the clock went unseen'],
    moments,
  };
}
