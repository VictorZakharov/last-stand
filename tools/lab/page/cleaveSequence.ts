// Keep the input, the planned pursuit and the actual poses on one clock.
import { stand, type CleaveOptions } from './cleave';
import type { Lab, Pictured, Report } from './lab';
import { strikingParts } from './cleaveTurns';

function record(lab: Lab, frames: Pictured[], name: string, i: number, aim: string, hits: number) {
  if (i % 3) return;
  const hero = lab.player, cast = hero.casting;
  const [shot] = lab.drawn([name === 'dual' ? 'plan' : 'rightHigh'], { distance: name === 'dual' ? 8 : 4.4 });
  const canvas = document.createElement('canvas');
  const width = canvas.width = 520, height = canvas.height = 456;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#10131b';
  ctx.fillRect(0, 0, width, height);
  const w = Math.round(400 * shot.canvas.width / shot.canvas.height);
  ctx.drawImage(shot.canvas, (width - w) / 2, 0, w, 400);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#ffdb92';
  ctx.fillText(name.toUpperCase() + '   ' + (i * window.__labClock.frame / 1000).toFixed(2) + 's    LMB held    aim ' + aim + '    hits ' + hits, 13, 423);
  ctx.fillStyle = '#fff';
  const state = !cast ? 'idle' : cast.fired ? 'release' : cast.t < (cast.run ?? 0) ? 'approach' : 'swing';
  const eta = cast && !cast.fired ? '    hit in ' + (cast.fireAt - cast.t).toFixed(2) + 's' : '';
  ctx.fillText(state + eta + '    speed ' + hero.vel.length().toFixed(1) + ' m/s', 13, 445);
  frames.push({ label: name + '-' + String(i / 3).padStart(3, '0'), notes: [],
    tiles: [{ view: shot.view, png: canvas.toDataURL(), width, height }] });
}

/** Ignore very small changes due to the fit of the grip. Return the actual
 *  turning points along one axis, including the two ends of the path. */
function turns(values: number[]) {
  const points = [0];
  let direction = 0, extreme = 0;
  for (let i = 1; i < values.length; i++) {
    const d = values[i] - values[extreme];
    if (direction && direction * d >= 0) extreme = i;
    else if (Math.abs(d) >= 0.14) {
      if (direction) points.push(extreme);
      direction = Math.sign(d);
      extreme = i;
    }
  }
  return [...points, values.length - 1];
}

export async function sequence(lab: Lab, options: CleaveOptions): Promise<Report> {
  const problems: string[] = [], lines: string[] = [], moments: Pictured[] = [];
  if (options.styles.includes('dual')) {
    const s = await stand(lab, 'dual', false, options.weapon ?? 'Sword', 9.6, true);
    // Call for the distant target, then come back to the one under our
    // nose once the next cut has committed to the long approach.
    let chase = s.hero.casting, changed = -1, idle = 0, longest = 0, plan = 0;
    for (let i = 0; i < 180; i++) {
      const far = s.blows.length === 1 && changed < 0;
      await s.step(far ? s.across : s.ahead, true);
      const c = s.hero.casting;
      if (far && c && !c.fired && c.form === 1 && c.t > 0.05) {
        chase = c;
        plan = c.run ?? 0;
        changed = i + 1;
      }
      if (changed >= 0 && !s.blows[1]) {
        idle = s.hero.vel.length() < 0.4 && (!c || c.t < (c.run ?? 0)) ? idle + 1 : 0;
        longest = Math.max(longest, idle);
      }
      if (options.film) record(lab, moments, 'dual', i, far ? 'far' : 'near', s.blows.length);
    }
    const delay = (s.blows[1]?.frame ?? Infinity) - changed;
    const late = (frames: number) => frames * window.__labClock.frame > 500;
    if (!chase || plan < 1 || changed < 1 || s.blows[1]?.dummy !== 0 || !chase.fired) problems.push('dual chase not redirected to near foe');
    if (late(delay) || longest > 12) problems.push('dual waited ' + delay + 'f after redirect, stationary approach ' + longest + 'f');
    if (options.canary && !late(delay + 60)) problems.push('missed delayed return');
    lines.push('dual plan ' + plan.toFixed(2) + 's, near at ' + changed + 'f, stationary approach ' + longest
      + 'f, damage ' + s.blows.map(b => b.frame).join('/') + 'f');
  }
  if (options.styles.includes('twoHanded')) {
    const s = await stand(lab, 'twoHanded', false, 'Maul', 0);
    const x: number[] = [], y: number[] = [], z: number[] = [];
    // On the frame between held casts the trail is off but the grip and
    // head are still drawn. Keep the same two joints through that frame.
    let blades = lab.model.swung?.slice();
    for (let i = 0; i < 306; i++) {
      await s.step(s.ahead, true);
      if (lab.model.swung?.length) blades = lab.model.swung.slice();
      const part = strikingParts(lab, blades)[0];
      if (!part) throw new Error('lab: missing Maul at ' + i);
      x.push(part.point.x * s.forward.z - part.point.z * s.forward.x);
      y.push(part.point.y);
      z.push(part.point.dot(s.forward));
      if (options.film) record(lab, moments, 'maul', i, 'near', s.blows.length);
    }
    const hits = s.blows.map(b => b.frame - 1);
    if (hits.length !== 6) problems.push('Maul expected six hits, saw ' + hits.length);
    if (s.hips.length) problems.push('Maul sequence ' + s.hips.join(', '));
    for (const [n, hit] of hits.entries()) {
      const axes = [x, y, z].map(axis => axis.slice(hit, (hits[n + 1] ?? y.length - 1) + 1));
      // Coming out of the third blow the head should travel to the
      // lifting shoulder once. It used to swing half a metre away first.
      if (n % 3 === 2) {
        const away = (across: number[]) => Math.max(...across.slice(0, 12)) - across[0] > 0.28;
        if (away(axes[0])) problems.push('Maul double-back after hit ' + (n + 1));
        const kink = axes[0].slice();
        kink[4] = kink[0] + 0.5;
        if (options.canary && !away(kink)) problems.push('missed double-back');
      }
      if (n + 1 < hits.length && turns(axes[0]).length > 4) problems.push('Maul extra lateral swing after ' + (n + 1));
      const arcs = axes.map(axis => turns(axis).map(i => (hit + i) + 'f ' + axis[i].toFixed(2)).join(' > '));
      lines.push('Maul ' + (n + 1) + ' across ' + arcs[0] + '\n  height ' + arcs[1] + '\n  reach ' + arcs[2]);
    }
  }
  if (!lines.length) throw new Error('lab: --sequence needs dual or twoHanded');
  return { problems, text: lines.join('\n'), moments };
}
