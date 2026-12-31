// `lab shots --close`: the hero's basic attack at a foe straight ahead of him, from as near as a foe can stand (its
// body against his) out to a few metres (src/combat/projectiles.ts, `strikesBody`). Foes close in to their bodies'
// room (`FOE_SPACE`, each radius its drawn body's), so the nearest a husk stands is under a metre from his middle; an
// arrow loosed there must still strike it. Found by `lab coop --scenarios server`, where the ranger's shots at a wave
// standing 1 to 2 m off him landed nothing. `--canary` makes each foe invulnerable, which must be found unhurt.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import { G } from '../../../src/state';
import { on } from '../../../src/events';
import { ENEMIES } from '../../../src/data/enemies';
import { clearEnemies } from '../../../src/entities/enemy';
import { drawAt, letGo, type ShotsOptions } from './shots';
import { laserPaths } from '../../../src/fx/aimLaser';
import { input } from '../../../src/core/input';
import { groundHeight } from '../../../src/world/ground';
import type { ViewMode } from '../../../src/core/renderer';

/** what a close shot is loosed at: a small foe, the commonest, and a big one */
const KINDS: EnemyId[] = ['thornling', 'husk', 'brute'];
/** how far past the nearest a foe can stand its shots are loosed from (m) */
const OUT = [0, 0.15, 0.4, 0.8, 1.5];
/** where the hero stands, facing +x */
const SPOT: [number, number] = [-14, 12];
/** how high up a foe the shot is aimed, as a share of its height (its chest) */
const CHEST = 0.6;
/** the frames given a loosed shot to land, and its reload to end */
const LAND_FRAMES = 60;
const DONE_FRAMES = 240;
/** a foe's life for the shots: none dies of them */
const LIFE = 1e6;

/** One shot: the foe's kind, how far its middle stood from his, and what it took. */
interface CloseShot { kind: EnemyId; distance: number; took: number }

/** A foe of `kind` standing `distance` m straight ahead of the hero, risen and held still. */
async function ahead(lab: Lab, kind: EnemyId, distance: number): Promise<Enemy> {
  const hero = G.player;
  const foe = lab.spawnFoe(kind, new Vec3(hero.pos.x + distance, 0, hero.pos.z), { wave: 1 });
  (foe as { maxLife: number }).maxLife = LIFE;
  foe.life = LIFE;
  await lab.until(() => foe.spawning <= 0, 240, `the ${kind} never rose`);
  foe.dazed = Infinity;
  return foe;
}

/** One shot drawn and loosed at the chest of a `kind` standing `out` past the nearest it can stand. */
async function shoot(lab: Lab, kind: EnemyId, out: number, canary: boolean): Promise<CloseShot> {
  await lab.setup({ at: SPOT, facing: Math.PI / 2, yaw: 0, fresh: false });
  clearEnemies();
  const hero = G.player;
  hero.cooldowns.clear();
  hero.energy = hero.stats.maxEnergy;
  const distance = hero.radius + ENEMIES[kind].radius + out;
  const foe = await ahead(lab, kind, distance);
  if (canary) foe.invulnerable = true;
  const chest = foe.pos.clone().setY(foe.height * CHEST);
  await drawAt(lab, chest);
  await lab.step(1, () => letGo(chest));
  await lab.step(LAND_FRAMES, () => letGo(chest));
  await lab.until(() => !hero.casting, DONE_FRAMES, 'the shot was never over', () => letGo(chest));
  const took = LIFE - foe.life;
  clearEnemies();
  return { kind, distance, took };
}

/** Each kind shot from each distance: every shot must take something (`canary`: every foe invulnerable). */
export async function closeShots(lab: Lab, canary: boolean): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  for (const kind of KINDS) {
    const shots: CloseShot[] = [];
    for (const out of OUT) shots.push(await shoot(lab, kind, out, canary));
    const said = shots.map((shot) => `${shot.distance.toFixed(2)} m ${Math.round(shot.took)}`).join(', ');
    lines.push(`  a ${kind} straight ahead, its middle from his, and what each shot took: ${said}`);
    const missed = shots.filter((shot) => shot.took <= 0);
    if (!canary) {
      for (const shot of missed) {
        problems.push(`close: a shot at a ${kind} ${shot.distance.toFixed(2)} m off missed it`);
      }
    } else if (missed.length === shots.length) {
      lines.push(`  canary, the ${kind} invulnerable: caught`);
    } else {
      problems.push(`close: the canary's invulnerable ${kind} was found hurt`);
    }
  }
  return { text: lines.join('\n'), problems };
}

/** Read the laser's biggest one-frame jumps during a slow sweep across the nocked arrow. */
async function sweepCloseGround(
  lab: Lab,
  ground: Vec3,
  view: ViewMode
): Promise<{ start: number; end: number; target: number }> {
  const held = (frame: number) => {
    if (view !== 'top') return { aim: ground, look: [0, 1] as [number, number], m0: true };
    const point = ground.clone();
    point.x += -0.45 + Math.min(frame, 90) * 0.01;
    point.y = groundHeight(point.x, point.z);
    return { ...letGo(point), m0: true };
  };
  await lab.step(12, () => ({ ...letGo(ground), m0: true }));
  if (view === 'top') await lab.step(18, () => held(0));
  const trace = await lab.step(91, held, () => {
    const path = laserPaths()[0];
    return { start: path?.pts[0], end: path?.end, target: G.player.shotAim.clone() };
  });
  let start = 0, end = 0, target = 0;
  for (let i = 1; i < trace.length; i++) {
    const prev = trace[i - 1],
      now = trace[i];
    if (!prev.start || !now.start || !prev.end || !now.end)
      throw new Error('the laser did not stay visible during the sweep');
    start = Math.max(start, prev.start.distanceTo(now.start));
    end = Math.max(end, prev.end.distanceTo(now.end));
    target = Math.max(target, prev.target.distanceTo(now.target));
  }
  return { start, end, target };
}

/** Sweep the close-view reticle down across a real foe's silhouette, then hold on the floor. */
async function sweepOffFoe(lab: Lab, fixture: ShotsOptions['fixture'], view: ViewMode): Promise<Report> {
  await lab.setup({ ...fixture, at: SPOT, facing: Math.PI / 2, yaw: 0, view, fresh: false });
  clearEnemies();
  const hero = G.player;
  hero.cooldowns.clear();
  hero.energy = hero.stats.maxEnergy;
  const foe = await ahead(lab, 'imp', hero.radius + ENEMIES.imp.radius + 0.08);
  foe.facing = -Math.PI / 2;
  await lab.step(3);
  const body = foe.pos.clone().setY(groundHeight(foe.pos.x, foe.pos.z) + foe.height * 0.55);
  await drawAt(lab, body);
  if (input.foe !== foe) throw new Error(`${view}: the transition fixture did not start on the Voidling`);
  const read = () => ({
    acquired: input.foe === foe,
    raw: (input.foe ? input.foePoint : input.ground).clone(),
    aim: hero.shotAim.clone(),
    end: laserPaths()[0]?.pts.at(-1),
    origin: laserPaths()[0]?.pts[0],
    hit: laserPaths()[0]?.end ?? null,
    easing: hero.bowAimHandoff,
  });
  const trace = [
    read(),
    ...(await lab.step(
      145,
      frame => ({
        aim: body,
        look: frame < 115 ? [1.8, 0.25] : [0, 0],
        m0: true,
      }),
      read
    )),
  ];
  const slip = trace.findIndex(
    (sample, i) => i > 0 && trace[i - 1].acquired && !sample.acquired && sample.raw.y < 0.02
  );
  const last = trace.at(-1)!;
  if (slip < 0 || last.acquired)
    throw new Error(`${view}: the transition fixture never moved from the Voidling to the floor`);
  let aimJump = 0,
    endJump = 0,
    rawJump = 0,
    endFrame = 0;
  for (let i = slip; i < trace.length; i++) {
    const prev = trace[i - 1], now = trace[i];
    aimJump = Math.max(aimJump, prev.aim.distanceTo(now.aim));
    rawJump = Math.max(rawJump, prev.raw.distanceTo(now.raw));
    // Re-entering the silhouette can hide a section immediately. This check follows the beam as it leaves.
    if (!now.acquired) {
      const endStep = prev.end && now.end ? prev.end.distanceTo(now.end) : Infinity;
      if (endStep > endJump) {
        endJump = endStep;
        endFrame = i;
      }
    }
  }
  const problems: string[] = [];
  const settled = last.aim.distanceTo(last.raw);
  if (rawJump < 0.25) problems.push(`${view}: the transition never exercised a substantial raw aim jump`);
  if (aimJump > 0.16) problems.push(`${view}: the bow aim jumped across the Voidling's silhouette`);
  if (endJump > 0.16) {
    const a = trace[endFrame - 1],
      b = trace[endFrame];
    const m = (sample: typeof a) =>
      `${sample.acquired ? 'foe' : 'floor'}/${sample.easing ? 'easing' : 'live'}/${sample.hit ? 'hit' : 'growing'}/` +
      `${sample.origin && sample.end ? sample.origin.distanceTo(sample.end).toFixed(3) : '-'} m`;
    problems.push(
      `${view}: the laser endpoint jumped at frame ${endFrame}: ${m(a)} to ${m(b)}, start moved ` +
      `${a.origin && b.origin ? a.origin.distanceTo(b.origin).toFixed(3) : '-'} m`
    );
  }
  // Even with the crosshair on the floor, parallax can put the Voidling in the arrow's way.
  if (settled > 0.025 || !last.hit) problems.push(`${view}: the aim or hit dot did not settle`);
  await lab.step(1, () => ({ aim: body }));
  return {
    text: `${view} Voidling to floor (frame ${slip}): largest raw aim ${rawJump.toFixed(3)}, bow aim ` +
      `${aimJump.toFixed(3)}, laser end ${endJump.toFixed(3)} m/frame, settled ${settled.toFixed(3)} m off`,
    problems,
  };
}

/** Hold the reticle still while a point-blank Voidling winds up, hits and recovers. */
async function holdThroughAttack(lab: Lab, fixture: ShotsOptions['fixture'], view: ViewMode): Promise<Report> {
  await lab.setup({ ...fixture, at: SPOT, facing: Math.PI / 2, yaw: 0, view, fresh: false });
  clearEnemies();
  const hero = G.player;
  const foe = await ahead(lab, 'imp', hero.radius + ENEMIES.imp.radius + 0.04);
  foe.facing = -Math.PI / 2;
  await lab.step(3);
  const body = foe.pos.clone().setY(groundHeight(foe.pos.x, foe.pos.z) + foe.height * 0.45);
  await drawAt(lab, body);
  if (input.foe !== foe) throw new Error(view + ': attack fixture did not start with the reticle on the Voidling');
  let strikes = 0;
  const stop = on('playerHurt', () => strikes++);
  foe.dazed = 0;
  foe.cd = 0;
  const read = () => {
    const path = laserPaths()[0];
    return {
      seen: input.foe === foe,
      aim: hero.shotAim.clone(),
      raw: (input.foe ? input.foePoint : input.ground).clone(),
      origin: path?.pts[0],
      end: path?.pts.at(-1),
      hit: !!path?.end,
      strikes,
      attack: foe.action?.name === 'attack',
    };
  };
  try {
    const trace = [read(), ...(await lab.step(150, () => ({ m0: true }), read))];
    if (!strikes || !trace.some(sample => sample.attack))
      throw new Error(view + ': the Voidling never landed an attack');
    const peak = (key: 'raw' | 'aim' | 'origin' | 'end') => {
      let distance = 0, frame = 0;
      for (let i = 1; i < trace.length; i++) {
        const from = trace[i - 1][key], to = trace[i][key];
        const step = from && to ? from.distanceTo(to) : Infinity;
        if (step > distance) {
          distance = step;
          frame = i;
        }
      }
      return { distance, frame };
    };
    const end = peak('end'), aim = peak('aim'), start = peak('origin');
    const a = trace[Math.max(0, end.frame - 1)], b = trace[end.frame];
    const describe = (sample: typeof a) => (sample.seen ? 'foe' : 'ground') + '/' + (sample.hit ? 'dot' : 'no dot')
      + '/' + (sample.attack ? 'attack' : 'idle') + '/hits ' + sample.strikes
      + '/length ' + (sample.origin && sample.end ? sample.origin.distanceTo(sample.end).toFixed(3) : 'none')
      + '/y ' + [sample.origin?.y, sample.end?.y, sample.aim.y].map((y) => y?.toFixed(3) ?? '?').join(',');
    const problems = [];
    if (aim.distance > 0.16 || start.distance > 0.12 || end.distance > 0.16) {
      problems.push(view + ': the laser jumped while the Voidling attacked');
    }
    await lab.until(() => input.foe === foe && hero.shotAim.distanceTo(input.foePoint) < 0.12, 60,
      view + ': the reticle never reacquired the Voidling', () => ({ m0: true }));
    const life = foe.life;
    await lab.step(16, () => ({ m0: false }));
    const damage = life - foe.life;
    if (damage <= 0) problems.push(view + ': the arrow loosed after the attacks missed the Voidling');
    return {
      text:
        view +
        ' Voidling attack: ' +
        strikes +
        ' hits, reticle on foe ' +
        trace.filter(sample => sample.seen).length +
        '/' +
        trace.length +
        ', raw aim ' +
        peak('raw').distance.toFixed(3) +
        ', bow aim ' +
        aim.distance.toFixed(3) +
        ', laser start ' +
        start.distance.toFixed(3) +
        ', end ' +
        end.distance.toFixed(3) +
        ' m/frame at ' +
        end.frame +
        ' (' +
        describe(a) +
        ' → ' +
        describe(b) +
        '), damage ' +
        Math.round(damage),
      problems,
    };
  } finally {
    stop();
    await lab.step(1, () => ({ aim: body }));
  }
}

/** In each view play the real aim ray at the small foe's body, without injecting an aim coordinate. */
export async function pointBlankShots(lab: Lab, options: ShotsOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  let caught = 0;
  for (const view of options.views) {
    for (const kind of ['thornling', 'imp'] as const) {
      await lab.setup({ ...options.fixture, at: SPOT, facing: Math.PI / 2, yaw: 0, view, fresh: false });
      clearEnemies();
      const hero = G.player;
      hero.cooldowns.clear();
      hero.energy = hero.stats.maxEnergy;
      const distance = hero.radius + ENEMIES[kind].radius + 0.04;
      const foe = await ahead(lab, kind, distance);
      const side = distance * (kind === 'imp' ? 0.5 : -0.5);
      foe.pos.x = hero.pos.x + Math.sqrt(distance * distance - side * side);
      foe.pos.z = hero.pos.z + side;
      foe.facing = Math.atan2(hero.pos.x - foe.pos.x, hero.pos.z - foe.pos.z);
      await lab.step(3);
      const body = foe.pos.clone().setY(groundHeight(foe.pos.x, foe.pos.z) + foe.height * 0.45);
      await drawAt(lab, body);
      const bodyTrace = await lab.step(48, () => ({ ...letGo(body), m0: true }), () => {
        const path = laserPaths()[0];
        return { start: path?.pts[0], end: path?.end, target: hero.shotAim.clone(), acquired: input.foe === foe };
      });
      const jump = (key: 'start' | 'end' | 'target') => Math.max(0, ...bodyTrace.slice(1).map((now, i) => {
        const prev = bodyTrace[i][key], at = now[key];
        return prev && at ? prev.distanceTo(at) : Infinity;
      }));
      const startJump = jump('start'), endJump = jump('end'), aimJump = jump('target');
      const acquired = bodyTrace.filter((frame) => frame.acquired).length;
      lines.push(`${view} ${kind} hold: start ${startJump.toFixed(3)}, end ${endJump.toFixed(3)}, `
        + `aim ${aimJump.toFixed(3)} m/frame, ${acquired}/${bodyTrace.length} ray on foe`);
      if (acquired !== bodyTrace.length) problems.push(`${view} ${kind}: aim left the foe during the steady hold`);
      if (startJump > 0.12 || endJump > 0.12)
        problems.push(`${view} ${kind}: the laser jumped while held on the same foe`);
      const aimed = input.foe === foe;
      const endpoint = laserPaths()[0]?.end?.distanceTo(body) ?? Infinity;
      if (options.canary) foe.invulnerable = true;
      await lab.step(LAND_FRAMES, () => letGo(body));
      const damage = LIFE - foe.life;
      const scene = `${view} ${kind} at ${distance.toFixed(2)} m`;
      lines.push(
        `${scene}: ray ${aimed ? 'acquired' : 'missed'}, preview ${endpoint.toFixed(2)} m off, damage ` +
        `${damage.toFixed(0)}`
      );
      if (!aimed) problems.push(`${scene}: the real aim ray never acquired the small foe`);
      if (endpoint > 0.45) problems.push(`${scene}: the bow preview passed the small foe`);
      if (damage <= 0 && !options.canary) problems.push(`${scene}: the released arrow missed`);
      if (damage <= 0 && options.canary) caught++;
    }
  }
  for (const view of options.views) {
    await lab.setup({ ...options.fixture, at: SPOT, facing: Math.PI / 2, yaw: 0, view, fresh: false });
    clearEnemies();
    const hero = G.player;
    hero.cooldowns.clear();
    hero.energy = hero.stats.maxEnergy;
    const ground = hero.pos.clone();
    ground.x += 0.85;
    ground.y = groundHeight(ground.x, ground.z);
    await drawAt(lab, ground);
    const path = laserPaths()[0];
    const endpoint = path?.end?.distanceTo(ground) ?? Infinity;
    const far = Math.hypot(input.ground.x - ground.x, input.ground.z - ground.z);
    const rise = path?.end && path.pts.length ? path.pts[0].y - path.end.y : 0;
    lines.push(
      `${view} ground at 0.85 m: ray ${far.toFixed(2)} m off, preview ${endpoint.toFixed(2)} m off, ` +
      `${rise.toFixed(2)} m down`
    );
    if (input.foe || far > 0.07) problems.push(`${view}: the real aim ray did not reach the nearby ground`);
    if (endpoint > 0.2 || rise < 0.65)
      problems.push(`${view}: the bow preview could not shoot down to the nearby ground`);
    const sweep = await sweepCloseGround(lab, ground, view);
    lines.push(
      `${view} slow ground sweep: laser start ${sweep.start.toFixed(3)}, end ${sweep.end.toFixed(3)}, aim ` +
      `${sweep.target.toFixed(3)} m/frame`
    );
    if (sweep.start > 0.12 || sweep.end > 0.12)
      problems.push(`${view}: the laser jumped during the slow ground sweep`);
    await lab.step(LAND_FRAMES, () => letGo(ground));
  }
  for (const view of options.views) {
    if (view === 'top') continue;
    const transition = await sweepOffFoe(lab, options.fixture, view);
    lines.push(transition.text);
    problems.push(...transition.problems);
      const attack = await holdThroughAttack(lab, options.fixture, view);
      lines.push(attack.text);
      problems.push(...attack.problems);
  }
  if (options.canary && caught !== options.views.length * 2) problems.push('the point-blank canary was found hurt');
  return { text: lines.join('\n'), problems };
}
