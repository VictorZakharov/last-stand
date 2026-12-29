// A full draw over the foes at a boss's crown. Read the same right shoulder the game's dev warning sees (#230).
import { G } from '../../../src/state';
import type { Lab, Pictured, Report } from './lab';
import { bossWithSmall } from './heldBoss';
import { bodyBreaches } from './range';
import type { ShotsOptions } from './shots';

const SETTLE = 20;
const MAX_FRAMES = 180;
const STRIDE = 3;
const LIMIT = 0.5;

/** Check the draw, release and reload separately so a bad fetch cannot be blamed on the aim. */
export async function drawArm(lab: Lab, options: ShotsOptions & { film?: boolean }): Promise<Report> {
  const [boss] = await bossWithSmall(lab, { at: [-11, -12], ...options.fixture }, 'third');
  const hero = G.player;
  if (hero.cls.id !== 'ranger') throw new Error('use --class ranger for a bow draw');
  const aim = boss.pos.clone().setY(boss.obj.position.y + boss.height * 1.8);
  const point = { aim, sight: aim };
  await lab.step(SETTLE, () => point);
  const moments: Pictured[] = [];
  const problems: string[] = [];
  const peaks = { fetch: 0, draw: 0, reload: 0 };
  let worst = 0;
  let at = '';
  let outside = 0;
  let released = false;
  let frame = 0;
  for (; frame < MAX_FRAMES; frame++) {
    if (hero.drawnFull) released = true;
    await lab.step(1, () => ({ ...point, m0: !released }));
    const cast = hero.casting;
    if (!cast && released) break;
    if (!cast) throw new Error('the Ranger never began the shot');
    const phase = released ? 'reload' : cast.t < (cast.nockT ?? 0) ? 'fetch' : 'draw';
    const shoulder = lab.joints.shoulderR;
    const saved = shoulder.quaternion.clone();
    if (options.canary && !frame) shoulder.rotation.set(0, Math.PI, 0);
    const { angles } = bodyBreaches(lab.joints);
    shoulder.quaternion.copy(saved);
    const error = angles['shoulderR.excess'];
    peaks[phase] = Math.max(peaks[phase], error);
    if (error > LIMIT) outside++;
    if (error > worst) {
      worst = error;
      const keys = ['elevation', 'plane', 'rotation'];
      const values = keys.map((k) => angles['shoulderR.' + k].toFixed(1));
      at = `frame ${frame}, ${phase}, ${keys.join('/')} ${values.join('/')}`;
    }
    if (options.film && frame % STRIDE === 0) {
      const label = String(frame / STRIDE).padStart(3, '0');
      const camera = { focus: 'chest' as const, distance: 3.4, facing: hero.facing - 0.4 };
      moments.push(lab.picture(label, ['right'], [], camera));
    }
  }
  if (!released || frame === MAX_FRAMES) problems.push('the shot never finished');
  if (Boolean(outside) !== options.canary) problems.push('unexpected draw shoulder result');
  const byPhase = Object.entries(peaks).map(([phase, n]) => `${phase} ${n.toFixed(2)}°`).join(', ');
  const text = `${boss.type} · shoulder out of range in ${outside}/${frame} frames · ${byPhase} · ${at}`;
  return { text, problems, moments };
}
