// Keep the movement key down past arrival. Releasing it would test the ordinary run stop.
import { cameraYaw, settleCamera, turnBy, viewMode, viewSettled } from '../../../src/core/renderer';
import { HALL, TERRACE } from '../../../src/data/village';
import { breaches, drawnHand, measureBody, type Breach } from '../../../src/entities/models/anatomy';
import { G } from '../../../src/state';
import { CleaveInputs } from './cleaveInputs';
import { capture } from './cleaveShowcase';
import { standAt } from './draws';
import type { Lab, Pictured, Report } from './lab';
import { clearLane, waysOf } from './lanes';
import type { RunTake } from './runShowcase';
import { Vec3 } from './sceneApi';
import { runKit } from './runGear';

const fmt = (n: number) => n.toFixed(1);
const degrees = 180 / Math.PI;

/** The camera starts side-on. With a camera already behind him even a
 * quarter-turn on V would go undetected. Drive the real view key. */
export async function runViews(lab: Lab, take: RunTake): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await lab.showOn({ width: 960, height: 540, ratio: 1 });
  const gear = runKit(lab);
  await lab.setup({ ...gear, wear: [], view: 'third', tune: take.tune });
  const lane = clearLane([-14, 14], 0, { long: 22, wide: 3 });
  for (const name of ['idle', 'run', 'fountain']) {
    const blocked = name === 'fountain', running = name === 'run';
    if (blocked) {
      await standAt(lab, { biome: G.arena.biome, view: 'third', village: true, hour: 12, at: [0, 10] });
      lab.wield({ ...gear, wear: [] });
    }
    const hero = lab.player, j = hero.model.joints!, yaw = blocked ? Math.PI : lane.facing;
    const controls = new CleaveInputs('Change view / ' + name, false, true);
    hero.place(blocked ? new Vec3(0, 0, 8) : new Vec3(lane.at[0], 0, lane.at[1]), yaw);
    turnBy(yaw - Math.PI / 2 - cameraYaw());
    settleCamera(hero.pos);
    const keys = name === 'idle' ? [] : ['d'];
    await lab.step(blocked ? 210 : running ? 60 : 75, () => ({ keys }));
    const start = hero.pos.clone(), { forward, left } = waysOf(yaw);
    const boots = [j.ankleL, j.ankleR], planted = boots.map(b => b.getWorldPosition(new Vec3()));
    const neck = j.neck.getWorldPosition(new Vec3());
    const grip = j.handR.getWorldPosition(new Vec3());
    let turn = 0, slide = 0, shift = 0, across = 0, gripShift = 0;
    const views = new Set<string>();
    if (blocked && (!j.root.userData.brakingForObstacle || hero.vel.length() > 0.05)) problems.push('missed fountain');
    for (let t = -12; t < 132; t++) {
      const input = { keys: t >= 0 && t % 44 === 0 ? [...keys, 'v'] : keys,
        aim: hero.pos.clone().addScaledVector(forward, 8), m0: false };
      await lab.step(1, () => input);
      const delta = hero.facing - yaw;
      turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) * degrees);
      across = Math.max(across, Math.abs(hero.pos.clone().sub(start).dot(left)));
      if (viewSettled() && t >= 0) views.add(viewMode());
      // First person draws the weapon relative to the eyes. Compare the
      // world-space body on approach and from the first visible frame back.
      if (!running && !hero.eyes) {
        boots.forEach((b, i) => { slide = Math.max(slide, b.getWorldPosition(new Vec3()).distanceTo(planted[i])); });
        shift = Math.max(shift, j.neck.getWorldPosition(new Vec3()).distanceTo(neck));
        gripShift = Math.max(gripShift, j.handR.getWorldPosition(new Vec3()).distanceTo(grip));
        if (take.trace && (t < 0 || t % 5 === 0 || t === 44)) {
          const gaps = boots.map((b, i) => fmt(100 * b.getWorldPosition(new Vec3()).distanceTo(planted[i])));
          lines.push(`${name} ${t} boots ${gaps}, grip ${fmt(gripShift * 100)}, neck ${fmt(shift * 100)}`);
        }
      }
      if (!take.measure && t % 2 === 0) {
        controls.read(t + 12, input, lab, false);
        moments.push(capture(lab, moments.length, controls, true, 0.87));
      }
    }
    const along = hero.pos.clone().sub(start).dot(forward);
    lines.push(`${name}: ${[...views]} turn ${fmt(turn)} deg, travel ${fmt(along)} m, lateral ${fmt(across * 100)} cm, `
      + `standing boot ${fmt(slide * 100)} cm, grip ${fmt(gripShift * 100)} cm and neck ${fmt(shift * 100)} cm`);
    if (views.size !== 3 || viewMode() !== 'third' || turn > 1 || across > 0.02 ||
      (running ? along < 12 : Math.abs(along) > 0.02 || slide > 0.015 || shift > 0.05 || gripShift > 0.09)) {
      problems.push(name + ': changed with view');
    }
  }
  return { text: lines.join('\n'), moments, problems };
}

/** Film two S bends and approach the fountain on foot at a walk and at a run. */
export async function runApproach(lab: Lab, take: RunTake): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await lab.showOn({ width: 960, height: 540, ratio: 1 });
  const gear = runKit(lab);
  await lab.setup({ ...gear, wear: [], view: 'third', tune: take.tune });
  const lane = clearLane([-14, 14], 0, { long: 19, wide: 6 });
  const controls = new CleaveInputs(gear.weapon, false, true);
  let course = '';
  const outside = new Map<string, { joint: Breach; at: string }>();
  const step = async (tick: number, keys: string[], film = true) => {
    const hero = lab.player;
    const input = { keys, aim: hero.pos.clone().addScaledVector(waysOf(hero.facing).forward, 8), m0: false };
    await lab.step(1, () => input);
    const j = hero.model.joints!;
    for (const joint of breaches(measureBody(j, { L: drawnHand(j.handL), R: drawnHand(j.handR) }), 5)) {
      if (joint.by <= (outside.get(course)?.joint.by ?? 0)) continue;
      const hip = j.hips.getWorldPosition(new Vec3());
      const at = `frame ${tick}, speed ${fmt(hero.vel.length())}, hip ${fmt(hip.y * 100)} cm`;
      outside.set(course, { joint, at });
    }
    if (film && !take.measure && tick % 2 === 0) {
      controls.read(tick, input, lab, false);
      moments.push(capture(lab, moments.length, controls, true, 0.87));
    }
  };

  // The same left and right bends, approached at two speeds. Read the actual path as well
  // as the actor's facing. He can turn on a planted foot without travelling in a circle.
  const runner = lab.player;
  const pace = runner.stats.moveSpeed;
  try {
    for (const speed of take.sample ? [pace] : [pace / 2, pace]) {
      course = 'S at ' + fmt(speed);
      runner.stats.moveSpeed = speed;
      runner.place(new Vec3(lane.at[0], 0, lane.at[1]), lane.facing);
      turnBy(lane.facing - Math.PI - cameraYaw());
      settleCamera(runner.pos);
      await lab.step(45);
      const j = runner.model.joints!;
      let most = 0, at = 0, rate = 0, left = 0, right = 0, last = lane.facing;
      for (let t = 0; t < 252; t++) {
        const before = runner.pos.clone();
        await step(t, t < 62 ? ['w'] : t < 98 ? ['w', 'a'] : t < 146 ? ['w', 'd'] : t < 180 ? ['w'] : []);
        const delta = runner.pos.clone().sub(before);
        const angle = Math.atan2(delta.x, delta.z);
        const turn = Math.atan2(Math.sin(angle - last), Math.cos(angle - last)) * 60;
        last = angle;
        if (t < 62 || t >= 180) continue;
        const trunk = j.neck.getWorldPosition(new Vec3()).sub(j.hips.getWorldPosition(new Vec3()));
        const bank = Math.atan2(trunk.dot(waysOf(runner.facing).left), trunk.y) * degrees;
        left = Math.max(left, turn);
        right = Math.min(right, turn);
        if (Math.abs(bank) > most) {
          most = Math.abs(bank);
          at = delta.length() * 60;
          rate = turn;
        }
      }
      lines.push(`S at ${fmt(speed)} m/s: peak bank ${fmt(most)} deg at ${fmt(at)} m/s, `
        + `path turning ${fmt(rate * degrees)} deg/s`);
      if (left < 0.5 || right > -0.5 || at < speed * 0.4) problems.push('missed an S bend');
      if (most > (speed === pace ? 11 : 5)) problems.push(course + ': excessive bank');
    }
  } finally { runner.stats.moveSpeed = pace; }

  await standAt(lab, { biome: G.arena.biome, view: 'third', village: true, hour: 12, at: [0, 10] });
  lab.wield({ ...gear, wear: [] });
  const hero = lab.player, j = hero.model.joints!, hand = hero.model.hands!.L.vis;
  const fountain = Math.max(...G.arena.obstacles.filter(o => Math.hypot(o.x, o.z) < 0.1).map(o => o.r)) + hero.radius;
  if (!Number.isFinite(fountain) || hero.gear.weapon !== gear.weapon) throw Error('missed fountain or weapon');
  const full = hero.stats.moveSpeed;
  try {
    for (const name of take.sample && !take.stairs ? ['run', 'wall'] : ['walk', 'run', 'wall']) {
      const walking = name === 'walk', wall = name === 'wall';
      const wallZ = (HALL.columnZ[0] + HALL.columnZ[1]) / 2;
      const clearance = () => wall ? TERRACE.x + HALL.inHalf - hero.radius - hero.pos.x
        : Math.hypot(hero.pos.x, hero.pos.z) - fountain;
      course = name;
      hero.stats.moveSpeed = walking ? 2 : full;
      if (wall) hero.place(new Vec3(TERRACE.x - 3, TERRACE.high, wallZ), Math.PI / 2);
      else hero.place(new Vec3(0, 0, fountain + (walking ? 3.4 : 8)), Math.PI);
      turnBy((wall ? 0 : Math.PI / 2) - cameraYaw());
      settleCamera(hero.pos);
      await lab.step(60);
      let last = 0, loss = 0, peak = 0, end = 0, least = 90, palm = 1, samples = 0;
      let still = 0, exit = 0, pitch = 0, snap = 0, neckJump = 0, footJump = 0;
      const tracked = [j.neck, j.ankleL, j.ankleR, j.handL];
      const prev = tracked.map(() => new Vec3()), travel = tracked.map(() => new Vec3());
      const speeds: string[] = [];
      for (let t = 0; t < 294; t++) {
        const before = hero.pos.clone();
        const keys = t < 24 ? [] : t < 216 ? ['d'] : t < 250 ? wall ? ['w', 'd'] : ['w'] : [];
        await step(t, keys, !(take.sample && take.stairs && wall));
        const speed = hero.pos.distanceTo(before) * 60;
        if (t < 216) {
          const { forward, left } = waysOf(hero.facing);
          const neck = j.neck.getWorldPosition(new Vec3());
          const trunk = neck.sub(j.hips.getWorldPosition(new Vec3()));
          const tilt = Math.atan2(trunk.dot(forward), trunk.y) * degrees;
          least = Math.min(least, tilt);
          const changes = tracked.map((node, i) => {
            const p = node.getWorldPosition(new Vec3());
            const d = p.clone().sub(prev[i]);
            const change = d.distanceTo(travel[i]) * 100;
            prev[i].copy(p);
            travel[i].copy(d);
            return change;
          });
          if (peak > hero.stats.moveSpeed * 0.85 && speed < 1.2 && clearance() < 0.4) {
            snap = Math.max(snap, Math.abs(tilt - pitch));
            neckJump = Math.max(neckJump, changes[0]);
            footJump = Math.max(footJump, changes[1], changes[2]);
            if (take.trace && (last > 0.01 || Math.max(...changes) > 0.35 || t % 12 === 0)) {
              lines.push([name, t, speed.toFixed(3), clearance().toFixed(3), fmt(tilt),
                ...changes.map(c => c.toFixed(2)), ...prev.map(p => fmt(100 * p.y))].join(' '));
            }
          }
          pitch = tilt;
          if (speed < 2.5) {
            const inward = new Vec3(0, 0, -1).transformDirection(hand.matrixWorld).dot(left.negate());
            if (t < 24) still += inward / 24;
            if (speed > 0.4) {
              palm = Math.min(palm, inward);
              samples++;
            }
          }
          peak = Math.max(peak, speed);
          loss = Math.max(loss, last - speed);
          last = speed;
          if (t % 12 === 0) speeds.push(fmt(speed));
          end = clearance();
        } else if (t === 249) exit = wall ? wallZ - hero.pos.z : Math.abs(hero.pos.x);
      }
      lines.push(`${name} final pitch step ${snap.toFixed(2)} deg, neck ${neckJump.toFixed(2)}, `
        + `foot ${footJump.toFixed(2)} cm/frame²`);
      lines.push(`${wall ? 'hall wall' : name + ' to fountain'}: peak ${fmt(peak)}, ended ${fmt(last)} m/s, `
        + `biggest speed drop ${loss.toFixed(2)} m/s/frame, clearance ${fmt(end * 100)} cm, `
        + `lean at least ${fmt(least)} deg, free palm inward idle ${still.toFixed(2)} moving ${palm.toFixed(2)}, `
        + `side exit ${fmt(exit)} m; speed every 0.2 s ${speeds.join(' ')}`);
      if (peak < hero.stats.moveSpeed * 0.85 || Math.abs(end) > 0.12 || last > 0.1) {
        problems.push(name + ': missed stop');
      }
      if (loss > 0.4 || least < 0) problems.push(name + ': abrupt or backward stop');
      if (snap > 1 || neckJump > 1.5 || footJump > 4) problems.push(name + ': jolt at the last step');
      if (gear.weapon === 'Greataxe' && (still < 0.8 || palm < 0.55 || samples < 6)) {
        problems.push(name + ': free palm');
      }
      if (exit < 0.45) problems.push(name + ': stuck on turning away');
    }
  } finally { hero.stats.moveSpeed = full; }
  for (const [name, { joint, at }] of outside) {
    problems.push(`${name}: ${joint.name} ${fmt(joint.value)} deg at ${at}`);
  }
  return { text: lines.join('\n'), moments, problems };
}
