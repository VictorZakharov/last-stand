import type { Fixture, Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { setLogSink } from '../../../src/combat/damage';
import { bindKnown, pressing, skillNamed } from './cast';
import { buildHotbar } from '../../../src/ui/hud';

/** Fixture and fault settings for the Seeker flight check. */
export interface FlightOptions { fixture: Fixture; canary: boolean; film: boolean }

/** Cast at empty ground, then watch the actual damage log and the rendered arrow.
 * The single foe has to be struck on eight separate passes. */
export async function flight(lab: Lab, options: FlightOptions): Promise<Report> {
  await lab.reduceMotion(false);
  try { return await runFlight(lab, options); }
  finally { await lab.reduceMotion(true); }
}

async function runFlight(lab: Lab, options: FlightOptions): Promise<Report> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  for (const count of options.film || options.canary ? [3] : [3, 2, 1]) {
    await lab.setup({ ...options.fixture, at: [-10, -9.5], facing: count === 2 ? 0 : Math.PI / 2, nocked: true });
    bindKnown('crimsonFlight');
    buildHotbar(G.player);
    const { key } = skillNamed('crimsonFlight');
    const away = new Vec3(-2, 1, -16);
    await lab.step(1, () => pressing(key, away, true));
    if (G.player.casting || G.player.cooldownLeft('crimsonFlight') > 0) problems.push('cast without a target');
    const pack = [[-6, -9.5], [-2, -8], [-1, -13.5]].slice(0, count).map(([x, z]) => {
      const spot = new Vec3(x, 0, z);
      return { foe: lab.spawnFoe('husk', spot), spot };
    });
    await lab.until(() => pack.every(({ foe }) => !foe.spawning), 180, 'the pack never rose');
    const hold = () => {
      for (const { foe, spot } of pack) {
        foe.cd = 99;
        foe.life = 100000;
        foe.pos.copy(spot);
      }
    };
    hold();
    // Tap and hold near the farther foe. With one foe, aim wide to check the launch before it turns.
    const aim = count > 1 ? pack[1].spot.clone().add(new Vec3(0.9, 0, 0.45)) : away;
    await lab.step(12, () => ({ aim }), hold);
    const hits: number[] = [];
    for (const { spot, foe } of pack) {
      if (G.arena.obstacles.some(o => o.h > 0.8 && Math.hypot(o.x - spot.x, o.z - spot.z) < o.r + foe.radius))
        throw new Error('the flight fixture placed a foe in cover');
    }
    let release: Vec3 | undefined, drift: number | undefined;
    let frames = 0, trail = 0, far = 0;
    const find = (name: string) => G.scene.getObjectByName(name);
    setLogSink((hit) => {
      if (hit.dealt && hit.skill.impl === 'crimsonFlight' && hit.amount > 0)
        hits.push(pack.findIndex(({ foe }) => foe === hit.foe));
    });
    try {
      for (let i = 0; i < 390; i++) {
        await lab.step(1, () => pressing(key, aim, i < (count === 2 ? 92 : 2)), hold);
        if (i === 2 && G.player.casting?.skill.def.impl !== 'crimsonFlight')
          problems.push(`the shot never began (${G.player.refused})`);
        const arrow = find('crimson-arrow'), wake = find('crimson-wake');
        if (arrow?.visible) {
          if (!release) {
            const { pos, facing } = G.player;
            const yaw = Math.atan2(aim.x - pos.x, aim.z - pos.z);
            if (Math.cos(facing - yaw) < 0.98) problems.push('Ranger faced away from the release aim');
          }
          frames++;
          release ??= arrow.position.clone();
          const dx = arrow.position.x - release.x, dz = arrow.position.z - release.z;
          if (drift === undefined && Math.hypot(dx, dz) >= 1) {
            const yaw = Math.atan2(dx, dz), wanted = Math.atan2(aim.x - release.x, aim.z - release.z);
            drift = Math.acos(Math.cos(yaw - wanted)) * 180 / Math.PI;
          }
          if (options.canary && wake) wake.visible = false;
          if (wake?.visible) trail++;
          if (hits.length && hits.length < 8) far = Math.max(far, arrow.position.distanceTo(pack[0].spot));
        }
        if (options.film) {
          moments.push(await lab.screen(`flight-${i}`));
          i++; // lab.screen advances a tick
        } else if (!options.canary && (frames === 11 || frames === 46 || frames === 83) && arrow?.visible) {
          moments.push(await lab.screen(`flight-${count}-${frames}`));
        }
        if (frames && !wake && !arrow) break;
      }
    } finally { setLogSink(null); }
    lines.push(`${count} foes, hits ${hits.join(' ')}, flight ${frames} frames, wake ${trail}`);
    lines.push(`release off aim: ${drift?.toFixed(2)} degrees`);
    if (drift === undefined || drift > 3) problems.push('launch missed the aim');
    if (count > 1 && hits[0] !== 1) problems.push('ignored the farther foe under the aim');
    if (hits.length !== 8 || hits.includes(-1) || new Set(hits.slice(0, count)).size !== count)
      problems.push('wrong pass count or target order');
    if (frames < (options.film ? 45 : 60) || (count === 1 && far < 2)) problems.push('arrow did not loop back');
    if (!trail || trail !== frames) problems.push('missing wake');
    if (find('crimson-arrow') || find('crimson-wake')) problems.push('effect left in scene');
  }
  if (options.canary) {
    const found = problems.indexOf('missing wake');
    if (found < 0) problems.push('missed hidden wake');
    else problems.splice(found, 1);
  }
  return { text: lines.join('\n'), problems, moments };
}
