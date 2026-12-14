// A repeatable spectator shot of actual held LMB against a live group.
// Keep simulation at 60 Hz and sample every other frame. --pictures scouts
// the very same take at half-second intervals before recording it in full.
import { G } from '../../../src/state';
import { render, showOverlays, showPanels } from '../../../src/core/renderer';
import type { CleaveOptions } from './cleave';
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi';
import { clearLane, laneClear, waysOf } from './lanes';
import { bindKnown } from './cast';
import { canvasOf, readOpaque } from './pixels';
import { playInto } from '../../../src/core/audio';
import { wavBytes } from './soundMeasure';
import { breaches, measureBody } from '../../../src/entities/models/anatomy';
import { CleaveInputs } from './cleaveInputs';
import { drawnHand } from './range';
import { strikingParts } from './cleaveTurns';

export function capture(lab: Lab, eye: Vec3, focus: Vec3, index: number, controls: CleaveInputs): Pictured {
  const c = G.camera, pos = c.position.clone(), q = c.quaternion.clone(), fov = c.fov;
  const drawing = lab.drawing;
  try {
    lab.drawing = true;
    showPanels(false);
    showOverlays(false);
    c.position.copy(eye);
    c.lookAt(focus);
    c.fov = 40;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    render();
    const frame = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
    controls.paint(frame);
    return { label: String(index).padStart(4, '0'), notes: [], tiles: [
      { view: 'fight', width: frame.width, height: frame.height, png: frame.toDataURL('image/jpeg', 0.96) },
    ] };
  } finally {
    showOverlays(true);
    showPanels(true);
    lab.drawing = drawing;
    c.position.copy(pos);
    c.quaternion.copy(q);
    c.fov = fov;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }
}

// Step the game's own sound graph with the film. Otherwise the live audio
// clock advances while the GPU is read back and hits drift off their frames.
export async function showcase(lab: Lab, options: CleaveOptions): Promise<Report & { audio: string }> {
  const rate = 48000, end = options.weapon === 'Maul' ? 228 : options.weapon === 'Greataxe' ? 276 : 228;
  const audio = new OfflineAudioContext(2, rate * end / 60, rate);
  let rendered: Promise<AudioBuffer> | undefined;
  let restore: (() => void) | undefined;
  const advance = async (i: number) => {
    if (!i) { restore = playInto(audio); return; }
    const boundary = audio.suspend(i / 60);
    if (rendered) void audio.resume();
    else rendered = audio.startRendering();
    await boundary;
  };
  try {
    const result = await fight(lab, options, end, advance);
    void audio.resume();
    const buffer = await rendered!;
    const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
    const bytes = wavBytes(channels, rate);
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return { ...result, audio: btoa(text) };
  } finally {
    restore?.();
  }
}

async function fight(lab: Lab, options: CleaveOptions, end: number, advance: (i: number) => Promise<void>): Promise<Report> {
  const weapon = options.weapon ?? 'Sword', dual = weapon === 'Sword', mace = weapon === 'Mace';
  const heavy = weapon === 'Maul' || mace;
  if (!dual && !heavy && weapon !== 'Greataxe') throw new Error('lab: choose Sword, Greataxe, Mace or Maul');
  await lab.showOn({ width: 1600, height: 900, ratio: 1 });
  await lab.setup({ gear: dual ? 'dual' : mace ? 'oneHanded' : 'twoHanded', weapon, wear: ['chest', 'hands'], rarity: 'legendary', yaw: 0 });
  const space = { long: 15, wide: 5 };
  const lane = clearLane([12, 14], 0, space);
  if (!laneClear(lane.at, lane.facing, space)) throw new Error('lab: showcase lane obstructed');
  const { forward, left } = waysOf(lane.facing);
  const at = (z: number, x: number) => new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(forward, z).addScaledVector(left, x);
  const hero = lab.player;
  hero.place(at(5, 0), lane.facing);
  bindKnown('cleave');
  const pack = dual ? [[10, 0], [11, -2], [12, 2], [2, 0], [1, -2], [14, 0]]
    : heavy ? [[10, 0]] : [[10, 0], [10, -2], [11, 2], [13, 0], [14, 3]];
  const foes = pack.map(([z, x], i) => lab.spawnFoe(heavy && !i || !dual && i === 3 ? 'brute' : 'husk', at(z, x)));
  await lab.until(() => foes.every(f => !f.spawning), 180, 'no live pack');
  const moments: Pictured[] = [], hits: number[] = [];
  const focus = hero.pos.clone().addScaledVector(forward, 1);
  const faults = new Map<string, string>();
  const impacts: { gap: number; deepest: number; recoil: number; frame: number }[] = [];
  const controls = new CleaveInputs(weapon);
  const hands = { L: drawnHand(lab.joints.handL), R: drawnHand(lab.joints.handR) };
  const aim = foes[0].pos.clone();
  // Movement is in the player's top-down view at yaw zero. The spectator
  // camera moves independently and has no effect on steering.
  const keysFor = (v: Vec3) => [
    ...(Math.abs(v.x) > 0.38 ? [v.x > 0 ? 'd' : 'a'] : []),
    ...(Math.abs(v.z) > 0.38 ? [v.z > 0 ? 's' : 'w'] : []),
  ];
  const run = keysFor(forward), strafe = keysFor(left);
  let victim = foes[0];
  let queued = hero.casting, tap = -20;
  for (let i = 0; i < end; i++) {
    await advance(i);
    const living = foes.filter(f => f.alive);
    if (!victim.alive && living.length) victim = living.sort((a, b) => a.pos.distanceTo(hero.pos) - b.pos.distanceTo(hero.pos))[0];
    const lives = foes.map(f => f.life);
    if (dual && hits.length === 2 && foes[3].alive) victim = foes[3];
    aim.lerp(victim.pos, 0.45);
    const keys = i < 16 && !heavy ? run : !dual && !heavy && hits.length === 2 ? strafe : [];
    // Queue each Greataxe hit with a separate press. The two other
    // takes keep the button down continuously until the last foe falls.
    const c = hero.casting;
    if (i === 9 || (c && c !== queued && c.dur - c.t < 0.1 && hits.length < 6)) {
      tap = i;
      queued = c;
    }
    const input = { aim, m0: living.length > 0 && (dual || heavy ? i >= 9 : i - tap < 9), keys };
    await lab.step(1, () => input);
    for (const b of breaches(measureBody(lab.joints, hands), 5)) {
      if (!faults.has(b.name)) faults.set(b.name, b.name + ' ' + b.by.toFixed(1) + '° at ' + i + 'f');
    }
    const contact = foes.some((f, n) => f.life < lives[n]);
    if (contact) hits.push(i);
    if (heavy && foes[0].alive) {
      const part = strikingParts(lab)[0];
      const foe = foes[0], c = hero.casting;
      if (part && c?.fired && c.t - c.fireAt < 0.18) {
        // The centre of the visible drum, against the Brute's body
        // cylinder with a rounded crown. Also check the drawn reaction.
        const centre = part.hand.clone().lerp(part.tip, mace ? 0.65 / 0.74 : 0.99 / 1.12).add(hero.obj.position);
        const above = Math.max(0, centre.y - foe.worldY - foe.height + foe.radius);
        const gap = Math.hypot(centre.x - foe.pos.x, above, centre.z - foe.pos.z) - foe.radius;
        if (contact) impacts.push({ gap, deepest: gap, recoil: 0, frame: i });
        const hit = impacts[impacts.length - 1];
        if (hit) {
          if (gap < hit.deepest) { hit.deepest = gap; hit.frame = i; }
          const up = new Vec3(0, 1, 0).applyQuaternion(foe.model.root.quaternion);
          hit.recoil = Math.max(hit.recoil, Math.hypot(up.x, up.z));
        }
      }
    }
    controls.read(i, input, lab, contact);
    const t = i / end;
    const centre = hero.pos.clone().lerp(victim.pos, 0.34);
    centre.y = hero.obj.position.y + (heavy ? 1.06 : 0.86);
    if (!i) focus.copy(centre);
    focus.lerp(centre, 0.12);
    if (i % (options.pictures ? 30 : 2)) continue;
    const angle = dual ? 2.35 - 1.45 * t : heavy ? 2.44 - 1.02 * t : 1.65 + 0.85 * t;
    const distance = dual ? 6.2 : heavy ? 6.35 : 6.6;
    const eye = focus.clone().addScaledVector(left, distance * Math.sin(angle)).addScaledVector(forward, distance * Math.cos(angle));
    eye.y += dual ? 4.7 - 2.7 * t : heavy ? 1.95 + 0.65 * t : 2.3 + 2.1 * t;
    moments.push(capture(lab, eye, focus, i / 2, controls));
  }
  const text = weapon + ' ' + moments[0].tiles[0].width + 'x' + moments[0].tiles[0].height
    + ', contacts at 60 Hz ' + hits.join('/') + ', kills ' + foes.filter(f => !f.alive).length + ' ' + [...faults.values()].join(', ');
  const problems = hits.length < 3 || !hero.alive ? ['incomplete fight'] : [];
  problems.push(...faults.values());
  if (heavy && impacts.length < 2) problems.push('missing surviving Brute hits');
  const caught = (gap: number, deepest: number, recoil: number) => gap <= 0.28 && deepest > -0.19 && recoil > 0.055;
  const report = impacts.map(({ gap, deepest, recoil, frame }, i) => {
    if (!caught(gap, deepest, recoil)) problems.push('Brute contact ' + (i + 1));
    return 'hit ' + (i + 1) + ' clearance ' + gap.toFixed(2) + ' m, min ' + deepest.toFixed(2)
      + ' m at ' + frame + 'f, reaction ' + (Math.asin(recoil) * 180 / Math.PI).toFixed(1) + '°';
  });
  if (heavy && options.canary && (caught(0, -0.5, 0.1) || caught(0, 0, 0))) problems.push('missed pass-through or absent recoil');
  return { text: [text, ...report].join('\n'), problems, moments };
}
