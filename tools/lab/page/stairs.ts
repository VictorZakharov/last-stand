// A planted foot on the landing says nothing about the legs on the intervening steps.
import type { Lab, Pictured, Report } from './lab';
import { setTunes } from './tunes';
import { Vec3 } from './sceneApi.ts';
import { stand, viewAs } from './houses';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { CRACK, CRACK_OUT, STAIR } from '../../../src/data/sunkenTrials';
import { STEP_RISE, TERRACE } from '../../../src/data/village';
import { LOFT } from '../../../src/data/houses/home';
import { enterRoom } from '../../../src/game/rooms';
import { openRuinsForPage } from '../../../src/game/trialsQuest';
import { setAloft } from '../../../src/world/ground';
import { bootOf, leastMoved, placed } from './bootSlip';
import { holdHour } from '../../../src/game/clock';
import { capture } from './cleaveShowcase';
import { measureBody, ROM } from '../../../src/entities/models/anatomy';
import type { LegIK } from '../../../src/entities/models/ik';

/** Movement setup for checking foot contact on stairs. */
export interface StairOptions { pictures: boolean; canary: boolean; script: boolean; film?: boolean; sample?: boolean }

/** Keep the player's camera position, including the pull-in under a low
 * ceiling, but frame the whole figure down to the supporting foot. */
function stepPicture(lab: Lab, index: number): Pictured {
  const camera = G.camera, turn = camera.quaternion.clone(), fov = camera.fov;
  const middle = G.player.obj.getWorldPosition(new Vec3());
  middle.y += 0.92;
  try {
    camera.lookAt(middle);
    camera.fov = Math.max(32, 360 / Math.PI * Math.atan2(1.43, middle.distanceTo(camera.position)));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    return capture(lab, index, null, false, 0.88);
  } finally {
    camera.quaternion.copy(turn);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }
}

/** Follow the stairs along z. Read the final skeleton after both the body and legs have moved. */
export async function walkStairs(lab: Lab, options: StairOptions): Promise<Report> {
  if (options.script) {
    // LegIK selects its solver at construction, before setup applies ordinary fixture tunes.
    setTunes({ 'legsRust.on': [0] });
    await lab.setup();
  }
  if (options.film) await lab.showOn({ width: 960, height: 540, ratio: 1 });
  if (G.arena.place !== 'village' || G.mode !== 'menu') await toVillage(lab);
  holdHour(12);
  openRuinsForPage();
  await viewAs(lab, 'third');
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const j = lab.joints;
  const boots = [j.ankleL, j.ankleR].map(foot => bootOf(foot, j.root));
  const walk = async (name: string, x: number, top: number, bottom: number, height: number, down: boolean,
    finish: 'run' | 'reverse' | 'release' = 'run') => {
    const reverse = finish === 'reverse', short = finish === 'release';
    const from = down ? top : bottom, to = down ? bottom : top;
    const dir = Math.sign(to - from), facing = dir < 0 ? Math.PI : 0;
    if (name === 'loft') setAloft(down);
    await stand(lab, [x, from], facing);
    faceCamera(facing);
    settleCamera(G.player.pos);
    const start = G.player.obj.position.y;
    const label = name + (down ? '-down' : '-up') + (finish === 'run' ? '' : '-' + finish);
    // Read the tops of the visible stones. The Sunken Stair uses a ramp for
    // collision, and the height grid interpolates across the other risers.
    const count = name === 'sunken' ? STAIR.steps : name === 'loft' ? LOFT.stair.steps : TERRACE.high / STEP_RISE;
    const foot = name === 'sunken' ? CRACK.z - (count - 1) * STAIR.tread
      : name === 'loft' ? LOFT.stair.foot : TERRACE.stairFoot;
    const tread = name === 'sunken' ? STAIR.tread : name === 'loft'
      ? (LOFT.stair.foot - LOFT.front) / count : (TERRACE.stairFoot - TERRACE.front) / count;
    // The hall has a long, unobstructed landing at both ends. Keep running
    // past the edge so a second slowdown on level ground is visible.
    const through = !short && name === 'hall';
    const end = to + (through ? 2.4 * dir : 0);
    const exitDir = reverse ? -dir : dir;
    const exit = down !== reverse ? foot : foot + exitDir * (count - 1) * tread;
    let crossed = 0, lastStair = 0, lastPose = 0, speedOut = 0, speedFar = 0, flatAir = 0;
    const level = (z: number) => {
      const n = Math.ceil((z - foot) * Math.sign(top - bottom) / tread - 1e-6);
      return (name === 'sunken' ? -height : 0) + Math.max(0, Math.min(count, n)) * height / count;
    };
    let running = 0, stride = 0, slow = 0;
    let turn = 0, slip = 0, back = 0, slippedAt = 0;
    const last: Vec3[][] = [[], []];
    const marks = new Set<number>();
    let knee = -Infinity, ankle = -Infinity, rear = -Infinity, closest = Infinity, f = 0;
    let settled = 0, extension = 0;
    let depth = 0, air = 0, flight = 0, gap = 0, bump = 0, velocity = 0, previous = 0;
    let worst = '', bumpAt = '', extendedAt = '';
    let kneeSpeed = 0, kneeFrame = 0, angleL = 0, angleR = 0;
    const steps: string[] = [];
    let stood = false;
    for (; f < 420 && settled < 30; f++) {
      if (reverse && (turn || (G.player.pos.z - (top + bottom) / 2) * dir >= 0)) turn++;
      if (settled || (reverse ? turn > 1 && (G.player.pos.z - from) * dir <= 0.12
        : (end - G.player.pos.z) * dir <= 0.12)) settled++;
      const resting = turn && !down && turn <= 36;
      const input = { keys: settled || resting ? [] : [turn ? 's' : 'w'] };
      const z = G.player.pos.z;
      await lab.step(1, () => input);
      if (turn === 36 && !down && Math.abs(G.player.pos.z - z) < 0.001 &&
        level(z) > level(bottom) && level(z) < level(top)) stood = true;
      if (finish === 'run' && options.film && (!options.sample || name === 'hall') && f % 2 === 0) {
        moments.push(stepPicture(lab, moments.length));
      }
      j.root.updateWorldMatrix(true, true);
      const angles = measureBody(j);
      const change = Math.max(Math.abs(j.kneeL.rotation.x - angleL), Math.abs(j.kneeR.rotation.x - angleR));
      if (f && change > kneeSpeed) {
        kneeSpeed = change;
        kneeFrame = f;
      }
      angleL = j.kneeL.rotation.x;
      angleR = j.kneeR.rotation.x;
      const ik = j.root.userData.legs as LegIK;
      const pass = j.root.userData.stairPass;
      const past = (G.player.pos.z - exit) * exitDir;
      if (past > 0 && (!reverse || turn)) {
        crossed++;
        if (j.root.userData.onStairs) lastStair = past;
        if (pass) lastPose = past;
        const speed = (G.player.pos.z - z) * exitDir * 60;
        if (crossed === 7) speedOut = speed;
        if (through && !settled && past >= 2) speedFar = Math.max(speedFar, speed);
      }
      if (pass?.weight === 1) {
        running++;
        stride += Math.abs(G.player.pos.z - z) * 60;
        if (turn && (G.player.pos.z - z) * dir < 0) back++;
      }
      const phase = ik.contacts.map(foot => foot.state[0] + Math.round(foot.t * 10)).join('/');
      steps.push(`${f} ${phase} ${Math.round(angleL * 180 / Math.PI)}/${Math.round(angleR * 180 / Math.PI)}`);
      const pelvis = j.hips.getWorldPosition(new Vec3()).y;
      if (f > 1 && Math.abs(pelvis - previous - velocity) > bump) {
        bump = Math.abs(pelvis - previous - velocity);
        bumpAt = `${f} (phase ${pass?.s.toFixed(2) ?? '-'}, weight ${pass?.weight.toFixed(2) ?? '-'})`;
      }
      velocity = pelvis - previous;
      previous = pelvis;
      let clearance = Infinity;
      const angle = Math.min(angles['hipL.flexion'], angles['hipR.flexion']);
      if (angle < extension) {
        extension = angle;
        extendedAt = `${f} (${phase}, ${past.toFixed(2)} m past edge, weight ${pass?.weight ?? '-'})`;
      }
      for (const side of ['L', 'R'] as const) {
        const hip = j[`thigh${side}`].getWorldPosition(new Vec3());
        const k = j[`knee${side}`].getWorldPosition(new Vec3());
        const a = j[`ankle${side}`].getWorldPosition(new Vec3());
        const i = side === 'L' ? 0 : 1;
        const sole = placed(boots[i], j[`ankle${side}`]);
        const age = pass ? ((pass.s - i) % 2 + 2) % 2 : 0;
        if (pass?.weight === 1 && age > 0.1 && age < 0.66) {
          const over = (p: Vec3) => p.y - level(p.z);
          const moved = leastMoved(sole, last[i], over);
          if (moved > slip) slippedAt = pass.s;
          slip = Math.max(slip, moved);
          for (const p of sole) {
            if (Math.abs(over(p)) < 0.02) marks.add(level(p.z));
          }
        }
        last[i] = sole;
        for (const p of sole) {
          const off = p.y - level(p.z);
          clearance = Math.min(clearance, off);
          if (-off > depth) {
            depth = -off;
            const treadAt = (p.z - foot) * Math.sign(top - bottom) / tread;
            worst = side + f + ' step ' + treadAt.toFixed(2) + ' phase ' + (pass?.s ?? 0).toFixed(2)
              + ' w' + (pass?.weight ?? 0).toFixed(2);
          }
        }
        if (options.canary && f === 25 && side === 'L') a.copy(hip);
        knee = Math.max(knee, k.y - hip.y);
        ankle = Math.max(ankle, a.y - hip.y);
        if ((a.z - hip.z) * dir < -0.1) rear = Math.max(rear, a.y - hip.y);
        closest = Math.min(closest, hip.distanceTo(a));
      }
      air = clearance > 0.02 ? air + 1 : 0;
      // On the extended section of flat road a full run at 6 m/s has
      // about 0.15 s of flight between contacts (ik.ts, RUN_CONTACT).
      if (crossed && past > 0.5 && !j.root.userData.onStairs) flatAir = Math.max(flatAir, air);
      else if (air > flight) {
        slow = f;
        flight = air;
      }
      gap = Math.max(gap, clearance);
      const picture = down ? name === 'sunken' && [24, 36, 48, 60].includes(f) : [32, 44, 55, 69, 93].includes(f);
      if (finish === 'run' && options.pictures && picture) {
        // The stair walls hide the legs from the side. Hide the masonry only for this picture.
        const village = G.arena.shownGroup();
        const shown = village.visible;
        village.visible = false;
        try {
          moments.push(lab.picture(`${label}-${f}`, ['left'], [], { distance: 4.2 }));
        } finally { village.visible = shown; }
      }
    }
    const rise = (G.player.obj.position.y - start) * (down ? -1 : 1);
    lines.push(`${label} run ${running} frames at ${(stride / Math.max(1, running)).toFixed(2)} m/s, last air ${slow}`);
    lines.push(`${label} quickest knee ${(kneeSpeed * 180 / Math.PI).toFixed(1)} deg at ${kneeFrame}`);
    if (kneeSpeed > Math.PI / 10) {
      const near = steps.slice(Math.max(0, kneeFrame - 3), kneeFrame + 3);
      lines.push(`${label} bends ${near.join(', ')}`);
    }
    lines.push(`${label} sole below tread ${(depth * 100).toFixed(1)} cm at ${worst}, `
      + `both boots up ${flight} frames, highest gap ${(gap * 100).toFixed(1)} cm, `
      + `peak hip change ${(bump * 100).toFixed(1)} cm/frame² at ${bumpAt}`);
    lines.push(`${label}: ${f} frames, ${rise.toFixed(2)} m, least distance below hip (m): knee ${(-knee).toFixed(2)}, `
      + `ankle ${(-ankle).toFixed(2)}, trailing ankle ${(-rear).toFixed(2)}, shortest leg ${closest.toFixed(2)}`);
    if (!(Math.abs(rise - (reverse ? 0 : height)) < 0.1 && settled === 30)) problems.push(label + ' missed landing');
    if (![knee, ankle, rear, closest, extension].every(Number.isFinite)) problems.push(label + ' incomplete stride');
    if (extension < ROM['hip.flexion'][0] - 5) {
      problems.push(`${label} hip flexion ${extension.toFixed(1)} degrees at ${extendedAt}`);
    }
    if (!options.canary) {
      lines.push(`${label} landing: last stair pose ${lastPose.toFixed(2)} m, stair mode ${lastStair.toFixed(2)} m, `
        + `speed after 0.1 s ${speedOut.toFixed(2)} m/s` + (through ? `, run-out ${speedFar.toFixed(2)} m/s` : ''));
      if (crossed < 7 || lastPose > 0.36 || lastStair > 0.5) problems.push(label + ' late return to flat ground');
      if (through) {
        lines.push(`${label} flat run airborne ${flatAir} frames`);
        if (speedFar < 5 || speedOut < tread * (down ? 4.8 : 8) + 0.5) problems.push(label + ' slow on landing');
      }
      if (flatAir > 11) problems.push(label + ' excessive flight on flat ground');
      lines.push(`${label} contacts ${marks.size}, stance travel ${(slip * 1000).toFixed(1)} mm/frame`
        + ` at ${slippedAt.toFixed(2)}, return ${back}`);
      if (reverse && back < 10) problems.push(label + ' never ran back');
      if (reverse && !down && !stood) problems.push(label + ' never stopped on a step');
      if (!reverse && stride / running < tread * (down ? 4.3 : 7.2)) problems.push(label + ' below running pace');
      const expected = down ? count + 1 : Math.floor(count / 2) + 1;
      if (!reverse && marks.size < expected) problems.push(label + ' missed a foot placement');
      if (running < 25) problems.push(`${label} never ran the flight`);
      if (slip > 0.005) problems.push(`${label} planted sole slid at phase ${slippedAt.toFixed(2)}`);
      if (kneeSpeed > Math.PI / 10) problems.push(`${label} abrupt knee turn at ${kneeFrame}`);
      if (depth > 0.04) problems.push(`${label} boot through tread at ${worst}`);
      if (flight > 6) problems.push(`${label} both soles off the steps for ${flight} frames`);
    }
    // The knee can come level with the hip on a high step. The heel must stay well below it,
    // particularly on descent, and the shin should never fold right back against the thigh.
    const folded = ankle > -0.25 || (down && rear > -0.32) || knee > 0.05 || closest < 0.35;
    if (folded !== options.canary) problems.push(label + (options.canary ? ' missed folded leg' : ' folded into body'));
  };
  for (const down of [true, false]) {
    await walk('sunken', CRACK.x, CRACK.z + CRACK_OUT, CRACK.z - STAIR.steps * STAIR.tread - 0.48,
      STAIR.steps * STAIR.rise, down);
    await walk('hall', TERRACE.x, TERRACE.front - 1, TERRACE.stairFoot + 1, TERRACE.high, down);
  }
  // Also release on the original short landing in both directions.
  for (const down of [true, false]) {
    await walk('hall', TERRACE.x, TERRACE.front - 1, TERRACE.stairFoot + 1, TERRACE.high, down, 'release');
  }
  await stand(lab, [0, 10], Math.PI);
  enterRoom('home');
  for (let i = 0; G.arena.room !== 'home' && i < 600; i++) {
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  if (G.arena.room !== 'home') {
    problems.push('Homestead never opened');
    return { text: lines.join('\n'), problems, moments };
  }
  // Turn immediately on the way down. On the way up, stop and settle before reversing.
  const centre = (LOFT.stair.x0 + LOFT.stair.x1) / 2;
  for (const reverse of [false, true]) {
    for (const down of [false, true]) {
      await walk('loft', centre, LOFT.front - 0.6, LOFT.stair.foot + 0.9, LOFT.top, down, reverse ? 'reverse' : 'run');
    }
  }
  return { text: lines.join('\n'), problems, moments };
}
