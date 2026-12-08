// `lab trialfight`: the Trial's fight in the stone chamber (`src/game/trialFight.ts`, its foes
// `src/entities/warden.ts`, `src/data/foes/warden.ts`, `sentinel.ts`), played through the stone's card: Begin pressed
// as a player presses it, the four Stone Sentinels standing as statues and waking one by one, the Lantern Warden coming
// once two have fallen, each of its attacks mid-warning and as it lands (shard fan, slit beam, rune stamp, swipe), its
// plates cracked off in its last phase, the beam stopped by a column between it and the hero (he takes no hurt there),
// a fall that raises him with the guardians gone, and a win that finishes the quest. The hero is kept whole while the
// moments are pictured. A Sentinel's wake is pictured as a strip, and its walk and the Warden's read for a sliding or
// jumping foot (`trialWalk.ts`). Its canary clears the beam's way (it must then reach him) and snaps the guardians'
// walk as it was (`GUARDIAN_WALK`: its cycle snapped, no leg IK; the walk must then read as glitching).
import type { Lab, Pictured, Report } from './lab';
import { Vec3, type Node } from './sceneApi.ts';
import { stand, useByE, viewAs, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { acceptTrials, trialsOf } from '../../../src/game/trialsQuest';
import { TRIAL_FIGHT, trialUnderway } from '../../../src/game/trialFight';
import { TRIAL } from '../../../src/game/trialState';
import { CRACK, TRIAL_ARENA, TRIALS_WAVE } from '../../../src/data/trials';
import { STONE } from '../../../src/data/houses/trials';
import { WARDEN } from '../../../src/data/foes/warden';
import { ENEMIES } from '../../../src/data/enemies';
import { fx } from '../../../src/entities/enemyAI';
import { trialsOpen } from '../../../src/ui/screens/trials/trials';
import { faceCamera, settleCamera, type ViewMode } from '../../../src/core/renderer';
import type { Enemy } from '../../../src/entities/enemy';
import type { Obstacle } from '../../../src/types';
import { GUARDIAN_WALK } from '../../../src/entities/models/warden';
import { SENTINEL } from '../../../src/data/foes/sentinel';
import { readWalk, walkLine } from './trialWalk';

/** `lab trialfight`'s options. */
export interface TrialFightOptions { canary: boolean }
/** the shares of a Sentinel's wake its strip is pictured at (its helm lifting, the shudder, rising, stood) */
const WAKE_STRIP = [0.15, 0.5, 0.7, 0.95];
/** the cycle snapped to sixths, as the old walk had it: the canary's */
const SNAPPED = 6;

/** What the fight was seen to do: its lines, its problems, and its pictures. */
interface Seen { lines: string[]; problems: string[]; moments: Pictured[] }

/** the lab's frames a second */
const FPS = 60;
/** frames for a card or a banner to settle */
const SETTLE = 20;
/** the most frames the trial may take to ready its foes (their files load and warm on the browser's time) */
const READY_FRAMES = 900;
/** where the Warden is held for its attacks, and where the hero stands before it for each (m from the Warden) */
const HELD_AT = new Vec3(0, 0, -10.5);
/** the wake strip's close-ups: the hero this far behind the sentinel (m), its frame's middle this high (m) and the
 *  camera this far off it (m) */
const WAKE_SHOT = { behind: 9, up: 1.5, distance: 7.5 };

/** the Warden's whole body pictured: its frame's middle this high (m), the camera this far off it, short of where the
 *  hero stands before it (m), and how far aside of the way in he stands (rad: straight in, the camera stood in the
 *  Waking Stone) */
const WARDEN_SHOT = { up: 3, distance: 19, stand: 22, aside: 0.9 };

/** where a walk is read: the guardian set at `from` walks at the hero at `to`, across the island's open south floor.
 *  Between the shrines and the stone the island's ruins leave no way 2 m wide (the sentinels' gaps), so walked at a
 *  hero across the stone the Warden found no path and pressed into the altar's boulders, and the canary's sentinel,
 *  walking back from where the first walk left it, stood wedged: the battleground's room is phase B's; this reads the
 *  gait. */
const WALK_LANE = { from: new Vec3(-7.5, 0, 9), to: new Vec3(6.5, 0, 9) };

/** `foe` set at the lane's start, for its walk to be read along it. */
function atLane(foe: Enemy): Vec3 {
  foe.pos.copy(WALK_LANE.from);
  foe.obj.position.copy(WALK_LANE.from);
  return WALK_LANE.to;
}

/** The hero stood at a spot for `foe`'s walk to head for, facing it, seen from above: the camera keeps the walk in
 *  view, as its leg IK is off out of view (behind him over the shoulder, the read saw half of it). */
const standFor = (lab: Lab, foe: Enemy) => async (at: [number, number]): Promise<void> => {
  const facing = facingTo(at[0], at[1], foe.pos);
  await stand(lab, at, facing);
  await viewAs(lab, 'top');
  faceCamera(facing);
  settleCamera(G.player.pos);
};
const FACING_IT = 5.5;
/** the attacks pictured: each one's name, the turn that brings it in the Warden's bag (`wardenAI`: the bag's next is
 *  `turn + 1`), its warning (s), when after its warning it's pictured landing (s), the view it's seen in (from above
 *  for what lies on the floor, and the beam: over his shoulder it's seen down its length, a white blot over him), and
 *  how far from it the hero stands (m) */
const ATTACKS: readonly { name: string; turn: number; warn: number; hit: number; view: ViewMode; far: number }[] = [
  { name: 'shards', turn: -1, warn: warnOf('shards'), hit: 0.3, view: 'top', far: 6.5 },
  { name: 'beam', turn: 0, warn: warnOf('beam'), hit: 0.35, view: 'top', far: 8 },
  { name: 'quake', turn: 1, warn: warnOf('quake'), hit: 0.35, view: 'top', far: 7 },
  { name: 'swipe', turn: 0, warn: warnOf('swipe'), hit: 0.1, view: 'third', far: 2.4 },
];

/** An attack's warning (s), from the Warden's boss kit. */
function warnOf(name: string): number {
  return ENEMIES.warden.bossKit?.attacks?.[name]?.warn ?? 1;
}

/** The trial's foes of a kind, in the order they came. */
const foesOf = (type: string): Enemy[] => G.enemies.filter((e) => e.type === type && e.brain.trial === 1);

/** Each frame the hero is kept whole (the moments are of the attacks, not of his fall). */
const kept = (): { keys: string[] } => {
  G.player.life = G.player.stats.maxLife;
  return { keys: [] };
};

/** The way from (x, z) to `to` (rad about y). */
const facingTo = (x: number, z: number, to: Vec3): number => Math.atan2(to.x - x, to.z - z);

/** The hero stood `far` m from `on` toward the way in (aside by `aside` rad), facing it, in `view`, the camera
 *  settled behind him. */
async function standBefore(lab: Lab, on: Vec3, far: number, view: ViewMode, aside = 0.25): Promise<void> {
  const x = on.x + Math.sin(aside) * far, z = on.z + Math.cos(aside) * far;
  const facing = facingTo(x, z, on);
  await stand(lab, [x, z], facing);
  await viewAs(lab, view);
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** This moment as the player sees it, the hero kept whole while it's pictured. */
async function shot(lab: Lab, seen: Seen, label: string, note: string): Promise<void> {
  G.player.life = G.player.stats.maxLife;
  seen.moments.push(await lab.screen(label, [note]));
}

/** Down the crack into the chamber, the quest taken up for it. */
async function intoChamber(lab: Lab): Promise<void> {
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false });
  acceptTrials();
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: trialfight: the village has no crack');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the crack never took him down');
}

/** The stone's card opened by E and its Begin pressed, as a player does; then the frames till the trial is on. */
async function begun(lab: Lab, seen: Seen): Promise<boolean> {
  const stone = villageObject('trialStone');
  if (!stone) throw new Error('lab: trialfight: the chamber has no stone');
  await stand(lab, stone.stand, Math.PI);
  await useByE(lab, stone, seen.problems);
  await lab.step(SETTLE);
  if (!trialsOpen()) {
    seen.problems.push('E at the stone opened no card');
    return false;
  }
  await lab.clickOn(document.querySelector('#trials .tr-begin')!);
  for (let frame = 0; frame < READY_FRAMES && !TRIAL.on; frame++) {
    await lab.step(1, kept);
    await new Promise((resolve) => setTimeout(resolve));
  }
  if (trialsOpen()) seen.problems.push('Begin left the stone\'s card up');
  if (!TRIAL.on) {
    seen.problems.push(`Begin: the trial wasn't on ${READY_FRAMES} frames later (its foes never readied)`);
    return false;
  }
  return true;
}

/** The sentinels: standing as statues, the first waking, then each struck down as it wakes till the Warden comes. */
async function sentinels(lab: Lab, seen: Seen, canary: boolean): Promise<Enemy | null> {
  const all = foesOf('sentinel');
  if (all.length !== TRIAL_ARENA.sentinels.length) seen.problems.push(`${all.length} sentinels stood, not 4`);
  const statues = all.filter((e) => e.brain.dormant === 1 && e.invulnerable).length;
  seen.lines.push(`Begin pressed: ${all.length} sentinels on their plinths, ${statues} standing as statues`);
  const first = all[0];
  if (!first) return null;
  // (the island from above, the statues on their plinths round the columns)
  await viewAs(lab, 'top');
  await lab.step(SETTLE, kept);
  await shot(lab, seen, 'trial-statues', 'the sentinels standing as statues, the columns round the stone');
  // (the hero behind it, facing its way: a close-up's front is his facing's, so the strip looks it in the face, and
  // over his shoulder a column or he himself hid it)
  const behind = WAKE_SHOT.behind;
  await stand(lab, [first.pos.x - Math.sin(first.facing) * behind, first.pos.z - Math.cos(first.facing) * behind],
    first.facing);
  const wakeAt = first.brain.wakeAt ?? G.time;
  await lab.step(Math.max(1, Math.round((wakeAt - G.time) * FPS)), kept);
  // (its wake as a strip: kneeling, its helm lifting, the shudder, rising off its knee, stood)
  let at = 0;
  for (const [n, share] of WAKE_STRIP.entries()) {
    await lab.step(Math.max(1, Math.round((share - at) * SENTINEL.wake * FPS)), kept);
    at = share;
    G.player.life = G.player.stats.maxLife;
    const centre = first.pos.clone().setY(WAKE_SHOT.up);
    seen.moments.push(lab.picture(`trial-sentinel-wakes-${n + 1}`, ['front', 'leftHigh'],
      [`a sentinel waking, ${Math.round(share * 100)}% of its rise`], { at: centre, distance: WAKE_SHOT.distance }));
  }
  if (first.brain.dormant === 1) seen.problems.push('the first sentinel hadn\'t woken after its time');
  await lab.until(() => first.action?.name !== 'wake', 3 * FPS, 'the sentinel never finished waking', kept);
  seen.lines.push(walkLine('a Sentinel', await readWalk(lab, first, atLane(first), standFor(lab, first)),
    seen.problems));
  if (canary) {
    Object.assign(GUARDIAN_WALK, { snap: SNAPPED, ik: 0 });
    try {
      seen.lines.push(walkLine('a Sentinel (snapped)', await readWalk(lab, first, atLane(first),
        standFor(lab, first)), seen.problems, true));
    } finally {
      Object.assign(GUARDIAN_WALK, { snap: 0, ik: 1 });
    }
  }
  // (each struck down once it's awake; the Warden comes at the second)
  let warden: Enemy | null = null;
  for (let frame = 0; frame < 12 * FPS && !warden; frame++) {
    for (const e of all) if (e.alive && e.brain.dormant !== 1 && !e.action) e.takeDamage(e.maxLife * 4);
    await lab.step(1, kept);
    warden = foesOf('warden')[0] ?? null;
  }
  const down = all.filter((e) => !e.alive).length;
  if (!warden) seen.problems.push(`the Warden never came (${down} sentinels down)`);
  else seen.lines.push(`the Warden came with ${down} sentinels down, entering ${warden.action?.name === 'wake'}`);
  return warden;
}

/** The Warden's entrance and it close up. */
async function wardenClose(lab: Lab, seen: Seen, warden: Enemy): Promise<void> {
  await standBefore(lab, warden.pos, 9, 'third');
  await lab.step(Math.round(TRIAL_FIGHT.enters * 0.3 * FPS), kept);
  await shot(lab, seen, 'trial-warden-comes', 'the Warden striding in, its runes round it');
  await lab.step(Math.round(TRIAL_FIGHT.enters * FPS), kept);
  if (warden.invulnerable) seen.problems.push('the Warden was still struck-proof after its entrance');
  for (const e of foesOf('sentinel')) if (e.alive) e.takeDamage(e.maxLife * 4);
  // (its walk, its attacks held off)
  const walk = await readWalk(lab, warden, atLane(warden), standFor(lab, warden), () => { warden.cd = 99; });
  seen.lines.push(walkLine('the Warden', walk, seen.problems));
  await standBefore(lab, HELD_AT, 5.5, 'third', 0.4);
  warden.cd = 99;
  await lab.step(SETTLE, holding(warden));
  await shot(lab, seen, 'trial-warden-close', 'the Lantern Warden close up');
  // (and face on through his eyes, nothing of him between: its whole height in the view from 8 m)
  await standBefore(lab, HELD_AT, 8, 'first', 0);
  await lab.step(SETTLE, holding(warden));
  await shot(lab, seen, 'trial-warden-front', 'the Lantern Warden face on, through his eyes');
  // (and its whole body framed on itself, from its side and above, he stood off past the camera: the over-the-shoulder
  // shot shows its back over his, and from before it the camera stood in the Waking Stone's lightning)
  await standBefore(lab, HELD_AT, WARDEN_SHOT.stand, 'third', WARDEN_SHOT.aside);
  await lab.step(SETTLE, holding(warden));
  seen.moments.push(lab.picture('trial-warden-whole', ['left', 'leftHigh'], ['the Lantern Warden, its whole body'],
    { at: warden.pos.clone().setY(WARDEN_SHOT.up), distance: WARDEN_SHOT.distance }));
}

/** Each frame the Warden held where its attacks are pictured, facing the hero, and the hero whole. */
const holding = (warden: Enemy) => () => {
  warden.pos.x = HELD_AT.x;
  warden.pos.z = HELD_AT.z;
  return kept();
};

/** One attack brought on: pictured mid-warning and as it lands. */
async function attack(lab: Lab, seen: Seen, warden: Enemy, which: (typeof ATTACKS)[number]): Promise<void> {
  await standBefore(lab, HELD_AT, which.far, which.view, which.view === 'top' ? 0.2 : 0.35);
  // (the stamp comes from its second phase on: its first plate cracked off)
  if (which.name === 'quake' && warden.bossPhase < 1) fx('bossPhase', warden.id, 1);
  warden.cancelAction();
  Object.assign(warden.brain, { turn: which.turn, close: which.name === 'swipe' ? 0 : 2 });
  warden.cd = 0;
  await lab.until(() => warden.action?.name === which.name, 3 * FPS, `the Warden never began its ${which.name}`,
    holding(warden));
  await lab.step(Math.round(which.warn * 0.6 * FPS), holding(warden));
  await shot(lab, seen, `trial-${which.name}-warning`, `its ${which.name}, mid-warning`);
  // (what the picture stepped is taken off the wait to its landing)
  const left = warden.action ? which.warn - warden.action.t : 0;
  await lab.step(Math.max(1, Math.round((left + which.hit) * FPS)), holding(warden));
  await shot(lab, seen, `trial-${which.name}-lands`, `its ${which.name}, landing`);
  seen.lines.push(`its ${which.name}: warned ${which.warn.toFixed(2)} s, pictured warning and landing`);
  warden.cd = 99;
  await lab.step(FPS, holding(warden));
}

/** The beam's meshes as drawn, if one burns. */
const beamMeshes = (): Node[] => G.scene.children.filter((n) => n.name === 'warden beam');

/** The circles standing on the line from `from` to `to` (the column, and the fallen drum lying behind it). */
function circlesBetween(from: Vec3, to: Vec3): Obstacle[] {
  const way = to.clone().sub(from).setY(0);
  const long = way.length();
  way.normalize();
  return G.arena.obstacles.filter((o) => {
    const along = (o.x - from.x) * way.x + (o.z - from.z) * way.z;
    const off = Math.abs((o.x - from.x) * way.z - (o.z - from.z) * way.x);
    return along > 0 && along < long + o.r && off < o.r + 0.3;
  });
}

/** The beam fired at a hero behind a column: it must stop short of him and hurt him not at all (`taken`, every
 *  circle on its line out, for the canary: it must reach him). */
async function behindColumn(lab: Lab, warden: Enemy, taken: boolean): Promise<{ line: string; stopped: boolean }> {
  // (the column on the Warden's right as it faces the way in, and the hero 1.6 m behind it from the Warden)
  const a = TRIAL_ARENA.columns[4];
  const col = new Vec3(STONE.x + Math.sin(a) * TRIAL_ARENA.columnReach, 0, STONE.z + Math.cos(a) * TRIAL_ARENA.columnReach);
  const away = col.clone().sub(HELD_AT).normalize();
  const at = col.clone().addScaledVector(away, 1.6);
  const circles = circlesBetween(HELD_AT, at);
  const obstacles = G.arena.obstacles;
  if (taken) for (const o of circles) obstacles.splice(obstacles.indexOf(o), 1);
  try {
    await stand(lab, [at.x, at.z], Math.atan2(-away.x, -away.z));
    warden.cancelAction();
    Object.assign(warden.brain, { turn: 0, close: 2 });
    warden.cd = 0;
    await lab.until(() => warden.action?.name === 'beam', 3 * FPS, 'the Warden never began its beam', holding(warden));
    const life = G.player.stats.maxLife;
    let least = life, length = 0;
    const toHim = Math.hypot(at.x - HELD_AT.x, at.z - HELD_AT.z);
    await lab.step(Math.round((warnOf('beam') + WARDEN.beam.life * 0.6) * FPS), () => {
      warden.pos.x = HELD_AT.x;
      warden.pos.z = HELD_AT.z;
      least = Math.min(least, G.player.life);
      const beam = beamMeshes()[0];
      if (beam) length = Math.max(length, beam.scale.z);
      return { keys: [] };
    });
    G.player.life = life;
    const stopped = length > 0 && length < toHim - 0.5 && least >= life;
    return {
      line: `the beam at a hero behind a column${taken ? ` (${circles.length} things in its way taken away)` : ''}: ${length.toFixed(1)} m of the `
        + `${toHim.toFixed(1)} m to him, he lost ${Math.round(life - least)} of ${Math.round(life)}`,
      stopped,
    };
  } finally {
    if (taken) obstacles.push(...circles);
  }
}

/** A fall: the guardians go still and he's raised with them gone, the trial over. */
async function fall(lab: Lab, seen: Seen): Promise<void> {
  G.player.die();
  await lab.step(Math.round((TRIAL_FIGHT.liesFor + 0.5) * FPS));
  const left = G.enemies.filter((e) => e.brain.trial === 1).length;
  const raised = G.player.alive;
  if (!raised || left || trialUnderway()) {
    seen.problems.push(`a fall: raised ${raised}, ${left} guardians left, trial under way ${trialUnderway()}`);
  }
  seen.lines.push(`a fall: he rose again, ${left} guardians left, the trial ${trialUnderway() ? 'on' : 'over'}`);
}

/** A win: every guardian down, the quest done, the trial over a moment after. */
async function win(lab: Lab, seen: Seen): Promise<void> {
  for (const e of G.enemies.filter((f) => f.brain.trial === 1)) e.takeDamage(e.maxLife * 4);
  await lab.step(SETTLE, kept);
  const done = trialsOf().done;
  await lab.step(Math.round((TRIAL_FIGHT.liesFor + 0.5) * FPS), kept);
  if (!done) seen.problems.push('every guardian down, and the quest not done');
  if (trialUnderway()) seen.problems.push('the trial still on after it was won');
  seen.lines.push(`a win: the quest ${done ? 'done' : 'not done'}, the trial ${trialUnderway() ? 'on' : 'over'}`);
}

export async function trialFight(lab: Lab, options: TrialFightOptions): Promise<Report> {
  await toVillage(lab);
  if (!G.arena.rooms?.trials) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  lab.drawing = true;
  const seen: Seen = { lines: [], problems: [], moments: [] };
  await intoChamber(lab);
  if (!await begun(lab, seen)) return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
  const warden = await sentinels(lab, seen, options.canary);
  if (warden) {
    await wardenClose(lab, seen, warden);
    for (const which of ATTACKS) await attack(lab, seen, warden, which);
    const held = await behindColumn(lab, warden, false);
    seen.lines.push(held.line);
    if (!held.stopped) seen.problems.push(`a column didn't keep the beam off him: ${held.line}`);
    // (its last phase: the plates cracked off, the lantern blazing)
    fx('bossPhase', warden.id, 1);
    fx('bossPhase', warden.id, 2);
    await standBefore(lab, HELD_AT, 5.5, 'third', 0.4);
    await lab.step(SETTLE, holding(warden));
    await shot(lab, seen, 'trial-warden-cracked', 'its plates cracked off, the lantern bare');
    if (options.canary) {
      const bare = await behindColumn(lab, warden, true);
      seen.lines.push(bare.line);
      if (bare.stopped) seen.problems.push('canary missed: with its way cleared the beam still stopped short');
      else seen.lines.push('canary caught: with its way cleared the beam reached him');
    }
    await win(lab, seen);
  }
  // (and again, to fall in it)
  if (await begun(lab, seen)) await fall(lab, seen);
  return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
}
