// One LMB press. Render all three cameras off exactly the same tick.
// Each output speed can be encoded from the same take.
import { cleaveContacts } from '../../../src/combat/skills/cleave';
import { cameraYaw, setZoom, settleCamera, turnBy } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { time } from '../../../src/dev/index';
import { syncCrowdUnder } from '../../../src/engine/crowd';
import { nearestLink, silhouette } from '../../../src/entities/models/cleaveBody';
import { bindKnown } from './cast';
import type { CleaveOptions } from './cleave';
import { aimInView, CleaveInputs } from './cleaveInputs';
import { capture } from './cleaveShowcase';
import { AnatomyReview } from './cleaveAnatomy';
import type { Lab, Pictured, Report } from './lab';
import { clearLane, waysOf } from './lanes';
import { Vec3 } from './sceneApi';

export async function study(lab: Lab, options: CleaveOptions): Promise<Report> {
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
  foe.rooted = foe.cd = 10; // Hold the mark, keep the rig and hit response live.
  await lab.until(() => !foe.spawning, 180, 'no Brute');
  if (!foe.hasRig || !foe.model.joints) throw Error('missing Brute rig');
  const joints = foe.model.joints;
  // Both actors stay on their marks. Keep the input strip under
  // their boots and leave the raised hand visible at full zoom.
  const controls = ['Game', 'Side', 'Front'].map(view => new CleaveInputs('Sword  /  ' + view, false, true));
  const focus = base.clone().addScaledVector(forward, 1);
  focus.y = hero.obj.position.y + 1.05;
  const eye = (x: number, y: number, z: number) => focus.clone().addScaledVector(left, x)
    .addScaledVector(forward, z).add(new Vec3(0, y, 0));
  const cameras = [eye(0, 0, 0), eye(-5.95, 1.24, -0.35), eye(-3.3, 2.6, -4.55)];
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
  for (let i = 0; i < 84 * factor; i++) {
    const t = i / factor;
    const aim = aimInView(hero.pos, foe.pos.clone().addScaledVector(left, Math.max(0, 1 - t / 10) * 0.57));
    const input = { aim, keys: [], m0: t >= 12 && t < 17 };
    const life = foe.life;
    await lab.step(1, () => input);
    const c = hero.casting, paid = life > foe.life;
    anatomy.sample(lab, [foe], i, factor);
    if (c && c !== last) casts++;
    last = c;
    syncCrowdUnder(foe.model.root);
    const here = joints.root.worldToLocal(joints.head.getWorldPosition(new Vec3()));
    if (t < 12) head = here;
    if (head && hits) yieldCm = Math.max(yieldCm, cm(here.distanceTo(head)));
    move = Math.max(move, hero.pos.distanceTo(base), foe.pos.distanceTo(start));
    const grip = lab.model.carried![0];
    const wrist = grip.getWorldPosition(new Vec3()), tip = grip.localToWorld(new Vec3(0, 1.12, 0));
    const edge = grip.localToWorld(new Vec3(0, 0.13, 0));
    let gap = Infinity, part = '';
    for (const link of silhouette(joints)) {
      if (i === factor * 12) rows.push(link.name + ' ' + xyz(link.a) + ' ' + xyz(link.b) + ' r' + cm(link.r));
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
    controls.forEach(hud => hud.read(t, input, lab, paid));
    if (options.metrics || i % (options.pictures ? 3 * factor : factor === 4 ? 2 : 1)) continue;
    const views = cameras.map((camera, n) =>
      capture(lab, camera, n === 1 ? sideFocus : focus, moments.length, controls[n], n === 0, true));
    moments.push({ ...views[0], tiles: views.map(v => v.tiles[0]) });
  }
  anatomy.report(rows, problems, options.canary, true);
  if (casts !== 1 || hits !== 1 || hero.casting) problems.push('expected one completed attack and one paid contact');
  if (move > 0.02) problems.push('actors moved off the marks');
  if (depth > 0.015) problems.push('visible overlap');
  if (longest / hz < 0.05) problems.push('contact shorter than 50ms');
  if (yieldCm < 4) problems.push('no visible response');
  const summary = 'Study ' + hz + ' Hz, ' + casts + ' cast, ' + hits + ' hit, damage ' + damage.toFixed(2)
    + ', longest posed contact ' + Math.round(longest * 1000 / hz) + 'ms, depth ' + cm(depth) + 'cm, travel '
    + cm(move) + 'cm, head response ' + yieldCm + 'cm, Brute ' + cm(foe.radius) + '/' + cm(foe.height) + 'cm';
  return { text: [summary, ...rows].join('\n'), moments, problems };
}
