// A repeatable spectator shot of actual held LMB against a live group.
// Keep simulation at 60 Hz and sample every other frame. --pictures scouts
// the very same take at half-second intervals before recording it in full.
import { dazedField } from '../../../src/fx/dazed';
import { frameParts } from '../../../src/perf/sceneParts';
import { screenShakeOn, setScreenShake } from '../../../src/core/screenShake';
import { G } from '../../../src/state';
import { Poise, Recoil } from '../../../src/entities/impact';
import { cleaveContacts } from '../../../src/combat/skills/cleave';
import { SwingPath } from '../../../src/combat/swingPath';
import { CAMERA, POISE } from '../../../src/data/balance';
import { time } from '../../../src/dev/index';
import { syncCrowdUnder } from '../../../src/engine/crowd';
import { render, setZoom, settleCamera, showOverlays, showPanels } from '../../../src/core/renderer';
import type { CleaveOptions } from './cleave';
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi';
import { clearLane, laneClear, waysOf } from './lanes';
import { bindKnown } from './cast';
import { canvasOf, readOpaque } from './pixels';
import { playInto } from '../../../src/core/audio';
import { wavBytes } from './soundMeasure';
import { breaches, measureBody } from '../../../src/entities/models/anatomy';
import { ContactReview } from './cleaveContacts';
import { AnatomyReview } from './cleaveAnatomy';
import { trackDrive } from './cleaveDrive';
import { inspectPair } from './cleavePhysics';
import { aimInView, CleaveInputs } from './cleaveInputs';
import { drawnHand } from './range';
import { strikingParts } from './cleaveTurns';

// A pop between casts can leave the same final pose, turn and swing
// distance. Compare the rendered joint to its neighbours 1/60 s away
// on both clocks. Keep contact itself out of this recovery measure.
function turnContinuity(trace: Vec3[][], hits: number[], incoming: number[], factor: number) {
  const names = ['hips', 'head', 'left wrist', 'right wrist', 'root'];
  const errors = names.map(() => ({ cm: 0, frame: 0 }));
  for (const n of [1, 2, 4, 5]) {
    const end = n === 1 || n === 4 ? hits[n + 1] - 5 * factor : hits[n] + 12 * factor;
    for (let i = hits[n] + 4 * factor; i <= Math.min(end, trace.length - factor - 1); i++) {
      if (incoming.some(hit => Math.abs(hit - i) <= factor)) continue;
      for (let j = 0; j < names.length; j++) {
        const middle = trace[i - factor][j].clone().lerp(trace[i + factor][j], 0.5);
        const cm = 100 * middle.distanceTo(trace[i][j]);
        if (cm > errors[j].cm) errors[j] = { cm, frame: i };
      }
    }
  }
  return {
    text: errors.map(({ cm, frame }, i) => {
      const at = trace[frame]?.[i];
      const coords = (p: Vec3) => [p.x, p.y, p.z].map(n => Math.round(100 * n)).join('/');
      const velocities = at && frame >= factor && cm > (i < 2 ? 3 : 6)
        ? ' steps ' + coords(at.clone().sub(trace[frame - factor][i])) + ' to '
          + coords(trace[frame + factor][i].clone().sub(at)) + ' cm' : '';
      return names[i] + ' ' + cm.toFixed(1) + 'cm at ' + frame + 'f' + velocities;
    }).join(', '),
    worst: errors.reduce((a, b) => a.cm > b.cm ? a : b).frame,
    fault: errors.some(({ cm }, i) => cm > (i < 2 ? 3 : 6)),
  };
}

/** A clean plate hides the blended passes for readback only. Simulation and input still run. */
export function capture(lab: Lab, eye: Vec3, focus: Vec3, index: number, controls: CleaveInputs,
  gameview = false, plain = false, physics?: ReturnType<typeof inspectPair>): Pictured {
  const hidden = plain ? frameParts().filter(p => /^(the particles |what's blended:)/.test(p.name)
    && /\(\d+\)$/.test(p.name)) : [];
  const c = G.camera, pos = c.position.clone(), q = c.quaternion.clone(), fov = c.fov;
  const drawing = lab.drawing;
  try {
    lab.drawing = true;
    showPanels(false);
    showOverlays(false);
    for (const part of hidden) part.change(false);
    if (plain) dazedField.clear();
    if (!gameview) {
      c.position.copy(eye);
      c.lookAt(focus);
      c.fov = 40;
    }
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    render();
    const frame = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
    controls.paint(frame, gameview);
    physics?.draw(frame);
    return { label: String(index).padStart(4, '0'), notes: [], tiles: [
      { view: 'fight', width: frame.width, height: frame.height, png: frame.toDataURL('image/jpeg', 0.96) },
    ] };
  } finally {
    for (const part of hidden) part.change(true);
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

function loneSword(options: CleaveOptions) {
  return (options.weapon ?? 'Sword') === 'Sword' && options.styles.length === 1 && options.styles[0] === 'oneHanded';
}

// Step the game's own sound graph with the film. Otherwise the live audio
// clock advances while the GPU is read back and hits drift off their frames.
export async function showcase(lab: Lab, options: CleaveOptions): Promise<Report & { audio: string }> {
  const fullDuel = loneSword(options) && !options.encounter && !options.receive;
  const isolated = options.encounter === 'study' ? await import('./cleaveStudy') : undefined;
  const frames = isolated ? isolated.studyFrames(options.quarter) : fullDuel ? 432
    : !options.weapon || options.weapon === 'Greataxe' || options.weapon === 'Axe' || options.weapon === 'Sword' ? 276 : 228;
  const rate = 48000, end = frames * (options.quarter ? 4 : 1);
  const scale = time.scale;
  const shake = screenShakeOn();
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
    if (options.plain) setScreenShake(false);
    const step = options.plain ? async () => {} : advance;
    const result = isolated ? await isolated.study(lab, options, step) : await fight(lab, options, end, step);
    if (options.plain) return { ...result, audio: '' };
    void audio.resume();
    const buffer = await rendered!;
    const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
    const bytes = wavBytes(channels, rate);
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return { ...result, audio: btoa(text) };
  } finally {
    time.scale = scale;
    if (options.plain) setScreenShake(shake);
    restore?.();
  }
}

async function fight(lab: Lab, options: CleaveOptions, end: number, advance: (i: number) => Promise<void>): Promise<Report> {
  const weapon = options.weapon ?? 'Sword', mace = weapon === 'Mace';
  const single = loneSword(options);
  const dual = (weapon === 'Sword' && !single) || weapon === 'Axe';
  const heavy = weapon === 'Maul' || mace;
  if (!single && !dual && !heavy && weapon !== 'Greataxe') throw new Error('lab: choose Sword, Axe, Greataxe, Mace or Maul');
  const factor = options.quarter ? 4 : 1;
  const width = options.quarter ? options.gameview ? 1280 : 960 : 1600;
  void window.__labProgress?.('Cleave opening the arena');
  await lab.showOn({ width, height: width * 9 / 16, ratio: 1 });
  // Look across the exchange. At full zoom a foe between the camera
  // and the Warrior covered his hands and disappeared under the keys.
  const reversal = options.turns && dual && !options.receive;
  const encounter = options.encounter ?? (single ? 'brute' : undefined);
  const corner = encounter === 'corner', brute = encounter === 'brute';
  const solo = !!encounter && !corner;
  const slam = mace || brute;
  const cameraYaw = reversal ? Math.PI / 4 : single ? -Math.PI / 2 : 0;
  await lab.setup({ gear: dual ? 'dual' : mace || single ? 'oneHanded' : 'twoHanded', weapon,
    wear: ['chest', 'hands'], rarity: 'legendary', yaw: cameraYaw });
  const space = { long: 15, wide: 5 };
  const lane = clearLane([12, 14], 0, space);
  if (!laneClear(lane.at, lane.facing, space)) throw new Error('lab: showcase lane obstructed');
  const { forward, left } = waysOf(lane.facing);
  const at = (z: number, x: number) => new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(forward, z).addScaledVector(left, x);
  const hero = lab.player;
  if (single && (hero.weaponStyle !== 'oneHanded' || hero.gear.weapon !== 'Sword' || hero.gear.offWeapon)) {
    throw new Error('lab: missing the single Sword with empty off hand');
  }
  hero.place(at(5, 0), lane.facing);
  if (options.gameview) {
    setZoom(CAMERA.minZoom);
    settleCamera(hero.pos);
  }
  bindKnown('cleave');
  const drive = reversal || corner ? trackDrive(lab, factor) : undefined;
  const physics = options.physics || options.legacy ? inspectPair(lab, factor, !!options.legacy) : undefined;
  let paid = 0, opener = false;
  const miss = options.encounter === 'miss';
  const anatomy = new AnatomyReview();
  const review = weapon === 'Sword' ? new ContactReview() : undefined;
  let lastPaid = hero.casting;
  let previousYaw = hero.facing, turned = 0;
  // A turning camera or a new wrist path can disguise a stationary,
  // upright spin. Measure the visible rig during the live rear switch.
  const entry = new Vec3(), across = new Vec3();
  const trace: Vec3[][] = [];
  const incoming: number[] = [];
  let head = 0, drop = 0, travelAcross = 0, open = 0;
  // Give the lone Sword an approach as well as the point-blank
  // encounter. Explicit encounters keep their shared starting marks.
  const approach = single && !options.encounter && !options.receive;
  const mark = approach ? 9.2 : 7.1;
  const pack = options.receive ? [[slam ? 7.6 : 6.38, 0]]
    : corner ? [[9.5, 0], [8, 4.8], [8, -4.8]]
    : solo ? [[miss ? 1 : mark, 0]]
    : reversal ? [[9.5, 0], [0.5, 0], [14, 0]]
    : dual ? [[10, 0], [11, -2], [12, 2], [2, 0], [1, -2], [14, 0]]
    : heavy ? [[10, 0]] : [[10, 0], [10, -2], [11, 2], [13, 0], [14, 3]];
  const foes = pack.map(([z, x], i) => lab.spawnFoe((heavy || brute) && !i || !dual && i === 3 ? 'brute' : 'husk', at(z, x)));
  if (options.receive) foes[0].cd = 0;
  await lab.until(() => foes.every(f => !f.spawning), 180, 'no live pack');
  if (options.receive) {
    hero.guardUntil = 0;
    await lab.until(() => !!foes[0].action, 120, 'no incoming attack');
  }
  // A Brute's slam can also kill a husk. Only the Warrior's paid
  // contacts belong to his attack, support, damage and reaction checks.
  const struck = new Set<number>();
  foes.forEach((foe, n) => {
    const take = foe.takeDamage.bind(foe);
    foe.takeDamage = (amount, info) => {
      const damage = take(amount, info);
      if (info?.by === hero && damage > 0) struck.add(n);
      return damage;
    };
  });
  const moments: Pictured[] = [], hits: number[] = [];
  const focus = hero.pos.clone().addScaledVector(forward, 1);
  const faults = new Map<string, string>();
  const directions: number[] = [];
  const carry: number[] = [], travel: number[] = [], finish: number[] = [];
  const attempts: string[] = [], sections: string[] = [], centres: string[] = [];
  const lastHit = foes.map(() => -Infinity);
  const wind: { t: number; points: Vec3[] }[] = [];
  const lean = (f: typeof foes[number]) => new Vec3(0, 1, 0).applyQuaternion(f.model.root.quaternion);
  // Compare actual joints in the body's frame. A shove across the
  // arena, a white flash or tipping the entire model must score zero.
  const jointsOf = (f: typeof foes[number]) => {
    const j = f.hasRig && f.model.joints;
    if (!j) return [];
    syncCrowdUnder(f.model.root);
    return [j.head, j.handL, j.handR, j.shoulderL, j.shoulderR, j.hips].map(node => j.root.worldToLocal(node.getWorldPosition(new Vec3())));
  };
  const responses: { start: number; index: number; before: Vec3[]; head: number; hand: number;
    shoulder: number; initialHip: number; sink: number }[] = [];
  let cancelled = 0, staggered = 0;
  const impacts: { gap: number; posedGap?: number; deepest: number; recoil: number; frame: number; first: number;
    start: number; at: Vec3; creep: number; roll: number }[] = [];
  const controls = new CleaveInputs(single ? 'Single sword' : weapon, options.quarter);
  const hands = { L: drawnHand(lab.joints.handL), R: drawnHand(lab.joints.handR) };
  const aim = solo ? at(mark, 0) : foes[0].pos.clone();
  // Project the same run onto the player's keys, even when filming
  // from the independent spectator camera.
  const screen = waysOf(cameraYaw);
  const keysFor = (v: Vec3) => {
    const x = v.dot(screen.left), z = v.dot(screen.forward);
    return [...(Math.abs(x) > 0.38 ? [x > 0 ? 'd' : 'a'] : []),
      ...(Math.abs(z) > 0.38 ? [z > 0 ? 's' : 'w'] : [])];
  };
  const run = keysFor(forward), strafe = keysFor(left);
  let victim = foes[0];
  let queued = hero.casting, tap = -20;
  let held = false, hurt = -1, resumed = -1, lost = 0, dip = 0;
  let incomingCast = hero.casting;
  const heroHead = () => lab.joints.root.worldToLocal(lab.joints.head.getWorldPosition(new Vec3()));
  let beforeHead = heroHead();
  time.scale = 1 / factor;
  for (let i = 0; i < end; i++) {
    await advance(i);
    if (i % (30 * factor) === 0) void window.__labProgress?.(weapon + ' at ' + i + '/' + end + ' frames');
    const living = foes.filter(f => f.alive);
    if (!victim.alive && living.length) victim = living.sort((a, b) => a.pos.distanceTo(hero.pos) - b.pos.distanceTo(hero.pos))[0];
    const observe = review?.before(lab, foes);
    const beforeLife = hero.life;
    struck.clear();
    const lives = foes.map(f => f.life);
    const prior = foes.map(lean);
    const winding = foes.map(f => f.action?.name === 'slam' && f.action.events.some(event => !event.done));
    const before = foes.map(f => f.alive ? jointsOf(f) : []);
    const steady = foes.map(f => !f.dazed);
    const behind = foes[reversal || corner ? 1 : 3];
    if (dual && hits.length === 2 && behind?.alive) victim = behind;
    // The solo encounters share the opener's aim and input. On a
    // miss the foe approaches from behind. Acquire it on the release.
    if (!solo || opener || options.receive || approach) aim.lerp(victim.pos, 1 - 0.55 ** (1 / factor));
    // Run into the windup, then release movement for the plant.
    const keys = options.receive || (solo && !approach) ? [] : i < 16 * factor && !heavy ? run
      : !dual && !heavy && !single && hits.length === 2 ? strafe : [];
    // Queue each Greataxe hit with a separate press. The two other
    // takes keep the button down continuously until the last foe falls.
    const c = hero.casting;
    if (i === 9 * factor || (c && c !== queued && c.dur - c.t < 0.1 && hits.length < 6)) {
      tap = i;
      queued = c;
    }
    const point = options.gameview ? aimInView(hero.pos, aim) : aim;
    const input = { aim: point, m0: living.length > 0 && (dual || single || heavy ? i >= 9 * factor : i - tap < 9 * factor), keys };
    const start = c?.t ?? 0;
    if (options.receive) {
      const f = foes[0];
      if (f.action && f.def.windup - f.action.t <= (slam ? 0.14 : 0.08)) held = true;
      input.m0 = held && f.alive;
      if (hurt < 0) beforeHead = heroHead();
    }
    const restore = drive?.observe();
    try {
      await lab.step(1, () => input);
    } finally {
      restore?.();
    }
    for (let n = 0; n < foes.length; n++) if (!struck.has(n)) lives[n] = foes[n].life;
    const posedGap = (heavy || single) && struck.has(0) && cleaveContacts(hero).some(hit => hit.posed)
      ? anatomy.impactGap(lab, 0) : undefined;
    observe?.(i, options.canary, struck, posedGap);
    anatomy.sample(lab, foes, i, factor);
    drive?.sample();
    if (reversal) {
      if (hero.life < beforeLife) incoming.push(i);
      const { hips, head, handL, handR } = lab.joints;
      trace.push([hips, head, handL, handR, lab.joints.root].map(j => j.getWorldPosition(new Vec3())));
    }
    const yaw = hero.facing - previousYaw;
    if ((reversal || corner) && hits.length === 2) {
      if (i === hits[1] + 1) {
        entry.copy(hero.pos);
        across.set(Math.cos(previousYaw), 0, -Math.sin(previousYaw));
        head = heroHead().y;
      }
      turned += Math.atan2(Math.sin(yaw), Math.cos(yaw));
      if (Math.abs(turned) > 0.35 && Math.abs(turned) < 2.55) {
        drop = Math.max(drop, head - heroHead().y);
        travelAcross = Math.max(travelAcross, hero.pos.clone().sub(entry).dot(across) * Math.sign(turned));
        const { handL, handR } = lab.joints;
        open = Math.max(open, handL.getWorldPosition(new Vec3()).distanceTo(handR.getWorldPosition(new Vec3())));
      }
    }
    previousYaw = hero.facing;
    const active = hero.casting;
    if (!active || c !== active) wind.length = 0;
    const contact = foes.some((f, n) => f.life < lives[n]);
    if (active?.fired && !opener) {
      opener = true;
      if (miss && (contact || hits.length)) faults.set('whiff', 'paid damage on the intended miss');
    }
    paid += foes.filter((f, n) => f.life < lives[n]).length;
    if (contact) for (const [n, foe] of foes.entries()) {
      if (foe.life >= lives[n]) continue;
      const edge = cleaveContacts(hero).find(s => s.foe === foe);
      if (!edge) {
        faults.set('touch', 'damage outside a measured contact at ' + i + 'f #' + n + ' during ' + active?.motion?.cut);
        continue;
      }
      const { impact, slice, hand, point } = edge;
      const sweep = active?.motion?.cut === 'wheel' || active?.motion?.cut === 'reverse';
      const valid = single ? !impact && hand === 0 && (sweep ? slice >= 0.06 : slice >= 0.22 && (edge.draw ?? 0) >= 0.06)
        : heavy ? !slice && impact >= 0.025
        : weapon === 'Sword' ? !impact && slice >= 0.06 : impact >= 0.025 || slice >= 0.045;
      if (!valid) {
        faults.set('material', 'wrong contact type');
      }
      sections.push(i + 'f ' + (hand ? 'L' : 'R') + Math.round(1000 * slice) + '/' + Math.round(1000 * impact)
        + '@' + Math.round(100 * (point.y - foe.worldY)) + (single && !sweep ? ' draw ' + Math.round(1000 * (edge.draw ?? 0)) : ''));
    }
    const first = contact && lastPaid !== active;
    physics?.sample(i, paid, first);
    if (first) {
      lastPaid = active;
      if (active?.motion) drive?.contact(active.motion.side, options.canary);
    }
    if (active?.motion && (first || active !== lastPaid)) {
      // A crossing finisher can pay with either hand. Follow the same
      // piece of the actual contacting blade back through its windup.
      const hand = (first ? cleaveContacts(hero)[0]?.hand : undefined) ?? (dual && active.motion.side < 0 ? 1 : 0);
      const points = strikingParts(lab).map(blade => hero.obj.worldToLocal(blade.point.add(hero.obj.position)));
      const point = points[hand];
      if (point) {
        if (first) {
          const span = (time: number) => Math.max(0, ...wind.filter(p => active.t - p.t <= time).map(p => p.points[hand]?.distanceTo(point) ?? 0));
          attempts.push(i + 'f ' + (hand ? 'L ' : 'R ') + span(0.175).toFixed(2) + '/' + span(0.065).toFixed(2));
          travel.push(span(0.175));
          finish.push(span(0.065));
        }
        if (active.fired && !first && start < active.fireAt) {
          const gap = Math.hypot(hero.pos.x - victim.pos.x, hero.pos.z - victim.pos.z) - victim.radius;
          centres.push(i + 'f ' + active.motion.cut + ' gap ' + gap.toFixed(2) + ' m, reach '
            + Math.hypot(point.z, point.x).toFixed(2) + ' m, height ' + point.y.toFixed(2) + ' m');
        }
        wind.push({ t: active.t, points });
      }
    }
    if (options.receive) {
      if (hurt < 0 && hero.life < hero.stats.maxLife) {
        hurt = i;
        incomingCast = c;
        if (!c || c.fired || (slam ? !hero.interrupted || !!hero.casting : hero.casting !== c)) {
          faults.set('exchange', 'blow failed to catch the windup');
        }
      }
      if (hurt >= 0 && i - hurt <= 12 * factor) {
        dip = Math.max(dip, beforeHead.distanceTo(heroHead()));
        if (c && c === incomingCast) lost += Math.max(0, G.dt - (c.t - start));
      }
      if (hurt >= 0 && resumed < 0 && hero.casting && hero.casting !== incomingCast) resumed = i;
    }
    for (const b of breaches(measureBody(lab.joints, hands), 5)) {
      if (!faults.has(b.name)) faults.set(b.name, b.name + ' ' + b.by.toFixed(1) + '° at ' + i + 'f');
    }
    if (first) hits.push(i);
    if (contact && (dual || mace || single)) foes.forEach((f, n) => {
      if (f.life >= lives[n] || !f.alive) return;
      if (i - lastHit[n] < 0.6 * 60 * factor) carry.push(Math.hypot(prior[n].x, prior[n].z));
      lastHit[n] = i;
      if (f.dazed && steady[n]) {
        staggered++;
        if (winding[n] && !f.action) cancelled++;
      }
      responses.push({ start: i, index: n, before: before[n], head: 0, hand: 0, shoulder: 0, initialHip: 0, sink: 0 });
    });
    for (const r of responses) {
      const f = foes[r.index];
      if (i - r.start > 10 * factor || !f.alive) continue;
      const now = jointsOf(f);
      if (!now.length) continue;
      // A packed foe may only have borrowed its live skeleton on contact.
      if (!r.before.length) { r.before = now; continue; }
      if (i - r.start < factor) {
        r.shoulder = Math.max(r.shoulder, now[3].distanceTo(r.before[3]), now[4].distanceTo(r.before[4]));
        r.initialHip = r.before[5].y - now[5].y;
      }
      r.sink = Math.max(r.sink, r.before[5].y - now[5].y);
      if (i - r.start > 6 * factor) continue;
      r.head = Math.max(r.head, now[0].distanceTo(r.before[0]));
      r.hand = Math.max(r.hand, now[1].distanceTo(r.before[1]), now[2].distanceTo(r.before[2]));
    }
    if ((dual || mace || single) && contact) {
      foes.forEach((f, n) => {
        if (f.life >= lives[n] || !f.alive || !f.hasRig || !c?.motion || c.motion.cut === 'overhead') return;
        // A return can start while the victim still leans the other way.
        // Check the change in world lean on this exact frame.
        const up = lean(f).sub(prior[n]);
        const line = f.pos.clone().sub(hero.pos).normalize();
        directions.push((up.x * line.z - up.z * line.x) * c.motion.side / Math.max(0.0001, Math.hypot(up.x, up.z)));
      });
    }
    if (heavy && foes[0].alive) {
      const part = strikingParts(lab)[0];
      const foe = foes[0], c = hero.casting;
      if (part && c?.fired && c.t - c.fireAt < 0.18) {
        // The centre of the visible drum, against the Brute's body
        // cylinder with a rounded crown. Also check the drawn reaction.
        const centre = part.hand.clone().lerp(part.tip, mace ? 0.65 / 0.74 : 0.99 / 1.12).add(hero.obj.position);
        const above = Math.max(0, centre.y - foe.worldY - foe.height + foe.radius);
        const gap = Math.hypot(centre.x - foe.pos.x, above, centre.z - foe.pos.z) - foe.radius;
        const up = new Vec3(0, 1, 0).applyQuaternion(foe.model.root.quaternion);
        const tilt = Math.hypot(up.x, up.z);
        const relative = centre.clone().sub(foe.pos);
        if (contact) impacts.push({ gap, posedGap, deepest: gap, recoil: 0, frame: i, first: tilt,
          start: i, at: relative, creep: 0, roll: foe.model.root.rotation.z });
        const hit = impacts[impacts.length - 1];
        if (hit && i - hit.start < 0.18 * 60 * factor) {
          if (gap < hit.deepest) { hit.deepest = gap; hit.frame = i; }
          hit.recoil = Math.max(hit.recoil, tilt);
          if (i - hit.start <= factor) hit.creep = Math.max(hit.creep, relative.distanceTo(hit.at));
        }
      }
    }
    controls.read(i, input, lab, contact);
    const t = i / end;
    const centre = hero.pos.clone().lerp(victim.pos, 0.34);
    centre.y = hero.obj.position.y + (heavy ? 1.06 : 0.86);
    if (!i) focus.copy(centre);
    focus.lerp(centre, 1 - 0.88 ** (1 / factor));
    if (options.metrics || i % (options.pictures ? 30 * factor : 2)) continue;
    const angle = reversal ? 1.03 : options.receive && mace ? -1.82 - 0.55 * t : options.receive ? 1.16 + 0.77 * t
      : dual ? 2.35 - 1.45 * t : mace ? 1.82 + 0.51 * t : heavy ? 2.44 - 1.02 * t : 1.65 + 0.85 * t;
    const distance = options.receive ? mace ? 6.3 : 4.5 : dual ? 6.2 : mace ? 5.6 : heavy ? 6.35 : 6.6;
    const eye = focus.clone().addScaledVector(left, distance * Math.sin(angle)).addScaledVector(forward, distance * Math.cos(angle));
    eye.y += reversal ? 3.65 : options.receive ? 1.85 + 1.2 * t : dual ? 4.7 - 2.7 * t : mace ? 2.9 + t : heavy ? 1.95 + 0.65 * t : 2.3 + 2.1 * t;
    moments.push(capture(lab, eye, focus, i / 2, controls, options.gameview, options.plain, options.physics ? physics : undefined));
  }
  const text = (single ? 'Single sword' : weapon) + ' ' + (options.metrics ? 'measurements' : moments[0].tiles[0].width + 'x' + moments[0].tiles[0].height)
    + ', contacts at ' + 60 * factor + ' Hz ' + hits.join('/') + ', kills ' + foes.filter(f => !f.alive).length + ' ' + [...faults.values()].join(', ');
  const problems = hits.length < ((options.receive || solo) && (dual || (single && !brute)) ? 2 : 3) || !hero.alive ? ['incomplete fight'] : [];
  problems.push(...faults.values());
  if (reversal && Math.abs(turned) < 2.6) problems.push('missing rear switch');
  if (reversal) {
    const lowPass = (sink: number, step: number, span: number) => sink >= 0.24 && step >= 0.16 && span >= 0.78;
    if (!lowPass(drop, travelAcross, open)) problems.push('missing low turn');
    if (options.canary && (lowPass(0, 0.3, 1) || lowPass(0.4, 0, 1) || lowPass(0.4, 0.3, 0.3))) {
      problems.push('missed upright, pinned or closed turn');
    }
  }
  if (travel.length !== hits.length || finish.some(m => m < 0.18)
    || travel.some(m => m < (dual ? 0.46 : heavy && !mace ? 0.85 : 0.62))) {
    problems.push('damage without a swing');
  }
  if ((mace && !carry.length) || carry.some(v => v < 0.004)) problems.push('reset between hits');
  if (options.canary) {
    const path = (d: number, arc: number, stop: number) => {
      const test = new SwingPath();
      test.sample(0, new Vec3(), new Vec3(), 0.62);
      test.sample(0.05, new Vec3(d, 0, 0), new Vec3(0, arc, 0), 0.62);
      return test.sample(0.05 + stop, new Vec3(d, 0, 0), new Vec3(0, arc, 0), 0.62);
    };
    if (!path(1, 0.5, 0.01) || path(0, 0, 0.01) || path(1, 0, 0.01) || path(0.1, 0.5, 0.01)
      || path(1, 0.5, 0.1)) problems.push('swing gate missed a tap, slide or stalled windup');
    const r = new Recoil();
    r.add({ at: 0, hold: 0.04, down: false }, 0.8, 1, 0, true);
    const before = { ...r.sample(0.11, 0) };
    r.add({ at: 0.11, hold: 0.04, down: false }, 0.8, -1, 0, false);
    r.sample(0.11, 0);
    if (before.twist !== r.twist || before.load !== r.load || before.catchStep !== r.catchStep
      || before.trail !== r.trail || !(r.sample(0.21, 0).twist > 0) || r.sample(1.1, 0).load) {
      problems.push('opposing hit reset or failed to redirect the ongoing reaction');
    }
  }
  const reacts = (values: number[]) => values.length >= 2 && values.every(v => v > 0.45);
  if ((mace || dual || single) && !reacts(directions)) problems.push('wrong recoil direction');
  if (options.canary && (reacts([0.8, 0]) || reacts([0.8, -0.8]))) problems.push('missed inert or reversed target');
  if (heavy && impacts.length < 2) problems.push('missing surviving Brute hits');
  const caught = (gap: number, deepest: number, recoil: number) => gap <= 0.28 && deepest > -0.19 && recoil > 0.055;
  // Measure contact onset above the belt. Whole-body tilt penalised
  // a planted reaction and passed a statue pivoting at the ankles.
  const coupled = (shoulder: number, creep: number) => shoulder > 0.025 && creep < 0.12;
  const report = impacts.map(({ gap, posedGap, deepest, recoil, frame, first, creep, roll }, i) => {
    // On a posed hit the old upright body can be far behind the
    // leaning target. Require the drawn head to be within 5 cm of
    // the moving link, retaining the depth and recoil checks.
    if (posedGap !== undefined && !(Math.abs(posedGap) <= 0.05)) problems.push('posed hit off body ' + (i + 1));
    if (!caught(posedGap ?? gap, deepest, recoil)) problems.push('Brute contact ' + (i + 1));
    if (mace && !coupled(responses[i]?.shoulder ?? 0, creep)) problems.push('late reaction or sliding contact ' + (i + 1));
    return 'hit ' + (i + 1) + (posedGap === undefined ? '' : ' posed gap ' + posedGap.toFixed(3) + ' m') + ' clearance ' + gap.toFixed(2) + ' m, min ' + deepest.toFixed(2)
      + ' m at ' + frame + 'f, reaction ' + (Math.asin(first) * 180 / Math.PI).toFixed(1)
      + '→' + (Math.asin(recoil) * 180 / Math.PI).toFixed(1) + '°, roll ' + roll.toFixed(2)
      + ', contact drift ' + Math.round(100 * creep) + ' cm';
  });
  if (mace && options.canary && (coupled(0, 0) || coupled(0.1, 0.4))) problems.push('missed late or sliding hit');
  if (heavy && options.canary && (caught(0, -0.5, 0.1) || caught(0, 0, 0))) problems.push('missed pass-through or absent recoil');
  anatomy.report(report, problems, options.canary, single);
  physics?.report(report, problems, paid, options.canary, !!reversal || corner);
  if (solo && !opener) problems.push('missing opener');
  if (corner) {
    const degrees = Math.round(Math.abs(turned) * 180 / Math.PI);
    report.push('side switch between blows 2 and 3 ' + degrees + '°');
    if (degrees < 65 || degrees > 115 || foes.some(f => f.alive)) problems.push('missing corner exchange');
  }
  if (drive) {
    report.push('support / early hip turn / hip travel / shoulder travel ' + drive.rows.join(', '));
    if (drive.rows.length !== hits.length) problems.push('unmeasured strike');
    problems.push(...drive.faults);
  }
  if (review) {
    report.push(review.report());
    problems.push(...review.faults);
  }
  if (centres.length) report.push('Centre before a paid contact ' + centres.join(', '));
  report.push('Slice/impact (mm) @ height (cm) ' + sections.join(', '));
  report.push('pre-contact swing / final 65 ms (m) ' + attempts.join(', '));
  if (reversal) report.push('turn between blows 2 and 3 ' + Math.round(turned * 180 / Math.PI) + '°');
  if (reversal && hits.length < 6) problems.push('missing second reversal');
  if (reversal && hits.length >= 6) {
    const flow = turnContinuity(trace, hits, incoming, factor);
    report.push('turn midpoint error ' + flow.text + ', received hits at ' + incoming.join('/') + 'f');
    if (flow.fault) problems.push('abrupt turn ' + flow.text + ' ' + drive?.around(flow.worst));
    if (options.canary) {
      const i = hits[1] + 7 * factor;
      const broken = trace.slice();
      broken[i] = trace[i].map(p => p.clone());
      broken[i][2].y += 0.25;
      if (!turnContinuity(broken, hits, incoming, factor).fault) problems.push('missed one-frame hand pop');
    }
  }
  if (reversal) report.push('head drop / lateral step / hand span (cm) '
    + [drop, travelAcross, open].map(m => Math.round(m * 100)).join('/'));
  if (mace || dual || single) {
    report.push('lean carried into next hit (deg) ' + carry.map(v => (Math.asin(v) * 180 / Math.PI).toFixed(2)).join('/'));
    report.push('arc alignment ' + directions.map(r => r.toFixed(2)).join('/')
      + ', first shoulder / later hip drop (cm) ' + responses.map(r =>
        Math.round(100 * r.shoulder) + '/' + Math.round(100 * (r.sink - r.initialHip))).join(' '));
    if (!responses.some(r => r.sink - r.initialHip > 0.04)) problems.push('legs took no weight');
    report.push(staggered + ' staggers, ' + cancelled + ' slams interrupted, head/hand cm within 100 ms '
      + responses.map(r => Math.round(r.head * 100) + '/' + Math.round(r.hand * 100)).join(' '));
    if (!staggered || (mace && (staggered !== 1 || (!options.receive && !cancelled)))) problems.push('wrong staggers or slam interruption');
    const visible = (head: number, hand: number) => head > 0.08 && hand > 0.14;
    if (!responses.length || responses.some(r => !visible(r.head, r.hand))) problems.push('rigid victim');
    if (options.canary && visible(0, 0)) problems.push('missed rigid victim');
    if (options.canary) {
      const guard = new Poise();
      const test = (at: number) => guard.take(at, POISE.strike, POISE.warrior, 1.25);
      const first = test(0), second = test(0.55);
      if (!(first > 0 && second > first && second < 1 && test(1.1) === 1 && test(1.65) === 0 && test(5) === first)) {
        problems.push('poise buildup, protection or recovery failed');
      }
    }
  }
  if (options.receive) {
    const resume = (resumed - hurt) / (60 * factor);
    report.push('incoming at ' + hurt + 'f, head motion ' + Math.round(100 * dip) + ' cm, lost '
      + Math.round(lost * 1000) + ' ms, next cast after ' + Math.round(1000 * resume) + ' ms');
    const answered = (motion: number, delay: number, next: number) => motion > (slam ? 0.13 : 0.06)
      && (slam ? next >= 0.30 && next < 0.4 : delay > 0.03 && delay < 0.09);
    if (hurt < 0 || !incomingCast || incomingCast.fired === slam || hits[0] <= hurt
        || !answered(dip, lost, resume)) problems.push('bad interruption or slow');
    if (options.canary && (answered(0, lost, resume) || answered(dip, 0, 0))) problems.push('missed inert hero');
    // After the last picture, try a fully absorbed blow and two more
    // on the same frame. Only the first unguarded one may take time.
    if (options.canary) {
      const strike = () => hero.takeDamage(1, 'physical', foes[0].pos, slam ? 'heavy' : 'light');
      hero.ward = { amount: 100, t: 1 };
      const saved = strike();
      hero.ward = null;
      const first = strike(), second = strike();
      if (!saved?.absorbed || saved.blow || !first?.blow || !second?.taken || second.blow) {
        problems.push('ward or repeat-hit protection failed');
      }
    }
  }
  return { text: [text, ...report].join('\n'), problems, moments };
}
