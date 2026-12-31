// `lab village --only yardContain` (issue #1193): the training yard's fence holds skills. Aimed/placed casts
// aimed outside it refuse (red preview, no cast); what flies across it fades within `YARD_FADE` past it and deals
// nothing out there; the roaming Maelstrom stays inside it. `canary` holds the fence off, as before the fix, which
// must fail every line of it.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { YARD, yardToWorld, yardClamp, YARD_FADE, yardClearance } from '../../../src/data/village';
import { yardAimBlocked, yardHarmAt, holdYardOff } from '../../../src/game/yardBounds';
import { SKILL_IMPLS } from '../../../src/combat/skills/index';
import { CLASSES } from '../../../src/data/classes/index';
import { spawnProjectile, updateProjectiles, clearProjectiles } from '../../../src/combat/projectiles';
import { groundHeight } from '../../../src/world/ground';
import { standAt } from './villageSeeThrough';
import { viewBy } from './villageHallCull';
import { viewMode } from '../../../src/core/renderer';
import type { SkillDef } from '../../../src/types';

/** What the check found, as the village's checks report it. */
interface Checked { lines: string[]; problems: string[]; caught: boolean | null; moments?: Pictured[] }

/** A skill def with `impl` in any class's bar. */
function defOf(impl: string): SkillDef | null {
  for (const cls of Object.values(CLASSES)) {
    const found = cls.skills.find((s) => s.impl === impl);
    if (found) return found as SkillDef;
  }
  return null;
}

/** The placed casts that must refuse an aim outside the fence, and the channels that must not start there. */
const PLACED = ['blink', 'starfall', 'strawman', 'stormcall'];
const CHANNELS = ['arrowRain', 'voidLance'];

/** Check that the yard fence contains the training encounter. */
export async function yardContain(lab: Lab, canary: boolean): Promise<Checked> {
  holdYardOff(canary);
  const keptView = viewMode();
  const moments: Pictured[] = [];
  try {
    await viewBy(lab, 'top');
    const [cx, cz] = yardToWorld(0, 0);
    const [ox, oz] = yardToWorld(0, -YARD.halfZ - 2);
    const [ix, iz] = yardToWorld(0, 2);
    const facing = Math.atan2(ox - cx, oz - cz);
    const stood = await standAt(lab, new Vec3(cx, 0, cz), facing);
    if (!stood)
      return {
        lines: ['yardContain: the hero could not stand in the yard'],
        problems: ['yardContain: no stand'],
        caught: null,
        moments,
      };
    await lab.step(5);
    const player = G.player;
    const lines: string[] = [];
    const problems: string[] = [];
    const outside = new Vec3(ox, 0, oz), inside = new Vec3(ix, 0, iz);

    // placed casts refuse outside, allow inside
    for (const impl of PLACED) {
      const def = defOf(impl);
      const behaviour = (
        SKILL_IMPLS as Record<string, { canCast?: (p: unknown, d: SkillDef, t: Vec3) => boolean }>
      )[impl];
      if (!def || !behaviour?.canCast) {
        lines.push(`yardContain: ${impl} has no canCast to hold`);
        continue;
      }
      const out = behaviour.canCast(player, def, outside);
      const inn = behaviour.canCast(player, def, inside);
      lines.push(
        `yardContain: ${impl} aimed 2 m past the fence ${out ? 'casts' : 'refuses'} (inside: ` +
        `${inn ? 'casts' : 'refuses'})`
      );
      if (out) problems.push(`yardContain: ${impl} casts aimed outside the yard's fence`);
      if (!inn) problems.push(`yardContain: ${impl} refuses an aim inside the yard`);
    }
    // channels do not start aimed outside
    for (const impl of CHANNELS) {
      const def = defOf(impl);
      const behaviour = (SKILL_IMPLS as Record<string, { canStart?: (p: unknown, d: SkillDef) => boolean }>)[impl];
      if (!def || !behaviour?.canStart) {
        lines.push(`yardContain: ${impl} has no canStart to hold`);
        continue;
      }
      player.aim.set(ox, 0, oz);
      const out = behaviour.canStart(player, def);
      player.aim.set(ix, 0, iz);
      const inn = behaviour.canStart(player, def);
      lines.push(
        `yardContain: ${impl} starting aimed 2 m past the fence ${out ? 'starts' : 'refuses'} (inside: ` +
        `${inn ? 'starts' : 'refuses'})`
      );
      if (out) problems.push(`yardContain: ${impl} starts aimed outside the yard's fence`);
      if (!inn) problems.push(`yardContain: ${impl} refuses to start aimed inside the yard`);
    }
    // the aim helper agrees
    const blockedOut = yardAimBlocked(ox, oz),
      blockedIn = yardAimBlocked(ix, iz);
    lines.push(
      `yardContain: the aim 2 m past the fence is ${blockedOut ? 'blocked' : 'allowed'} (inside: ` +
      `${blockedIn ? 'blocked' : 'allowed'})`
    );
    if (!blockedOut) problems.push('yardContain: the aim outside the fence is not blocked');
    if (blockedIn) problems.push('yardContain: the aim inside the yard is blocked');
    if (!yardHarmAt(ix, iz)) problems.push('yardContain: harm inside the yard is held off');
    if (yardHarmAt(ox, oz - 2)) problems.push('yardContain: harm far outside the fence is allowed');

    moments.push(await lab.screen('the yard, aiming 2 m past its fence', [
      'placed casts refuse with a red preview, nothing casts',
    ]));

    // what flies across it ends within the fade band
    clearProjectiles();
    const from = new Vec3(cx, 1.4, cz);
    const way = new Vec3(ox - cx, 0, oz - cz).normalize();
    const shot = spawnProjectile({ pos: from, dir: way, speed: 18, radius: 0.3, life: 5, color: 0xffffff, by: player });
    let steps = 0;
    while (shot.alive && steps++ < 300) {
      updateProjectiles(1 / 60);
      await lab.step(1);
    }
    clearProjectiles();
    const endClear = yardClearance(shot.pos.x, shot.pos.z);
    lines.push(
      `yardContain: a shot fired at the fence ends ${endClear.toFixed(2)} m inside it (fade band ${YARD_FADE} m)`
    );
    if (endClear > 0.15 || endClear < -YARD_FADE - 0.15) {
      problems.push(
        `yardContain: a shot fired at the fence ended ${endClear.toFixed(2)} m inside it, past the fade band`
      );
    }
    moments.push(await lab.screen('the yard fence, a shot fired at it', [
      `it ends ${endClear.toFixed(2)} m inside the fence, fading within ${YARD_FADE} m`,
    ]));

    // the roaming storm stays inside it
    const [qx, qz] = yardToWorld(YARD.halfX + 2, 0);
    const [sx, sz] = yardClamp(qx, qz, 3.6);
    const stayClear = yardClearance(sx, sz);
    lines.push(`yardContain: the storm clamped with its radius stands ${stayClear.toFixed(2)} m inside the fence`);
    if (stayClear < 3.5) problems.push('yardContain: the clamped storm still reaches past the fence');

    // a dash aimed at the gate ends inside it (Bull Rush carried him out through the gate)
    const [dx0, dz0] = yardToWorld(YARD.gateAt, -YARD.halfZ + 1);
    const [ex0, ez0] = yardToWorld(0, 0), [gx0, gz0] = yardToWorld(0, -1);
    const glen = Math.hypot(gx0 - ex0, gz0 - ez0) || 1;
    const dashDir = new Vec3((gx0 - ex0) / glen, 0, (gz0 - ez0) / glen);
    player.place(new Vec3(dx0, groundHeight(dx0, dz0), dz0), Math.atan2(dashDir.x, dashDir.z));
    await lab.step(5);
    player.startDash(dashDir, 9, 1, { anim: 'charge', hold: 0.2 });
    await lab.until(() => !player.dash, 150, 'the gate dash never ended');
    await lab.step(5);
    const dashClear = yardClearance(player.pos.x, player.pos.z);
    lines.push(`yardContain: a dash at the gate ends ${dashClear.toFixed(2)} m inside the fence`);
    if (dashClear < 0)
      problems.push(`yardContain: a dash at the gate left the yard (${dashClear.toFixed(2)} m past the fence)`);
    moments.push(
      await lab.screen('a dash aimed out of the yard gate', [`it ends ${dashClear.toFixed(2)} m inside the fence`])
    );

    if (canary) return { lines, problems: [], caught: problems.length > 0, moments };
    return { lines, problems, caught: null, moments };
  } finally {
    holdYardOff(false);
    await viewBy(lab, keptView);
  }
}
