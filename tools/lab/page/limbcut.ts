// A Ranger caught with no arrow on the string, with one foe close by and another just to its side.
import { G } from '../../../src/state';
import { bindKnown, skillNamed } from './cast';
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';

/** Camera, pictures and the planted fault for one pass. */
export interface CutOptions {
  film: boolean;
  eyes: boolean;
  canary: boolean;
}

const POSITIONS = {
  front: [1.4, 0],
  side: [1.1, -1.1],
  back: [-1.5, 0],
  far: [2.6, -0.7],
};
const FACING = Math.PI / 2;
const RISE = 120;
const FRAMES = 84;
const LEAD = 9;
const STRIDE = 3;

/** Let the foes rise and then stand still. Count the actual damage calls and the time of the first. */
async function target(lab: Lab, offset: number[], frame: () => number) {
  const spot = G.player.pos.clone().add(new Vec3(offset[0], 0, offset[1]));
  const foe = lab.spawnFoe('husk', spot);
  Object.assign(foe, { def: { ...foe.def, ai: 'idle', evade: undefined } });
  await lab.until(() => foe.spawning <= 0, RISE, 'the husk never rose');
  const hits: number[] = [];
  const take = foe.takeDamage.bind(foe);
  foe.takeDamage = (amount, info) => {
    hits.push(frame());
    return take(amount, info);
  };
  return { foe, hits };
}

/** Check the two sides of the arc and the two misses. Older builds use their stock quick attack. */
export async function playCut(lab: Lab, options: CutOptions): Promise<Report> {
  const view = options.eyes ? 'first' : 'third';
  await lab.setup({ at: [-11, -12], facing: FACING, view });
  const hero = G.player;
  const cut = hero.known.has('limbcut');
  const id = cut ? 'limbcut' : 'nockShot';
  bindKnown(id);
  const { def, key } = skillNamed(id);
  let frame = 0;
  const now = () => frame - LEAD + 1;
  const front = await target(lab, POSITIONS.front, now);
  const side = await target(lab, POSITIONS.side, now);
  const back = await target(lab, POSITIONS.back, now);
  const far = await target(lab, POSITIONS.far, now);
  const aim = front.foe.pos.clone().setY(0.9);
  const point = options.eyes ? { aim, sight: aim } : { aim };
  await lab.step(30, () => point);
  if (hero.nocked || !hero.gear.weapon) throw new Error('expected a bow with an empty string');
  const range = def.range;
  const moments: Pictured[] = [];
  let attacks = 0;
  let trails = 0;
  const fire = hero.fire.bind(hero);
  hero.fire = (skill, at, power) => {
    if (skill.def.impl === id) attacks++;
    fire(skill, at, power);
  };
  try {
    if (cut && options.canary) def.range = 2 * (range ?? 0);
    for (; frame < FRAMES; frame++) {
      const press = frame === LEAD;
      hero.stats.crit = 0;
      await lab.step(1, () => ({ ...point, m0: !cut && press, keys: cut && press ? [key] : [] }));
      if (hero.model.swung?.length) trails++;
      if (options.film && frame % STRIDE === 0) {
        const label = String(frame / STRIDE).padStart(3, '0');
        const at = hero.pos.clone().lerp(aim, 0.43).setY(1);
        const camera = { at, distance: 3.8, facing: FACING - 0.4 };
        moments.push(lab.picture(label, [options.eyes ? 'eyes' : 'rightHigh'], [], camera));
      }
    }
  } finally {
    hero.fire = fire;
    def.range = range;
  }
  const problems: string[] = [];
  if (attacks !== 1) problems.push('expected exactly one attack');
  if (cut) {
    if (front.hits.length !== 1 || side.hits.length !== 1) problems.push('each nearby foe should take one hit');
    if (back.hits.length) problems.push('struck behind');
    if (Boolean(far.hits.length) !== options.canary) problems.push('wrong reach');
    if (hero.nocked || !trails) problems.push('expected a sweep without loading an arrow');
  } else if (!front.hits.length) problems.push('the reference shot missed');
  const ms = (front.hits[0] * window.__labClock.frame).toFixed(0);
  const counts = [front, side, back, far].map((t) => t.hits.length);
  const text = `${id}: ${ms} ms to first hit, hits (front, side, back, far) ${counts.join(', ')}`
    + `, ${trails} trail frames`;
  return { text, problems, moments };
}
