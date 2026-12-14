// Aim at one dummy for the overhead. Turn a quarter turn toward the next for a sweep across both.
import type { Lab, Pictured, Report } from './lab';
import type { HeldStyle } from '../../../src/types';
import { clearLane, laneClear } from './lanes';
import { bindKnown } from './cast';
import { Vec3 } from './sceneApi';

/** Which weapons to try, whether to picture the strikes and whether to check the verdict. */
export interface CleaveOptions {
  styles: HeldStyle[];
  pictures: boolean;
  canary: boolean;
}

const SPACE = { long: 8, wide: 3 };
const LIMIT = 180;

interface Blow {
  dummy: number;
  damage: number;
  frame: number;
}

async function stand(lab: Lab, gear: HeldStyle, far = false) {
  await lab.setup({ gear, yaw: 0 });
  const lane = clearLane([12, 15], 0, SPACE);
  if (!laneClear(lane.at, lane.facing, SPACE)) throw new Error('lab: no room for the three dummies');
  const forward = new Vec3(Math.sin(lane.facing), 0, Math.cos(lane.facing));
  const side = new Vec3(forward.z, 0, -forward.x);
  const start = new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(forward, 2);
  const hero = lab.player;
  hero.place(start, lane.facing);
  bindKnown('cleave');
  const ahead = start.clone().addScaledVector(forward, far ? 4.6 : 2.1);
  const across = start.clone().addScaledVector(side, 2.1);
  const behind = start.clone().addScaledVector(side, -2.1);
  const foes = [ahead, across, behind].map(point => lab.spawnFoe('dummy', point.clone()));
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
      blows.push({ dummy, damage, frame });
      return damage;
    };
  });
  async function step(aim: Vec3, m0: boolean, keys: string[] = []) {
    frame++;
    await lab.step(1, () => ({ aim, m0, keys }));
  }
  return { hero, ahead, across, start, forward, blows, step };
}

type Stand = Awaited<ReturnType<typeof stand>>;

async function chain(lab: Lab, scene: Stand, turn: boolean, drop: boolean, pictures?: Pictured[]) {
  const { hero, ahead, across, blows, step } = scene;
  const name = hero.weaponStyle + (turn ? ' turn' : ' straight');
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
    if (blows.length > before) {
      if (before === 1 && drop) hero.combo = null;
      if (pictures && (!turn || before === 2)) {
        pictures.push(lab.picture(name + ' ' + (before + 1), ['top', 'third', 'leftHigh'], [], { distance: 4 }));
      }
    }
    if (!hero.casting && (turn || blows.length >= 3)) break;
  }
  const order = blows.map(blow => blow.dummy).join('');
  const heavier = blows[2]?.damage > blows[0]?.damage * (turn ? 1.15 : 1.45);
  const pattern = turn ? /^(0001|0010)$/ : /^000$/;
  const finish = pattern.test(order) && heavier && (!turn || blows[2].frame === blows[3].frame);
  const text = name + ' ' + blows.map(hit => hit.frame + 'f #' + hit.dummy + ' ' + hit.damage.toFixed(1)).join(', ');
  const problems = [];
  if (!finish) problems.push(text + ' — missing or wrong finisher');
  const gain = hero.skillAt('mouse0')?.def.gain;
  if (!gain || hero.energy !== blows.length * gain) problems.push(name + ' energy ' + hero.energy);
  if (hero.casting) problems.push(name + ' still attacking');
  return { text, problems, finish, order };
}

async function tap(scene: Stand, aim: Vec3, keys: string[] = []) {
  await scene.step(aim, true, keys);
  const form = scene.hero.casting?.form;
  for (let frame = 0; scene.hero.casting && frame < LIMIT; frame++) await scene.step(aim, false, keys);
  if (form === undefined || scene.hero.casting) throw new Error('lab: expected one complete Cleave');
  return form;
}

async function breaks(lab: Lab, gear: HeldStyle, problems: string[]) {
  const scene = await stand(lab, gear);
  const empty = scene.start.clone().addScaledVector(scene.forward, -3);
  const forms = [await tap(scene, scene.ahead), await tap(scene, empty), await tap(scene, scene.ahead)];
  await lab.step(Math.ceil(650 / window.__labClock.frame));
  forms.push(await tap(scene, scene.ahead));
  if (forms.join('') !== '0100' || scene.blows.length !== 3) problems.push('miss or pause failed ' + forms);

  const far = await stand(lab, gear, true);
  await tap(far, far.ahead);
  const moved = far.hero.pos.distanceTo(far.start);
  if (far.blows.length !== 1 || moved < 0.75 || moved > 1.16) problems.push('step failed ' + moved);
  const rooted = await stand(lab, gear, true);
  if (!rooted.hero.root(2)) throw new Error('lab: hero could not be rooted');
  await tap(rooted, rooted.ahead);
  if (rooted.blows.length || rooted.hero.pos.distanceTo(rooted.start) > 0.01) problems.push('stepped out of a root');
  const retreat = await stand(lab, gear, true);
  const { x, z } = retreat.forward;
  const away = Math.abs(x) > Math.abs(z) ? (x > 0 ? 'a' : 'd') : (z > 0 ? 'w' : 's');
  await tap(retreat, retreat.ahead, [away]);
  if (retreat.blows.length || retreat.hero.pos.clone().sub(retreat.start).dot(retreat.forward) >= 0) {
    problems.push('backpedalling still stepped in');
  }
  return 'miss and pause ' + forms.join(' ') + ', step ' + moved.toFixed(2) + ' m';
}

/** Use actual hits, their recipients and their size to distinguish the finishers. */
export async function measureCleave(lab: Lab, options: CleaveOptions): Promise<Report> {
  const moments: Pictured[] = [];
  const problems: string[] = [];
  const lines: string[] = [];
  for (const style of options.styles) {
    for (const turn of [false, true]) {
      const scene = await stand(lab, style);
      const result = await chain(lab, scene, turn, false, options.pictures ? moments : undefined);
      lines.push(result.text);
      problems.push(...result.problems);
    }
  }
  const first = options.styles[0];
  lines.push(await breaks(lab, first, problems));
  if (options.canary) {
    const dropped = await chain(lab, await stand(lab, first), false, true);
    if (dropped.finish || dropped.order !== '000') problems.push('lost finisher not detected');
    lines.push('dropped second link ' + dropped.text);
  }
  return { text: lines.join('\n'), problems, moments };
}
