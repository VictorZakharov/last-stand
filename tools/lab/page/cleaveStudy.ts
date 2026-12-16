// Tap to draw, then tap once to attack. Render the views off the same tick.
// Each output speed can be encoded from the same take.
import { cleaveContacts } from '../../../src/combat/skills/cleave';
import { cameraYaw, setZoom, settleCamera, turnBy } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { SWORD_CARRY } from '../../../src/data/sword';
import { jointLoad, payloadOf } from '../../../src/entities/models/armLoad';
import { time } from '../../../src/dev/index';
import { G } from '../../../src/state';
import { syncCrowdUnder } from '../../../src/engine/crowd';
import { nearestLink, silhouette } from '../../../src/entities/models/cleaveBody';
import { bindKnown } from './cast';
import type { CleaveOptions } from './cleave';
import { aimInView, CleaveInputs } from './cleaveInputs';
import { capture } from './cleaveShowcase';
import { AnatomyReview } from './cleaveAnatomy';
import { BeltReview } from './cleaveBelt';
import type { Lab, Pictured, Report } from './lab';
import { clearLane, waysOf } from './lanes';
import { Vec3 } from './sceneApi';

interface ReleasePose {
  axis: Vec3;
  hand: number;
  point: number;
  depth: number;
  near: boolean;
}

// Compare the world-space orientation actually drawn with the direct
// rotation between entry and exit. A prop can stay perfectly rigid and
// still double back midway, with the correct final pose and hit.
function reportArc(poses: ReleasePose[], rows: string[], problems: string[], canary: boolean) {
  const axes = poses.map(p => p.axis);
  if (axes.length < 7) { problems.push('missing Sword release poses'); return; }
  const degrees = 180 / Math.PI;
  const span = axes[0].angleTo(axes.at(-1)!) * degrees;
  const detour = (path: Vec3[]) => {
    let angle = 0;
    for (let i = 1; i < path.length; i++) angle += path[i - 1].angleTo(path[i]);
    return Math.max(0, angle * degrees - span);
  };
  const excess = detour(axes);
  rows.push('Arc ' + axes.length + ' poses, ' + span.toFixed(1) + ' degrees, excess rotation ' + excess.toFixed(2) + ' degrees');
  if (!(span > 55 && excess < 6)) problems.push('Sword stalled or changed course during release');
  // A straight reach with a prop can still have a perfect arc score.
  // Measure the sideways travel contributed by rotation and the largest
  // pullback before the hand leaves the contact zone.
  const first = poses[0], last = poses.at(-1)!;
  const hand = last.hand - first.hand, point = last.point - first.point;
  const pullback = (depths: number[]) => {
    let peak = -Infinity, loss = 0;
    for (const z of depths) { peak = Math.max(peak, z); loss = Math.max(loss, peak - z); }
    return loss;
  };
  const depths = poses.filter(p => p.near).map(p => p.depth);
  const sweeps = (width: number, path: number[]) => width - hand > 1.35 && path.length >= 4 && pullback(path) < 0.1;
  rows.push('Sweep across the target, tip ' + Math.round(point * 100) + 'cm, grip ' + Math.round(hand * 100)
    + 'cm, grip pullback ' + Math.round(pullback(depths) * 100) + 'cm');
  if (!sweeps(point, depths)) problems.push('Sword follows a forward jab or doubles back at contact');
  if (canary) {
    if (sweeps(hand, depths) || sweeps(point, [0.52, 0.37, 0.33, 0.42, 0.53])) problems.push('missed the old double reach');
    const bent = axes.slice();
    bent[Math.floor(axes.length * 0.6)] = axes[1];
    if (detour(bent) < 6) problems.push('missed a reversal with unchanged endpoints');
  }
}

const tapFrames = 264, walkFrames = 213, holdFrames = 78;
// The slow recording ends with the first exchange. The other input
// checks still run, but they have no video frames to accompany.
export const studyFrames = (quarter = false) => tapFrames + (quarter ? 0 : walkFrames + holdFrames);

export async function study(lab: Lab, options: CleaveOptions, advance: (frame: number) => Promise<void>): Promise<Report> {
  const factor = options.quarter ? 4 : 1, hz = 60 * factor;
  await lab.showOn({ width: 1280, height: 720, ratio: 1 });
  await lab.setup({ gear: 'oneHanded', weapon: 'Sword', wear: ['chest', 'hands'], rarity: 'legendary' });
  const lane = clearLane([12, 14], 0, { long: 15, wide: 5 });
  const { forward, left } = waysOf(lane.facing);
  const base = new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(forward, 5);
  const hero = lab.player;
  if (hero.weaponStyle !== 'oneHanded' || hero.gear.weapon !== 'Sword' || hero.gear.offWeapon) throw Error('expected one Sword');
  hero.place(base, lane.facing);
  // Orbit to the sword side. From the other shoulder the resting arm
  // and the entire lowered prop disappear behind the tunic.
  turnBy(lane.facing - 2.15 - cameraYaw());
  setZoom(CAMERA.minZoom);
  settleCamera(hero.pos);
  bindKnown('cleave');
  const foe = lab.spawnFoe('brute', base.clone().addScaledVector(forward, 2.06), { facing: lane.facing + Math.PI });
  foe.rooted = foe.cd = 20; // Hold the mark, keep the rig and hit response live.
  await lab.until(() => !foe.spawning, 180, 'no Brute');
  if (!foe.hasRig || !foe.model.joints) throw Error('missing Brute rig');
  const joints = foe.model.joints;
  // Both actors stay on their marks. Keep the input strip under
  // their boots and leave the raised hand visible at full zoom.
  const controls = ['Game', 'Side', 'Front'].map(view => new CleaveInputs('Sword  /  ' + view, options.quarter && options.gameview, true));
  const focus = base.clone().addScaledVector(forward, 1);
  focus.y = hero.obj.position.y + 1.05;
  const eye = (x: number, y: number, z: number) => focus.clone().addScaledVector(left, x)
    .addScaledVector(forward, z).add(new Vec3(0, y, 0));
  const cameras = [eye(0, 0, 0), eye(-5.95, 1.24, -0.35),
    options.pictures ? eye(2.2, 1.1, 0.57) : eye(-3.3, 2.6, -4.55)];
  const beltFocus = focus.clone().addScaledVector(forward, -1).add(new Vec3(0, 0.2, 0));
  const sideFocus = focus.clone().add(new Vec3(0, 0.12, 0));
  const moments: Pictured[] = [], problems: string[] = [], rows: string[] = [];
  const cm = (n: number) => Math.round(n * 100);
  const xyz = (p: Vec3) => {
    const v = p.clone().sub(base);
    return [v.dot(left), p.y - hero.obj.position.y, v.dot(forward)].map(cm).join('/');
  };
  const start = foe.pos.clone(), anatomy = new AnatomyReview();
  let hits = 0, casts = 0, duration = 0, longest = 0, depth = 0, move = 0, yieldCm = 0;
  let last = hero.casting, damage = 0;
  const at = new Vec3(), on = new Vec3();
  let head: Vec3 | undefined;
  time.scale = 1 / factor;
  let idleFrames = 0, worstLoad = 0, lower = Infinity, reach = 0, floor = Infinity;
  let returned = false, maxSlip = 0, handOff = 0;
  const profile = payloadOf('Sword');
  const tube = lab.model.carried?.find(node => node.name === 'Sword scabbard');
  if (!tube || !hero.sword) throw Error('missing single Sword or scabbard');
  const belt = new BeltReview(lab, tube);
  const release: ReleasePose[] = [], exit: number[] = [];
  for (let i = 0; i < tapFrames * factor; i++) {
    await advance(i);
    const t = i / factor - 48;
    const aim = aimInView(hero.pos, foe.pos.clone().addScaledVector(left, Math.max(0, 1 - Math.max(0, t) / 10) * 0.57));
    const input = { aim, keys: [], m0: (t >= -39 && t < -34) || (t >= 12 && t < 17) };
    const life = foe.life;
    await lab.step(1, () => input);
    const c = hero.casting, paid = life > foe.life;
    anatomy.sample(lab, [foe], i, factor);
    belt.sample(lab, i / factor, 'still');
    if (c && c !== last) {
      casts++;
      if (t < 12 || hero.sword.drawn < 1) problems.push('draw tap started an attack');
    }
    last = c;
    syncCrowdUnder(foe.model.root);
    const here = joints.root.worldToLocal(joints.head.getWorldPosition(new Vec3()));
    if (t < 12) head = here;
    if (head && hits) yieldCm = Math.max(yieldCm, cm(here.distanceTo(head)));
    move = Math.max(move, hero.pos.distanceTo(base), foe.pos.distanceTo(start));
    const grip = lab.model.carried![0];
    const wrist = grip.getWorldPosition(new Vec3()), tip = grip.localToWorld(new Vec3(0, 1.12, 0));
    const edge = grip.localToWorld(new Vec3(0, 0.13, 0));
    if (c && c.t >= c.fireAt * 0.70 && c.t <= c.fireAt + (c.dur - c.fireAt) * 0.5) {
      release.push({ axis: tip.clone().sub(wrist).normalize(), hand: wrist.dot(left), point: tip.dot(left),
        depth: wrist.dot(forward), near: c.t >= c.fireAt * 0.82 && c.t <= c.fireAt + (c.dur - c.fireAt) * 0.2 });
    }
    // At this game angle the whole exit once hid behind the Warrior.
    // Project both joints too, so the proxy follows the turning torso.
    if (c && c.t >= c.fireAt + (c.dur - c.fireAt) * 0.5) {
      const x = (p: Vec3) => p.project(G.camera).x * innerWidth / 2;
      const side = Math.min(x(lab.joints.hips.getWorldPosition(new Vec3())),
        x(lab.joints.shoulderL.getWorldPosition(new Vec3())));
      exit.push(side - x(tip.clone()));
    }
    floor = Math.min(floor, tip.y - hero.obj.position.y);
    if ((t >= 0 && t < 12) || (t >= 60 && t < 145)) {
      idleFrames++;
      const shoulder = lab.joints.shoulderR.getWorldPosition(new Vec3());
      const elbow = lab.joints.elbowR.getWorldPosition(new Vec3());
      const centre = grip.localToWorld(new Vec3(0, profile.balance, 0));
      worstLoad = Math.max(worstLoad, jointLoad(shoulder, centre, profile.mass, wrist, elbow).torque);
      reach = Math.max(reach, Math.hypot(wrist.x - shoulder.x, wrist.z - shoulder.z));
      lower = Math.min(lower, wrist.y - tip.y);
    }
    if (!tube.visible) throw Error('lost scabbard');
    if (hero.sword.drawn === 0 && !hero.sword.walking) {
      maxSlip = Math.max(maxSlip, tube.localToWorld(new Vec3(0, -0.135, 0)).distanceTo(wrist));
      if (t > 195) returned = true;
    }
    if (hero.sword.drawn >= 0.26 && hero.sword.drawn < 0.74) {
      handOff = Math.max(handOff, wrist.distanceTo(lab.joints.handR.getWorldPosition(new Vec3())));
    }
    let gap = Infinity, part = '';
    for (const link of silhouette(joints)) {
      if (t === 12) rows.push(link.name + ' ' + xyz(link.a) + ' ' + xyz(link.b) + ' r' + cm(link.r));
      nearestLink(edge, tip, link, at, on);
      const d = at.distanceTo(on) - link.r - 0.022;
      if (d < gap) { gap = d; part = link.name; }
    }
    duration = c && Math.abs(gap) < 0.065 ? duration + 1 : 0;
    longest = Math.max(longest, duration);
    depth = Math.max(depth, -gap);
    if (paid) {
      hits++;
      damage += life - foe.life;
      const hit = cleaveContacts(hero).find(h => h.foe === foe);
      rows.push('Paid at ' + (1000 * (c?.t ?? 0)).toFixed(1) + 'ms of cast, measured contact '
        + Math.round(1000 * (hit?.duration ?? 0)) + 'ms, travel ' + cm(hit?.slice ?? 0) + ', draw '
        + cm(hit?.draw ?? 0) + 'cm, nearest ' + part + ' ' + cm(gap) + 'cm');
      if (!hit?.posed || !hit.duration || hit.duration < 0.042 || !hit.draw || hit.draw < 0.06 || hit.slice < 0.22) {
        problems.push('no continuous draw on the posed target at damage');
      }
    }
    if (!c && t % 2 === 0) rows.push(t + 'f guard ' + xyz(wrist) + ' tip ' + xyz(tip) + ' ' + part + ' ' + cm(gap));
    if (i % factor === 0 && c) rows.push(t + 'f ' + c.t.toFixed(3) + '/' + c.fireAt.toFixed(3)
      + ' ' + c.motion?.cut + ' shoulder ' + xyz(lab.joints.shoulderR.getWorldPosition(new Vec3()))
      + ' hand ' + xyz(wrist) + ' tip ' + xyz(tip) + ' ' + part + ' ' + cm(gap));
    controls.forEach(hud => hud.read(i / factor, input, lab, paid));
    // The gameplay take includes both taps and the entire wait.
    if (!options.pictures && !options.gameview && (t < 0 || t >= 84)) continue;
    if (options.metrics || i % (options.pictures ? 3 * factor : factor === 4 ? 2 : 1)) continue;
    const views = (options.gameview ? cameras.slice(0, 1) : cameras).map((camera, n) =>
      capture(lab, camera, n === 1 ? sideFocus : n === 2 && options.pictures ? beltFocus : focus,
        moments.length, controls[n], n === 0, options.plain));
    moments.push({ ...views[0], tiles: views.map(v => v.tiles[0]) });
  }
  reportArc(release, rows, problems, options.canary);
  const visibleExit = (pixels: number[]) => {
    let outside = 0, longest = 0;
    for (const d of pixels) {
      outside = d >= 36 ? outside + 1 : 0;
      longest = Math.max(longest, outside);
    }
    return longest / hz;
  };
  const visible = visibleExit(exit);
  rows.push('Exit past the torso ' + Math.round(Math.max(0, ...exit)) + 'px, held clear ' + Math.round(1000 * visible) + 'ms');
  if (visible < 0.032) problems.push('Sword disappears behind the torso during the exit');
  if (options.canary && visibleExit([-6, 53, 4, -6, 41]) >= 0.032) problems.push('accepted a one-frame exit');
  anatomy.report(rows, problems, options.canary, true);
  rows.push('Rest ' + idleFrames + ' frames, shoulder load ' + worstLoad.toFixed(1) + ' Nm, hand offset '
    + cm(reach) + 'cm, tip below hand ' + cm(lower) + 'cm, floor ' + cm(floor) + 'cm, seated slip '
    + cm(maxSlip) + 'cm, wrist to grip ' + cm(handOff) + 'cm');
  const rested = (offset: number, drop: number) => offset < 0.24 && drop > 0.4;
  if (!idleFrames || !rested(reach, lower)) problems.push('lone Sword held out at rest');
  if (options.canary && (rested(0.57, lower) || rested(reach, -1.1))) problems.push('missed the old raised guard');
  if (!returned || maxSlip > 0.01) problems.push('Sword did not return to the belt');
  if (floor < -0.01) problems.push('tip below the ground');
  if (casts !== 1 || hits !== 1 || hero.casting) problems.push('expected one completed attack and one paid contact');
  if (move > 0.02) problems.push('actors moved off the marks');
  if (depth > 0.015) problems.push('visible overlap');
  if (longest / hz < 0.05) problems.push('contact shorter than 50ms');
  if (yieldCm < 4) problems.push('no visible response');
  // Check the actual input and travel paths too. Keep the high-rate film
  // on one mark. The regular gameplay film follows the two taps with
  // a moving draw in the next lane and a single uninterrupted hold.
  if (options.metrics || options.gameview) {
    hero.place(base.clone().addScaledVector(forward, -4).addScaledVector(left, -2.8), lane.facing);
    turnBy(lane.facing - 0.75 * Math.PI - cameraYaw());
    settleCamera(hero.pos);
    const gait = new CleaveInputs('Sword  /  Run', false, true);
    let before = 0, walk = 0, after = 0, runningAt = -1, swinging = false, clearance = Infinity;
    const down = 42, resume = down + SWORD_CARRY.idle * 60;
    for (let i = 0; i < walkFrames * factor; i++) {
      if (!options.quarter) await advance(tapFrames + i);
      const t = i / factor;
      const aim = aimInView(hero.pos, hero.pos.clone().addScaledVector(forward, 1.5));
      const input = { aim, keys: ['w', 'd'], m0: t >= down && t < down + 5 };
      await lab.step(1, () => input);
      belt.sample(lab, t, 'moving');
      const speed = hero.vel.length() / hero.stats.moveSpeed;
      if (t < down) before = Math.max(before, speed);
      else if (t < resume) walk = Math.max(walk, speed);
      else after = Math.max(after, speed);
      if (t >= down && !hero.sword.walking && runningAt < 0) runningAt = t;
      if (hero.casting) swinging = true;
      const tip = lab.model.carried![0].localToWorld(new Vec3(0, 1.12, 0));
      clearance = Math.min(clearance, tip.y - hero.obj.position.y);
      gait.read(t, input, lab, false);
      if (!options.metrics && !options.quarter) moments.push(capture(lab, cameras[0], focus, moments.length, gait, true, options.plain));
    }
    const walked = (speed: number) => Math.abs(speed - SWORD_CARRY.walk) < 0.01;
    if (before < 0.95 || !walked(walk) || after < 0.95 || Math.abs(runningAt - resume) > 1 / factor) {
      problems.push('expected run, immediate walk, then run at the two-second timeout');
    }
    if (options.canary && walked(1)) problems.push('missed full speed with the Sword out');
    if (swinging || hero.sword.drawn !== 0) problems.push('moving tap attacked or failed to sheathe');
    if (clearance < -0.01) problems.push('tip below the ground on the move');
    hero.place(base, lane.facing);
    turnBy(lane.facing - 2.15 - cameraYaw());
    settleCamera(hero.pos);
    const hold = new CleaveInputs('Sword  /  Hold', false, true);
    let castAt = -1, yaw = 0, away = 0, holdHits = 0;
    for (let i = 0; i < holdFrames * factor; i++) {
      if (!options.quarter) await advance(tapFrames + walkFrames + i);
      const t = i / factor;
      // Drag across the hero during the release. A late pointer change
      // used to throw away the plan and swivel toward empty space.
      const u = Math.max(0, Math.min(1, (t - 48) / 3, (66 - t) / 3));
      const dest = foe.pos.clone().addScaledVector(forward, -3.35 * u).addScaledVector(left, 1.1 * u);
      const input = { aim: aimInView(hero.pos, dest), keys: [], m0: t >= 12 && t < 47 };
      const life = foe.life;
      await lab.step(1, () => input);
      belt.sample(lab, t, 'hold');
      if (life > foe.life) holdHits++;
      if (t >= 48 && t <= 58 && hero.casting) {
        if (hero.aim.clone().sub(hero.pos).dot(forward) < -0.1) away++;
        const turn = hero.facing - lane.facing;
        yaw = Math.max(yaw, Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))));
      }
      if (hero.casting && castAt < 0) castAt = t - 12;
      hold.read(t, input, lab, life > foe.life);
      if (!options.metrics && !options.quarter) moments.push(capture(lab, cameras[0], focus, moments.length, hold, true, options.plain));
    }
    rows.push('Late aim behind for ' + away + ' ticks, heading change ' + (yaw * 180 / Math.PI).toFixed(1) + ' degrees, hits ' + holdHits);
    if (away < 5 * factor || yaw > 0.04 || holdHits !== 1) problems.push('late pointer change lost the opening cut');
    if (castAt < SWORD_CARRY.draw * 60 || castAt > SWORD_CARRY.draw * 60 + 1 / factor) {
      problems.push('holding from the belt did not start a cast as soon as drawn');
    }
    rows.push('Travel ' + [before, walk, after].map(v => Math.round(v * 100) + '%').join(' / ')
      + ', run resumed at ' + ((runningAt - down) / 60).toFixed(3) + 's, floor ' + cm(clearance)
      + 'cm, held cast after ' + (castAt / 60).toFixed(3) + 's');
  }
  belt.report(rows, problems, options.canary);
  const summary = 'Study ' + hz + ' Hz, ' + casts + ' cast, ' + hits + ' hit, damage ' + damage.toFixed(2)
    + ', longest posed contact ' + Math.round(longest * 1000 / hz) + 'ms, depth ' + cm(depth) + 'cm, travel '
    + cm(move) + 'cm, head response ' + yieldCm + 'cm, Brute ' + cm(foe.radius) + '/' + cm(foe.height) + 'cm';
  return { text: [summary, ...rows].join('\n'), moments, problems };
}
