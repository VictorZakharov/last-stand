// The Brute gets its first slam in. A Warrior's Power Strike catches its second on the way down.
import { DANGERS } from '../../../src/combat/dangers';
import { landPower, powerSkill } from '../../../src/combat/powerStrike';
import { input } from '../../../src/core/input';
import { cameraYaw, settleCamera, turnBy } from '../../../src/core/renderer';
import { ENEMIES, type EnemyId } from '../../../src/data/enemies';
import { loadFoe } from '../../../src/entities/bosses';
import { forgetBeats } from '../../../src/entities/bossKit';
import type { Enemy } from '../../../src/entities/enemy';
import { movesOf } from '../../../src/entities/foeMoves';
import { bindKnown } from './cast';
import { aimInView } from './cleaveInputs';
import type { Lab, Report } from './lab';
import { clearLane, waysOf } from './lanes';

const marked = (foe: Enemy) => DANGERS.some(mark => mark.slam === foe.id);
const LIFE = 1e6;

/** Check the other targets of a Power Strike too. Start each move as a Versus player would,
 *  then hit the whole group with the ground broken by an overhead. */
async function roster(lab: Lab, problems: string[]): Promise<string> {
  const hero = lab.player, { x, z } = hero.pos;
  const spot = hero.pos.clone().addScaledVector(waysOf(hero.facing).forward, 2);
  const kinds = (Object.keys(ENEMIES) as EnemyId[]).filter(k => !['idle', 'seedpod'].includes(ENEMIES[k].ai));
  await Promise.all(kinds.map(loadFoe));
  function begin(kind: EnemyId, name?: string, extra: { hero?: boolean; guard?: boolean } = {}) {
    const foe = lab.spawnFoe(kind, spot.clone(), { facing: hero.facing + Math.PI, ...extra });
    foe.spawning = 0;
    foe.invulnerable = false;
    foe.life = LIFE;
    foe.target = hero;
    const move = movesOf(foe).find(m => !name || m.name === name);
    // The fight normally spaces the bosses' hits apart. Each here is an independent target.
    forgetBeats();
    if (!move?.go(foe, { x, z, hero }) || !foe.action?.events.length) {
      throw Error(`lab: ${kind} never began ${name ?? move?.name}`);
    }
    return { foe, action: foe.action, label: `${foe.name} ${move.name}` };
  }
  const trials = kinds.flatMap(kind => {
    const ai = ENEMIES[kind].ai;
    const moves = ai === 'slam' ? ['Slam', 'Throw'] : ai === 'sentinel' ? ['Slam', 'Slash', 'Hurl'] : [undefined];
    return moves.map(name => begin(kind, name));
  });
  const released = begin('brute', 'Throw');
  released.foe.tickAction(released.action.events[0].at);
  if (!released.action.events[0].done || !released.foe.action) throw Error('lab: no throw in recovery');
  const controls = [released, begin('brute', 'Slam', { hero: true }), begin('bellwarden', 'Toll', { guard: true })];
  const struck = landPower(hero, powerSkill(hero)!, 'overhead', new Set(), true);
  for (const { foe, action, label } of [...trials, ...controls]) {
    if (!struck.includes(foe) || foe.life >= LIFE || !foe.alive) problems.push(`${label} missed the blow`);
    if (foe.boss || foe.hero || foe.guard || foe === released.foe) {
      if (foe.action !== action) problems.push(`${label} was interrupted`);
      continue;
    }
    const warning = marked(foe);
    foe.tickAction(action.dur);
    if (warning || action.events.some(event => event.done)) problems.push(`${label} survived interruption`);
    // A guest sees a pose with no events. Its release time must agree with the real callback.
    const release = action.events[0].at;
    foe.net = { x, z, f: 0, vx: 0, vz: 0 };
    foe.action = { ...action, events: [], t: release - 0.01 };
    if (!foe.windingUp) problems.push(`${label} guest missed the windup`);
    foe.action.t = release + 0.01;
    if (foe.windingUp) problems.push(`${label} guest mistook recovery for windup`);
    foe.net = null;
    foe.action = null;
  }
  return `${trials.length} windups across ${kinds.length} enemies: ${kinds.join(', ')}`
    + '\nControls: released throw, elite, guard';
}

/** Count the damage that actually reaches the Warrior, independently of the warning and pose. */
export async function checkInterrupts(lab: Lab, canary: boolean): Promise<Report> {
  const problems: string[] = [];
  await lab.setup({ gear: 'twoHanded', weapon: 'Maul', view: 'third' });
  const hero = lab.player, lane = clearLane([12, 14], 0, { long: 8, wide: 4 });
  const { forward } = waysOf(lane.facing);
  hero.place(hero.pos.clone().set(lane.at[0], 0, lane.at[1]).addScaledVector(forward, 3), lane.facing);
  turnBy(lane.facing - Math.PI - cameraYaw());
  settleCamera(hero.pos);
  bindKnown('cleave');
  const brute = lab.spawnFoe('brute', hero.pos.clone().addScaledVector(forward, 2), { facing: lane.facing + Math.PI });
  brute.life = LIFE;
  brute.cd = 0;
  const take = hero.takeDamage, hits: number[] = [];
  hero.takeDamage = (...args) => {
    const hit = take.apply(hero, args);
    if (hit?.taken) hits.push(Math.round(hit.taken));
    return hit;
  };
  try {
    await lab.until(() => brute.action?.name === 'slam', 180, 'no first slam');
    const hold = () => ({ aim: aimInView(hero.pos, brute.pos), m0: true });
    await lab.until(() => !!hero.casting?.brace, 45, 'no first charge', hold);
    await lab.until(() => hero.interrupted, 90, 'first slam never interrupted the Warrior', hold);
    if (hits.length !== 1 || hero.casting) throw Error('lab: first slam did not break the charge');
    await lab.until(() => !hero.interrupted, 60, 'Warrior never recovered');
    await lab.until(() => brute.action?.name === 'slam' && brute.action.t >= 0.32 && !!hero.casting?.brace?.peak,
      155, 'no Power Strike ready during the second slam', f => {
        if (f >= 22 && f < 26) input.look.x += 20;
        return hold();
      });
    const attack = brute.action!;
    if (attack.events[0].done || !marked(brute)) throw Error(`lab: no second windup at ${attack.t.toFixed(2)}s`);
    brute.cd = 10;
    await lab.until(() => brute.life < LIFE, 45, 'Maul missed', () => ({ aim: hold().aim }));
    const motion = lab.player.casting?.motion;
    if (!brute.alive || !motion?.peak || !['right', 'left'].includes(motion.strike ?? '') || attack.events[0].done) {
      throw Error(`lab: missed side Power Strike during windup`
        + ` (${motion?.strike}, peak ${motion?.peak}, slam ${attack.t})`);
    }
    if (brute.action || marked(brute)) problems.push('second slam or its warning remained after contact');
    const contact = attack.t;
    if (canary) brute.action = attack;
    await lab.step(90);
    if (hits.length !== (canary ? 2 : 1) || attack.events[0].done !== canary) problems.push('unexpected slam damage');
    const line = `Maul Power Strike at ${contact.toFixed(2)}s of the second slam, damage taken: ${hits.join(', ')}`
      + (canary ? ' (canary restored the slam)' : '');
    return { text: [line, await roster(lab, problems)].join('\n'), problems };
  } finally {
    hero.takeDamage = take;
  }
}
