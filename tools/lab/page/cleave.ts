// Aim at one dummy for the overhead. Turn a quarter turn toward the next for a sweep across both.
import type { Lab, Pictured, Report } from './lab';
import type { HeldStyle } from '../../../src/types';
import type { LegIK } from '../../../src/entities/models/ik';
import { breaches, measureBody } from '../../../src/entities/models/anatomy';
import { shapesOf, solePoints } from './soles';
import { slipOf } from './feet';
import { measureTurns, strikingParts, checkContact } from './cleaveTurns';
import { clearLane, laneClear, waysOf } from './lanes';
import { bindKnown } from './cast';
import { cleaveContacts } from '../../../src/combat/skills/cleave';
import { Vec3 } from './sceneApi';
import { fitsOffhand, makeItem } from '../../../src/loot/items';

/** Which weapons to try, whether to picture the strikes and whether to check the verdict. */
export interface CleaveOptions {
  styles: HeldStyle[];
  weapon?: string;
  pictures: boolean;
  sequence: boolean;
  showcase: boolean;
  metrics?: boolean;
  links: boolean;
  quarter: boolean;
  physics?: boolean;
  legacy?: boolean;
  encounter?: 'corner' | 'miss' | 'brute' | 'husk' | 'study';
  gameview?: boolean;
  plain?: boolean;
  receive?: boolean;
  film: boolean;
  motion: boolean;
  turns: boolean;
  canary: boolean;
}

const SPACE = { long: 8, wide: 3 };
const LIMIT = 180;

interface Blow {
  dummy: number;
  form?: number;
  touched: boolean;
  damage: number;
  frame: number;
}

export async function stand(lab: Lab, gear: HeldStyle, far = false, weapon?: string, spacing = 2.1, reverse = false, empty = false) {
  await lab.setup({ gear, weapon, yaw: 0 });
  const long = spacing > SPACE.wide, space = long ? { long: spacing + 4, wide: 3 } : SPACE;
  const lane = clearLane([12, 15], 0, space);
  if (!laneClear(lane.at, lane.facing, space)) throw new Error('lab: no room for the three dummies');
  const yaw = lane.facing - (reverse ? Math.PI : long ? Math.PI / 2 : 0);
  const forward = new Vec3(Math.sin(yaw), 0, Math.cos(yaw));
  const side = new Vec3(forward.z, 0, -forward.x);
  const start = new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(long && !reverse ? side : forward, reverse ? -3 : long ? 3 : 2);
  const hero = lab.player;
  hero.place(start, yaw);
  bindKnown('cleave');
  const ahead = start.clone().addScaledVector(forward, far ? 4.6 : 2.1);
  const across = start.clone().addScaledVector(reverse ? forward : side, reverse ? -spacing : spacing);
  const behind = start.clone().addScaledVector(side, -2.1);
  const foes = (empty ? [] : spacing ? [ahead, across, behind] : [ahead]).map(point => lab.spawnFoe('dummy', point.clone()));
  await lab.until(() => foes.every(foe => !foe.spawning), LIMIT, 'dummies never rose');
  await lab.step(12, () => ({ aim: ahead }));
  hero.stats.crit = 0;
  hero.stats.energyRegen = 0;
  hero.energy = 0;
  const blows: Blow[] = [];
  let frame = 0;
  foes.forEach((foe, dummy) => {
    const take = foe.takeDamage.bind(foe);
    foe.takeDamage = (amount, info) => {
      const damage = take(amount, info);
      const touched = cleaveContacts(hero).some(contact => contact.foe === foe);
      blows.push({ dummy, damage, frame, form: hero.casting?.form, touched });
      return damage;
    };
  });
  const hips: string[] = [];
  const passes: string[] = [];
  let last = hero.casting;
  let closest = Infinity;
  async function step(aim: Vec3, m0: boolean, keys: string[] = []) {
    frame++;
    await lab.step(1, () => ({ aim, m0, keys }));
    const cast = hero.casting;
    if (cast && hero.gear.weapon === 'Mace' && foes[0] && cast.t >= cast.fireAt - 0.08) {
      const centre = lab.model.swung?.[0]?.to.parent?.localToWorld(new Vec3(0, 0.65, 0));
      if (centre) closest = Math.min(closest, Math.hypot(centre.x - ahead.x, centre.z - ahead.z) - foes[0].radius);
    }
    if (cast?.fired && cast !== last) {
      const dir = ahead.clone().sub(hero.pos);
      const heading = Math.atan2(dir.x, dir.z) - hero.facing;
      passes.push(cast.motion?.cut + ' ' + dir.length().toFixed(2) + ' m, '
        + Math.round(Math.atan2(Math.sin(heading), Math.cos(heading)) * 180 / Math.PI) + '° off, tip '
        + (lab.model.tip!.getWorldPosition(new Vec3()).y - hero.obj.position.y).toFixed(2) + ' m'
        + (Number.isFinite(closest) ? ', centre ' + Math.round(100 * closest) + 'cm' : ''));
      last = cast;
    }
    if (!cast || cast.fired) closest = Infinity;
    const hip = breaches(measureBody(lab.joints), 0.1).find(b => b.name.startsWith('hip'));
    if (hip) {
      const legs = lab.model.root.userData.legs as LegIK;
      const angles = legs.feet.map(f => f.state + ' ' + Math.round((f.yaw - hero.facing) * 180 / Math.PI));
      hips.push(frame + 'f ' + hip.name + ' ' + hip.value.toFixed(1) + '°, feet ' + angles.join('/'));
    }
  }
  return { hero, ahead, across, start, forward, blows, step, hips, passes };
}

type Stand = Awaited<ReturnType<typeof stand>>;

async function chain(lab: Lab, scene: Stand, turn: boolean, drop: boolean, pictures?: Pictured[], canary = false) {
  const parts = [], contacts = [];
  const { hero, ahead, across, blows, step } = scene;
  const name = hero.weaponStyle + ' ' + hero.gear.weapon + (turn ? ' turn' : ' straight');
  const last = hero.pos.clone(), steps: number[] = [];
  let width = 0, opened = 0, crossed = 0;
  const pair = hero.weaponStyle === 'dual' && !turn && !drop;
  const maul = hero.gear.weapon === 'Maul' && !turn && !drop;
  const path: string[] = [];
  const track: Vec3[] = [], off: Vec3[] = [], loose: number[] = [];
  let tapped = false;
  for (let frame = 0; frame < LIMIT; frame++) {
    const cast = hero.casting;
    const ready = cast && cast.dur - cast.t < 0.1;
    const tap = turn && !!ready && !tapped && blows.length < 3;
    if (tap) tapped = true;
    if (!ready) tapped = false;
    const before = blows.length;
    const aim = turn && before >= 2 ? across : ahead;
    await step(aim, turn ? frame === 0 || tap : before < 3);
    const current = hero.casting;
    if (current?.motion && (turn ? current.form === 3 : !drop && Math.abs(current.t - current.fireAt) < 0.066)) {
      const part = strikingParts(lab)[hero.weaponStyle === 'dual' && current.motion.side === -1 ? 1 : 0];
      if (part) {
        const tip = part.tip.add(hero.obj.position).sub(ahead);
        const cm = (n: number) => Math.round(100 * n);
        const point = [tip.dot(scene.forward), tip.dot(across.clone().sub(scene.start).normalize()), tip.y];
        path.push((frame + 1) + 'f ' + point.map(cm).join('/'));
      }
    }
    if (!turn && !drop) {
      parts.push(strikingParts(lab));
      if (blows.length > before) contacts.push(hero.casting?.motion);
      // model.tip follows the active hand. Track the same two physical
      // edges across the handoff or the gap between swords reads as a jump.
      const [r, l] = lab.model.swung ?? [];
      if (r) track.push(r.to.getWorldPosition(new Vec3()).sub(hero.obj.position));
      if (l) off.push(l.to.getWorldPosition(new Vec3()).sub(hero.obj.position));
      const grip = lab.model.lowerGrip;
      if (grip && !grip.held && !grip.free) loose.push(frame + 1);
      if (maul && pictures && [18, 36, 45, 53, 78, 87, 97].includes(frame)) {
        pictures.push(lab.picture('Maul ' + (frame + 1), ['rightHigh', 'leftHigh'], [], { distance: 4 }));
      }
    }
    if (pair && hero.casting?.form === 2) {
      const [r, l] = lab.model.swung ?? [];
      if (r?.trail === 1 && l?.trail === -1) {
        const tips = l.to.getWorldPosition(new Vec3()).sub(r.to.getWorldPosition(new Vec3()));
        const span = tips.x * scene.forward.z - tips.z * scene.forward.x;
        opened = Math.max(opened, span);
        if (opened > 0.3) crossed = Math.max(crossed, -span);
        if (pictures && [0, 3].includes(frame - (blows[2]?.frame ?? Infinity))) {
          pictures.push(lab.picture('cross ' + frame, ['top', 'rightHigh', 'leftHigh'], [], { distance: 4 }));
        }
      }
    }
    if (!turn && before > 0) {
      const span = lab.joints.ankleL.getWorldPosition(new Vec3()).sub(lab.joints.ankleR.getWorldPosition(new Vec3()));
      width = Math.max(width, Math.abs(span.x * scene.forward.z - span.z * scene.forward.x));
    }
    if (blows.length > before) {
      steps.push(hero.pos.distanceTo(last));
      last.copy(hero.pos);
      if (before === 1 && drop) hero.combo = null;
      if (pictures && (!turn || before === 2)) {
        pictures.push(lab.picture(name + ' ' + (before + 1), ['top', 'third', 'leftHigh'], [], { distance: 4 }));
      }
    }
    if (!hero.casting && (turn || blows.length >= 3)) break;
  }
  const order = blows.map(blow => blow.dummy).join('');
  // A short head or a checked impact can reach only the new target.
  // Long edges must still cross both. Judge the strongest contact of
  // the finisher, since its first contact can now be a light graze.
  const broad = ['Sword', 'Greatsword', 'Greataxe'].includes(hero.gear.weapon ?? '');
  const pattern = turn ? broad ? /^(0001|0010)$/ : /^(001|0001|0010)$/ : /^000$/;
  const final = blows.slice(2);
  const heavier = final.some(b => b.damage > blows[0].damage * (turn ? 1.15 : 1.45));
  const finish = pattern.test(order) && heavier && blows.every(b => b.touched)
    && blows[0].form === 0 && blows[1].form === 1 && final.every(b => b.form === (turn ? 3 : 2))
    && (final.length === 1 || final[1].frame - final[0].frame <= 10);
  const text = name + ' ' + blows.map(hit => hit.frame + 'f #' + hit.dummy + ' ' + hit.damage.toFixed(1)).join(', ')
    + ' travel ' + steps.map(n => n.toFixed(2)).join('/') + ' m' + (turn ? '' : ', stance ' + width.toFixed(2) + ' m')
    + (pair ? ', blades open ' + opened.toFixed(2) + ' m, cross ' + crossed.toFixed(2) + ' m' : '');
  const problems = [];
  if (pair && crossed < 0.1) problems.push(text + ' — paired blades never crossed');
  if (loose.length) problems.push(name + ' lower hand lost grip at ' + loose.join('/') + 'f');
  if (maul && finish && track.length > blows[2].frame + 11) {
    const [first, second, third] = blows.map(b => b.frame - 1);
    for (const hit of [first, third]) {
      if (track[hit + 12].distanceTo(track[hit]) < 0.5) problems.push('Maul stuck on the dummy after frame ' + hit);
    }
    if (track[second].dot(scene.forward) < 1.4) problems.push('Maul already past the target at the return hit');
  }
  if (scene.hips.length) problems.push(name + ' ' + scene.hips.join(', '));
  if (!finish) problems.push(text + ' — missing or wrong finisher (' + blows.map(b => b.touched ? b.form : 'no contact').join('/') + ')');
  // Already toe to toe, a cut turns over the feet, without orbiting the dummy.
  if (steps.some(n => n > 0.45)) problems.push(text + ' — drift at close range');
  if (!turn && width < 0.36) problems.push(text + ' — feet stayed together');
  const gain = hero.skillAt('mouse0')?.def.gain;
  if (!gain || hero.energy !== blows.length * gain) problems.push(name + ' energy ' + hero.energy);
  if (hero.casting) problems.push(name + ' still attacking');
  let detail = !finish && path.length ? '\n  tip relative to first dummy (cm) ' + path.join(' ') : '';
  if (finish && !turn && !drop && track.length < blows[2].frame + (maul ? 12 : 0)) problems.push(name + ' missing frames in swing');
  if (finish && track.length) {
    const hits = blows.map(b => b.frame - 1);
    const tracks = pair ? [track, off] : [track];
    const motion = readMotion(tracks, hits, scene.forward);
    for (const [index, hit] of hits.entries()) {
      const move = contacts[index];
      const hands = !pair ? [0] : move?.cut === 'overhead' ? [0, 1] : [move?.side === -1 ? 1 : 0];
      for (const hand of hands) {
        const result = checkContact(parts, hit, hand, scene.forward);
        if (result.fault) problems.push(name + ' hit ' + (index + 1) + ' ' + result.text);
        motion.text += ', ' + result.text;
      }
    }
    detail = '\n  ' + motion.text + (loose.length ? ', lower hand off ' + loose.join('/') + 'f' : '');
    for (const fault of motion.faults) problems.push(name + ' ' + fault);
    if (problems.length && path.length) detail += '\n  tip relative to first dummy (cm) ' + path.join(' ');
    if (maul && canary) {
      const frozen = track.slice();
      frozen.fill(track[5], 6, 18);
      const jump = track.slice();
      jump[10] = jump[10].clone().addScaledVector(scene.forward, 2);
      const late = hits.slice();
      // A checked head can remain in the lane for ten frames. Use
      // the start of the windup, where the measured head is absent.
      late[1] = 0;
      for (const [path, times, fault] of [[frozen, hits, 'stall'], [jump, hits, 'jump'], [track, late, 'timing']] as const) {
        if (!readMotion([path], times, scene.forward).faults.some(f => f.startsWith(fault))) problems.push('missed ' + fault + ' canary');
      }
      detail += ', checked stall/jump/timing canaries';
    }
  }
  return { text: text + detail, problems, finish, order };
}

/** Read the actual tips after posing, relative to the root. Travel, not
 *  displacement, distinguishes a tight change of direction from a pause.
 *  A second weapon can carry the motion while the other hand recovers. */
function readMotion(tracks: Vec3[][], hits: number[], forward: Vec3) {
  const dt = window.__labClock.frame / 1000, count = tracks[0].length;
  const faults: string[] = [];
  if (tracks.some(t => t.length !== count || !t.every(p => Number.isFinite(p.lengthSq())))) {
    return { faults: ['incomplete tip track'], text: 'invalid tips' };
  }
  const speed = tracks.map(t => t.map((p, i) => i ? p.distanceTo(t[i - 1]) / dt : 0));
  let slow = 0, longest = 0, peak = 0;
  for (let i = 1; i < count; i++) {
    const fastest = Math.max(...speed.map(v => v[i]));
    peak = Math.max(peak, fastest);
    const contact = hits.some(h => i >= h && (i - h) * dt <= 0.10);
    slow = !contact && fastest < 0.85 ? slow + 1 : 0;
    if (slow > longest) {
      longest = slow;
      if (slow === Math.ceil(0.12 / dt)) faults.push('stall from ' + (i - slow + 2) + 'f');
    }
    // An isolated step far faster than the surrounding arc, including a
    // one-frame excursion and snap back. A real fast cut spans several frames.
    for (const [hand, v] of speed.entries()) {
      if (i >= 2 && i + 2 < count && v[i] > 32 && v[i] > 3 * Math.max(v[i - 1], v[i + 2])) {
        faults.push('jump ' + (hand ? 'left' : 'right') + ' at ' + (i + 1) + 'f, ' + v[i].toFixed(1) + ' m/s');
      }
    }
  }
  // The head or either blade must be out in the dummy's lane close to
  // damage time. The lane allows for the dummy width and the striking edge.
  const offsets = hits.map(hit => {
    let nearest = Infinity;
    for (const t of tracks) for (let i = 0; i < count; i++) {
      const p = t[i], across = p.x * forward.z - p.z * forward.x;
      if (p.dot(forward) < 1 || Math.abs(across) > 0.64 || p.y < 0.35 || p.y > 2.35) continue;
      if (Math.abs(i - hit) < Math.abs(nearest)) nearest = i - hit;
    }
    if (Math.abs(nearest) > Math.round(0.05 / dt)) faults.push('timing at ' + (hit + 1) + 'f off by ' + nearest + ' frames');
    return nearest;
  });
  return { faults, text: 'slowest stretch ' + Math.round(longest * dt * 1000) + ' ms, peak ' + peak.toFixed(1)
    + ' m/s' + (hits.length ? ', contact offsets ' + offsets.join('/') + 'f' : '') };
}

async function previewPairs(lab: Lab, problems: string[]): Promise<void> {
  // The A/B's other commit may predate the preview gear.
  const seeds = import.meta.glob<typeof import('../../../src/loot/pr1438Gear')>('../../../src/loot/pr1438Gear.ts');
  const load = Object.values(seeds)[0];
  if (!load) return;
  const { seedPr1438Gear } = await load();
  const host = 'pr-1438.ls.wellscoped.dev', cls = lab.player.cls;
  const weapon = makeItem({ cls, slot: 'weapon', base: 'Sword' });
  const offhand = makeItem({ cls, slot: 'offhand', base: 'Shield' });
  const p: Parameters<typeof seedPr1438Gear>[0] = { classId: 'warrior', equipped: { weapon, offhand }, inventory: [], stash: [] };
  if (seedPr1438Gear(p, 'ls.wellscoped.dev') || seedPr1438Gear(p, 'pr-1437.ls.wellscoped.dev')
    || seedPr1438Gear({ ...p, classId: 'mage' }, host)) problems.push('preview gear leaked outside PR 1438 Warrior');
  if (!seedPr1438Gear(p, host) || p.equipped.weapon !== weapon || p.equipped.offhand !== offhand) problems.push('preview changed equipped gear');
  for (const base of ['Sword', 'Axe', 'Mace']) {
    const pair = [weapon, ...p.inventory].filter(it => it.base === base && fitsOffhand(it, cls));
    if (pair.length !== 2 || pair[0].id === pair[1].id) problems.push('missing preview pair for ' + base);
  }
  const saved = JSON.parse(JSON.stringify(p));
  saved.inventory.pop();
  if (seedPr1438Gear(saved, host)) problems.push('preview seed repeated on reload');
}

async function tap(scene: Stand, aim: Vec3, keys: string[] = []) {
  await scene.step(aim, true, keys);
  const form = scene.hero.casting?.form;
  for (let frame = 0; scene.hero.casting && frame < LIMIT; frame++) await scene.step(aim, false, keys);
  if (form === undefined || scene.hero.casting) throw new Error('lab: expected one complete Cleave');
  return form;
}

/** Two bodies fit inside the nominal cone. Only the centre one is
 *  within the physical arc. Moving the witness inward is the canary. */
async function reachCheck(lab: Lab, problems: string[], canary: boolean): Promise<string> {
  const strikes: number[] = [];
  for (const close of canary ? [false, true] : [false]) {
    const scene = await stand(lab, 'dual', false, 'Sword', 0);
    const offset = new Vec3(scene.forward.z, 0, -scene.forward.x);
    const where = scene.start.clone().addScaledVector(scene.forward, close ? 1.6 : 2.6)
      .addScaledVector(offset, close ? -1.05 : -2);
    const witness = lab.spawnFoe('dummy', where);
    await lab.until(() => !witness.spawning, LIMIT, 'witness never rose');
    const take = witness.takeDamage.bind(witness);
    let hits = 0;
    witness.takeDamage = (amount, info) => {
      hits++;
      return take(amount, info);
    };
    await tap(scene, scene.ahead);
    const gain = scene.hero.skillAt('mouse0')?.def.gain;
    if (scene.blows.length !== 1 || hits !== Number(close) || !gain || scene.hero.energy !== gain * (1 + hits)) {
      problems.push('wrong contact or Energy with ' + (close ? 'inside' : 'outside') + ' witness');
    }
    strikes.push(hits);
  }
  return 'Side dummy contacts ' + strikes.join('/') + (canary ? ' (out of reach/in reach)' : ' (out of reach)');
}

async function breaks(lab: Lab, gear: HeldStyle, problems: string[], weapon?: string) {
  const scene = await stand(lab, gear, false, weapon);
  const empty = scene.start.clone().addScaledVector(scene.forward, -3);
  const forms = [await tap(scene, scene.ahead), await tap(scene, empty)];
  const missed = scene.blows.length === 1 && !scene.hero.combo;
  forms.push(await tap(scene, scene.ahead));
  const linked = !!scene.hero.combo;
  await lab.step(Math.ceil(650 / window.__labClock.frame));
  forms.push(await tap(scene, scene.ahead));
  if (forms.join('') !== '0100' || !missed || !linked || !scene.hero.combo) problems.push('miss or pause failed ' + forms + ' targets ' + scene.blows.map(b => b.dummy)
    + ', missed ' + missed + ', linked after redirect/pause ' + linked + '/' + !!scene.hero.combo + ', ' + scene.passes.join(' | '));

  const far = await stand(lab, gear, true, weapon);
  await tap(far, far.ahead);
  const moved = far.hero.pos.distanceTo(far.start);
  if (far.blows.length !== 1 || moved < 1.3 || moved > 3.4) problems.push('approach failed ' + moved);
  const rooted = await stand(lab, gear, true, weapon);
  if (!rooted.hero.root(2)) throw new Error('lab: hero could not be rooted');
  await tap(rooted, rooted.ahead);
  if (rooted.blows.length || rooted.hero.pos.distanceTo(rooted.start) > 0.01) problems.push('stepped out of a root');
  const retreat = await stand(lab, gear, true, weapon, 0);
  const { x, z } = retreat.forward;
  const away = Math.abs(x) > Math.abs(z) ? (x > 0 ? 'a' : 'd') : (z > 0 ? 'w' : 's');
  await tap(retreat, retreat.ahead, [away]);
  if (retreat.blows.length || retreat.hero.pos.clone().sub(retreat.start).dot(retreat.forward) >= 0) {
    problems.push('backpedalling still stepped in, hits ' + retreat.blows.length + ', travel ' + retreat.hero.pos.distanceTo(retreat.start));
  }
  for (const [name, test] of Object.entries({ scene, far, rooted, retreat })) {
    if (test.hips.length) problems.push(name + ' ' + test.hips.join(', '));
  }
  return 'miss and pause ' + forms.join(' ') + ', step ' + moved.toFixed(2) + ' m';
}

/** A linked second cut, a new target beyond standing reach. The old enemy must be left behind.
 *  Require intermediate headings and displacement during the swing, not just a different facing on impact. */
async function redirect(lab: Lab, style: HeldStyle, name: 'steer' | 'point' | 'reverse' | 'left' | 'right', problems: string[], pictures?: Pictured[], weapon?: string) {
  const keys = name === 'steer', shoulder = name === 'left' ? 1 : name === 'right' ? -1 : 0;
  const reverse = name === 'reverse' || !!shoulder;
  const scene = await stand(lab, style, false, weapon, 8.6, reverse);
  const { hero, ahead, across, forward, blows, step } = scene;
  if (keys) await tap(scene, ahead);
  else for (let i = 0; i < LIMIT && !blows.length; i++) await step(ahead, true);
  const from = hero.pos.clone(), turn = hero.facing;
  const { x, z } = forward;
  // Use the nearest of eight keyboard directions, including diagonal lanes.
  const held: string[] = [];
  if (Math.abs(z) > 0.38) held.push(z * (shoulder || 1) > 0 ? 'd' : 'a');
  if (Math.abs(x) > 0.38) held.push(x * (shoulder || 1) > 0 ? 'w' : 's');
  let between = 0;
  let carry = 0, drift = 0, samples = 0;
  const legs = lab.model.root.userData.legs as LegIK;
  const ankles = [lab.joints.ankleL, lab.joints.ankleR];
  const shapes = shapesOf(lab, legs, ankles);
  const feet = ankles.map((ankle, n) => ({
    ankle, prev: solePoints(ankle, shapes[n]), down: false, plants: 0, support: 0,
  }));
  let best = 0, launch = 0, rotation = 0;
  for (let i = 0; i < LIMIT && blows.length === 1; i++) {
    await step(keys ? ahead : across, !keys || i === 0, keys || (shoulder && i >= 3 && i < 9) ? held : []);
    if (shoulder && i === 8 && Math.sin(hero.facing - turn) * shoulder < 0.5) problems.push(name + ' turn at 150 ms '
      + Math.round((hero.facing - turn) * shoulder * 180 / Math.PI) + '° toward the chosen shoulder');
    if (hero.casting?.fired && hero.casting.form === 0) carry = Math.max(carry, hero.vel.length());
    feet.forEach((foot, n) => {
      const now = solePoints(foot.ankle, shapes[n]);
      const down = legs.feet[n].state === 'plant';
      if (down && !foot.down) foot.plants++;
      const slip = slipOf(now, foot.prev);
      if (down && foot.down && hero.vel.length() > 1) {
        drift += slip;
        samples++;
      }
      foot.support = down && foot.down && slip < 0.008 ? foot.support + 1 : 0;
      if (hero.vel.length() > 0.4 && hero.vel.length() < 3 && i < 30) best = Math.max(best, foot.support);
      foot.prev = now;
      foot.down = down;
    });
    const yaw = Math.acos(Math.cos(hero.facing - turn));
    if (!launch && hero.vel.length() > 0.4) launch = Math.round(yaw * 180 / Math.PI);
    rotation = Math.max(rotation, yaw);
    if (reverse && pictures && [9, 15, 21, 28].includes(i)) pictures.push(lab.picture(name + ' ' + i, ['top', 'third', 'leftHigh'], [], { distance: 4 }));
    if (yaw > 0.3 && yaw < 1.25) {
      if (!between && pictures) pictures.push(lab.picture(name + ' pivot', ['top', 'third', 'leftHigh'], [], { distance: 5 }));
      between++;
    }
  }
  const travelled = hero.pos.clone().sub(from).dot(across.clone().sub(from).normalize());
  for (let i = 0; hero.casting && i < LIMIT; i++) await step(across, false);
  const order = blows.map(b => b.dummy).join('');
  const line = name + ' targets ' + order + ', ' + between + ' turning frames, ' + travelled.toFixed(2) + ' m into the new lane'
    + ', carry ' + carry.toFixed(2) + ' m/s, plants ' + feet.map(f => f.plants).join('/')
    + ', sole slip ' + (100 * drift / Math.max(1, samples)).toFixed(2) + ' cm/frame in ' + samples + ' frames, support ' + best + 'f'
    + ', launch at ' + launch + ' degrees';
  if (scene.hips.length) problems.push(name + ' ' + scene.hips.join(', '));
  if (between < 2 || travelled < 5 || order !== '01' || (name === 'point' && carry < 0.4)
    || samples < 5 || feet.some(f => !f.plants) || drift > 0.012 * samples || best < 4
    || (reverse && (launch < 120 || rotation < 3))) problems.push(line);
  return line;
}

/** Same cursor, opposite sidesteps, no second target to pick with the keys. */
async function crossing(lab: Lab, gear: HeldStyle, problems: string[], weapon?: string) {
  const sides: number[] = [];
  for (const sign of [-1, 1]) {
    const scene = await stand(lab, gear, false, weapon, 0);
    const { forward, hero, ahead, step } = scene;
    const { x, z } = forward;
    const key = Math.abs(z) > Math.abs(x) ? (sign * z > 0 ? 'd' : 'a') : (sign * x > 0 ? 'w' : 's');
    await tap(scene, ahead);
    await tap(scene, ahead);
    await step(ahead, true, [key]);
    const cast = hero.casting;
    sides.push(Math.sign(cast?.turn ?? 0));
    for (let i = 0; hero.casting && i < LIMIT; i++) await step(ahead, false, [key]);
    if (cast?.form !== 3 || Math.sign(cast.turn ?? 0) !== sign || !scene.blows.slice(2).some(b => b.dummy === 0)) {
      problems.push(key + ' expected sweep toward ' + sign + ', got form ' + cast?.form + ', turn ' + cast?.turn + ', hits ' + scene.blows.length
        + ', ended ' + hero.pos.distanceTo(ahead).toFixed(2) + ' m from target, ' + scene.passes.join(' | '));
    }
    if (scene.hips.length) problems.push(key + ' ' + scene.hips.join(', '));
  }
  return 'crossing the same target, swing sides ' + sides.join('/');
}

/** A real brute tall enough to stop an overhead blow. Follow the head through the hit to the floor. */
async function throughBrute(lab: Lab, problems: string[], pictures?: Pictured[]) {
  await lab.setup({ gear: 'twoHanded', weapon: 'Greataxe', yaw: 0 });
  const lane = clearLane([12, 15], 0, SPACE), dir = new Vec3(Math.sin(lane.facing), 0, Math.cos(lane.facing));
  const start = new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(dir, 2);
  const hero = lab.player;
  hero.place(start, lane.facing);
  bindKnown('cleave');
  const brute = lab.spawnFoe('brute', start.clone().addScaledVector(dir, 2.1));
  await lab.until(() => !brute.spawning, LIMIT, 'brute never rose');
  brute.dazed = 20;
  brute.life = 10000;
  const tip = lab.model.tip!, at = new Vec3();
  let hits = 0, high = 0, low = Infinity, frames = 0;
  for (let i = 0; i < LIMIT; i++) {
    const life = brute.life;
    await lab.step(1, () => ({ m0: hits < 3, aim: brute.pos }));
    if (brute.life < life) hits++;
    if (hero.casting?.form !== 2) continue;
    const y = tip.getWorldPosition(at).y - hero.obj.position.y;
    if (hits === 2) high = Math.max(high, y);
    if (hits !== 3) continue;
    low = Math.min(low, y);
    if (pictures && (frames === 0 || frames === 9)) pictures.push(lab.picture('axe through brute +' + frames,
      ['third', 'leftHigh'], [], { distance: 5 }));
    frames++;
  }
  const line = 'Greataxe on brute ' + hits + ' hits, from ' + high.toFixed(2) + ' to ' + low.toFixed(2) + ' m';
  if (hits !== 3 || frames < 5 || high < brute.height || low > 0.65) problems.push(line);
  return line;
}

/** The second foe is running in too. Count the frames in reach before the strike lands. */
async function intercept(lab: Lab, problems: string[]) {
  await lab.setup({ gear: 'oneHanded', yaw: 0 });
  const lane = clearLane([12, 15], 0, { long: 13, wide: 3 });
  const dir = new Vec3(Math.sin(lane.facing), 0, Math.cos(lane.facing));
  const hero = lab.player, start = new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(dir, 1);
  hero.place(start, lane.facing);
  bindKnown('cleave');
  const foe = lab.spawnFoe('husk', start.clone().addScaledVector(dir, 6.5));
  await lab.until(() => !foe.spawning && foe.vel.length() > 2, LIMIT, 'husk never started running');
  const gap = () => hero.pos.distanceTo(foe.pos) - foe.radius;
  const from = gap(), life = foe.life;
  let waiting = 0;
  for (let i = 0; i < LIMIT && foe.life === life; i++) {
    await lab.step(1, () => ({ m0: i === 0, aim: foe.pos }));
    if (gap() < 3.3) waiting++;
  }
  const line = 'oncoming husk from ' + from.toFixed(2) + ' m, ' + waiting + ' frames inside reach';
  if (from <= 4.5 || foe.life === life || waiting * window.__labClock.frame > 330) problems.push(line);
  return line;
}

/** Keep the button down across a pack. The next aim is given only after the
 *  previous blow, including when the next enemy is behind the attacker. */
async function pack(lab: Lab, problems: string[], pictures?: Pictured[]): Promise<string> {
  await lab.setup({ gear: 'twoHanded', weapon: 'Greataxe', yaw: 0 });
  const space = { long: 14, wide: 4 };
  const lane = clearLane([12, 15], 0, space);
  if (!laneClear(lane.at, lane.facing, space)) throw new Error('lab: no lane for Cleave pack');
  const { forward, left } = waysOf(lane.facing);
  const at = (z: number, x: number) => new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(forward, z).addScaledVector(left, x);
  const hero = lab.player;
  hero.place(at(2, 0), lane.facing + Math.PI / 2);
  bindKnown('cleave');
  const marks = [at(2, 2.1), at(8.6, 0), at(3, -2.7), at(6, 2.9), at(12, -1), at(4, -1.1)];
  const foes = marks.map(p => lab.spawnFoe('dummy', p.clone()));
  await lab.until(() => foes.every(f => !f.spawning), LIMIT, 'pack never rose');
  await lab.step(12, () => ({ aim: marks[0] }));
  const hits = new Set<number>();
  foes.forEach((foe, i) => {
    const take = foe.takeDamage.bind(foe);
    foe.takeDamage = (amount, info) => { hits.add(i); return take(amount, info); };
  });
  const lines: string[] = [], positions: Vec3[] = [];
  let n = 0, missed = 0, hip = 0, last = hero.casting, fired = hero.casting;
  for (let frame = 0; frame < LIMIT * marks.length && n < marks.length; frame++) {
    hits.clear();
    positions.push(hero.pos.clone());
    await lab.step(1, () => ({ aim: marks[n], m0: true }));
    const c = hero.casting;
    const over = breaches(measureBody(lab.joints)).find(b => b.name.startsWith('hip'));
    if (over) hip = Math.max(hip, over.by);
    if (pictures && c && c !== last && (n === 1 || n === 2)) {
      pictures.push(lab.picture('link ' + (n + 1), ['top', 'third', 'leftHigh'], [], { distance: 5 }));
    }
    last = c;
    if (!c?.fired || c === fired) continue;
    if (!hits.has(n) && c.t < c.fireAt + (c.dur - c.fireAt) * 0.42) continue;
    fired = c;
    const distance = positions[Math.max(0, positions.length - 12)].distanceTo(hero.pos);
    const height = lab.model.tip!.getWorldPosition(new Vec3()).y - hero.obj.position.y;
    if (!hits.has(n)) missed++;
    lines.push((n + 1) + ' ' + (hits.has(n) ? 'hit' : 'miss') + ' at ' + frame + 'f, last stride '
      + distance.toFixed(2) + ' m, tip ' + height.toFixed(2) + ' m, ' + c.motion?.cut
      + ', gap ' + (hero.pos.distanceTo(marks[n]) - foes[n].radius).toFixed(2) + ' m');
    if (pictures) pictures.push(lab.picture('pack ' + (n + 1), ['top', 'third', 'leftHigh'], [], { distance: 5 }));
    n++;
  }
  if (n !== marks.length || missed || hip > 0.1) problems.push('pack ' + n + ' swings, ' + missed + ' missed, hip past by ' + hip.toFixed(1));
  return 'Greataxe pack\n' + lines.join('\n');
}

async function maulMiss(lab: Lab, problems: string[], pictures?: Pictured[]): Promise<string> {
  const scene = await stand(lab, 'twoHanded', false, 'Maul', 0, false, true);
  const track: Vec3[] = [];
  let contact = -1;
  for (let i = 0; i < LIMIT; i++) {
    await scene.step(scene.ahead, i === 0);
    const c = scene.hero.casting;
    if (!c) break;
    track.push(lab.model.tip!.getWorldPosition(new Vec3()).sub(scene.hero.obj.position));
    if (c.fired && contact < 0) contact = i;
    if (pictures && contact >= 0 && [0, 7, 13].includes(i - contact)) {
      pictures.push(lab.picture('miss +' + (i - contact), ['rightHigh', 'leftHigh'], [], { distance: 4 }));
    }
  }
  if (scene.blows.length || contact < 1 || track.length <= contact + 12) throw new Error('expected a complete missed Maul opener');
  const drop = track[contact].y - Math.min(...track.slice(contact).map(p => p.y));
  if (drop < 0.55) problems.push('miss stopped at contact height');
  if (scene.hips.length) problems.push('Maul miss ' + scene.hips.join(', '));
  const motion = readMotion([track], [], scene.forward);
  problems.push(...motion.faults.map(f => 'Maul miss ' + f));
  return 'miss drop ' + drop.toFixed(2) + ' m, ' + motion.text;
}

/** Use actual hits, their recipients and their size to distinguish the finishers. */
export async function measureCleave(lab: Lab, options: CleaveOptions): Promise<Report> {
  if (options.links) return (await import('./cleaveLinks')).links(lab, options);
  if (options.showcase) return (await import('./cleaveShowcase')).showcase(lab, options);
  if (options.sequence) return (await import('./cleaveSequence')).sequence(lab, options);
  if (options.turns) return measureTurns(lab, options);
  const moments: Pictured[] = [];
  const problems: string[] = [];
  const lines: string[] = [];
  for (const style of options.styles) {
    const bases = options.weapon ? [options.weapon] : style === 'twoHanded' ? lab.player.cls.twoHanded ?? []
      : style === 'oneHanded' ? ['Sword', 'Axe', 'Mace'] : [undefined];
    for (const base of bases) for (const turn of options.motion ? [false] : [false, true]) {
      const scene = await stand(lab, style, false, base);
      const result = await chain(lab, scene, turn, false, options.pictures ? moments : undefined, options.canary);
      lines.push(result.text);
      problems.push(...result.problems);
    }
  }
  const first = options.styles[0];
  if (options.styles.includes('dual')) {
    await previewPairs(lab, problems);
    lines.push(await reachCheck(lab, problems, options.canary));
  }
  if (options.styles.includes('twoHanded') && (!options.weapon || options.weapon === 'Maul')) {
    lines.push(await maulMiss(lab, problems, options.pictures ? moments : undefined));
  }
  if (options.motion && options.canary) {
    // Keep a real weapon in the active list, then freeze its pose.
    // The normal LMB cast must reach its contact time without scoring.
    const { hero, ahead, blows, step } = await stand(lab, 'oneHanded', false, 'Mace', 0);
    await step(ahead, true);
    const cast = hero.casting, animate = lab.model.animate;
    if (!cast || !lab.model.swung?.length) throw new Error('no active Mace to freeze');
    try {
      lab.model.animate = () => {};
      for (let i = 0; i < 30 && !cast.fired; i++) await step(ahead, false);
    } finally {
      lab.model.animate = animate;
    }
    if (!cast.fired || blows.length || hero.energy || hero.combo) problems.push('frozen Mace counted as a strike');
    lines.push('frozen Mace at contact: ' + blows.length + ' hits, ' + hero.energy + ' Energy');
  }
  if (options.motion) return { text: lines.join('\n'), problems, moments };
  if (options.styles.includes('twoHanded') && (!options.weapon || options.weapon === 'Greataxe')) {
    lines.push(await pack(lab, problems, options.pictures ? moments : undefined));
  }
  lines.push(await throughBrute(lab, problems, options.pictures ? moments : undefined));
  lines.push(await intercept(lab, problems));
  lines.push(await crossing(lab, first, problems, options.weapon));
  for (const way of ['point', 'steer', 'reverse', 'left', 'right'] as const) {
    lines.push(await redirect(lab, first, way, problems, options.pictures && way !== 'left' && way !== 'right' ? moments : undefined, options.weapon));
  }
  lines.push(await breaks(lab, first, problems, options.weapon));
  if (options.canary) {
    const dropped = await chain(lab, await stand(lab, first), false, true);
    if (dropped.finish || dropped.order !== '000') problems.push('lost finisher not detected');
    lines.push('dropped second link ' + dropped.text);
  }
  return { text: lines.join('\n'), problems, moments };
}
