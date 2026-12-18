// Limited Vision through a turn and a stop. Read the contour from the game's sight texture.
import { Fog, Mesh, Vec3 } from './sceneApi.ts';
import type { Lab, Report, Pictured } from './lab';
import { G } from '../../../src/state';
import { readTrainingOpts } from '../../../src/types';
import { startRun } from '../../../src/game/run';
import { seenShareAt, seenWithin, SIGHT } from '../../../src/core/sight';
import { mistReach } from '../../../src/core/mist';
import { faceCamera, viewMode, viewSettled } from '../../../src/core/renderer';

// lab.useView skips the glide. Press V at normal speed and follow both banks through the switch.
async function mistViews(lab: Lab, film: boolean, canary: boolean, moments: Pictured[], problems: string[]) {
  const fog = G.scene.getObjectByName('Limited Vision');
  const layers = fog?.children.filter((child): child is Mesh => child instanceof Mesh);
  if (!fog?.visible || !layers || viewMode() !== 'top') throw new Error('no overhead fog');
  const banks = layers.filter(layer => layer.visible);
  if (banks.length < 2) throw new Error('missing overhead banks');
  function opacity(layer: Mesh): number {
    if (Array.isArray(layer.material)) throw new Error('expected one material per bank');
    return layer.visible ? layer.material.opacity : 0;
  }
  const last = layers.map(opacity);
  let jump = 0;
  let frame = 0;
  for (const view of ['third', 'first', 'top'] as const) {
    let gliding = false;
    for (let i = 0; i < 42; i++, frame++) {
      await lab.step(1, () => ({ keys: i === 0 ? ['v'] : [] }));
      if (!viewSettled()) gliding = true;
      const hide = canary && frame === 0;
      if (hide) banks[0].visible = false;
      for (const [index, layer] of layers.entries()) {
        const now = fog.visible ? opacity(layer) : 0;
        jump = Math.max(jump, Math.abs(now - last[index]));
        last[index] = now;
      }
      if (hide) banks[0].visible = true;
      if (film ? frame % 3 === 0 : i === 0 || i === 15 || i === 39) {
        moments.push(await lab.screenNow('switch-' + String(frame / 3).padStart(3, '0')));
      }
    }
    if (!gliding || !viewSettled() || viewMode() !== view) problems.push(`no camera glide to ${view}`);
    if (view === 'third' && banks.some(bank => !opacity(bank))) problems.push('lost the overhead fog at the shoulder');
  }
  if ((jump > 0.3) !== canary) problems.push(canary ? 'missed a disappearing bank' : 'switch popped the fog');
  return jump;
}

// Read the translucent front of the low bank relative to the local sight distance. A texture
// sliding across a fixed opening cannot pass, even when the sight rays themselves are drifting.
function bankReader(): () => number[] {
  const fog = G.scene.getObjectByName('Limited Vision');
  const low = fog?.children.find(child => child.visible && child.position.y < 1);
  if (!fog?.visible || !(low instanceof Mesh)) throw new Error('low mist never appeared');
  const { position, color } = low.geometry.attributes;
  // Main's painted plane has no advancing front. Still film it for the comparison.
  if (!color) return () => [];
  const stride = Number(low.geometry.parameters.widthSegments) + 1;
  let front = 0;
  for (let row = stride; row < position.count; row += stride) {
    if (Math.abs(color.getW(row) - 0.5) < Math.abs(color.getW(front) - 0.5)) front = row;
  }
  if (Math.abs(color.getW(front) - 0.5) > 0.15) throw new Error('no translucent bank to follow');
  return () => Array.from({ length: stride - 1 }, (_, i) => {
    const x = position.getX(front + i);
    const z = position.getZ(front + i);
    return Math.hypot(x, z) / mistReach(1, x, z);
  });
}

function contour(): number[] {
  const eye = SIGHT.uSightFrom.value;
  return Array.from({ length: 64 }, (_, i) => {
    const angle = i * Math.PI / 32;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    let near = 0;
    let far = 10;
    for (let j = 0; j < 10; j++) {
      const mid = (near + far) / 2;
      if (seenShareAt(eye.x + dx * mid, eye.y + dz * mid) > 0.5) near = mid;
      else far = mid;
    }
    return near;
  });
}

// Watch one sloping bank at eye level. A rising and falling horizon reads as water.
async function throughEyes(lab: Lab, film: boolean, canary: boolean): Promise<Report> {
  await lab.useView('first');
  faceCamera(Math.PI);
  await lab.step(60);
  const fog = G.scene.getObjectByName('Limited Vision');
  // The sky dome also has high vertices, but follows the lens instead of the ground.
  const slope = fog?.children.find(layer => layer.visible && layer instanceof Mesh
    && layer.position.y < 1 && layer.geometry.attributes.position.getY(0) > 1);
  if (!fog?.visible || !(slope instanceof Mesh)) throw new Error('missing first-person fog');
  const positions = slope.geometry.attributes.position;
  const start = lab.player.pos.clone();
  const moments: Pictured[] = [];
  const problems: string[] = [];
  const depth = G.scene.fog;
  if (!(depth instanceof Fog)) throw new Error('missing scene fog');
  const spread = canary ? 0.1 : depth.far - depth.near;
  const gradual = depth.near <= 1.5 && spread >= 5 && depth.far <= 9;
  if (gradual === canary) problems.push(canary ? 'missed an abrupt edge' : 'no gradual fade across the clearing');
  const height = positions.getY(0);
  let heave = 0;
  let moved = 0;
  for (let frame = 0; frame < 420; frame++) {
    const keys = frame >= 120 && frame < 186 ? ['d'] : frame >= 186 && frame < 234 ? ['s'] : [];
    const turn = frame >= 156 && frame < 246 ? -4 : 0;
    await lab.step(1, () => ({ keys, look: [turn, 0] }));
    if (viewMode() !== 'first' || !fog.visible || !slope.visible) throw new Error('lost first-person mist');
    const lift = canary && frame === 60 ? 1 : 0;
    heave = Math.max(heave, Math.abs(positions.getY(0) + lift - height));
    moved = Math.max(moved, lab.player.pos.distanceTo(start));
    if (frame % 3 === 0 && (film || frame % 60 === 0)) {
      moments.push(await lab.screenNow('eyes-' + String(frame / 3).padStart(3, '0')));
    }
  }
  if (moved < 4) problems.push('hero never crossed the mist');
  if ((heave > 0.15) !== canary) problems.push(canary ? 'missed a rising bank' : 'fog rose like a wave');
  const text = `First person, moved ${moved.toFixed(2)} m, vertical fog travel ${heave.toFixed(2)} m`;
  const fade = `distance fog from ${depth.near.toFixed(2)} to ${depth.far.toFixed(2)} m`;
  return { text: text + ', ' + fade, moments, problems };
}

/** Even rotated to its closest match, the opening should change shape as the hero crosses the room. */
export async function mistWalk(lab: Lab, canary: boolean, film = false, eyes = false): Promise<Report> {
  const moments: Pictured[] = [];
  const problems: string[] = [];
  G.arena.setBiome('crypt');
  await lab.setup({ at: [0, 0], yaw: 0 });
  lab.letWavesCome();
  startRun(1, true, null, false, readTrainingOpts({ trial: 'gauntlet', challenge: 'sight' }));
  G.run!.phase = 'fighting';
  G.run!.queue = [];
  G.run!.boss = null;
  lab.player.place(new Vec3(0, 0, 0), Math.PI);
  const foe = lab.spawnFoe('husk', new Vec3(0, 0, -3));
  Object.assign(foe, { speed: 0, spawning: 0.01 });
  await lab.step(150);
  if (G.mode !== 'run' || seenWithin() !== 6) throw new Error('Limited Vision never started');
  if (eyes) return throughEyes(lab, film, canary);
  moments.push(await lab.screen('settled'));
  const start = lab.player.pos.clone();
  const initial = contour();
  let previous = initial;
  let step = 0;
  let lag = 0;
  let change = 0;
  for (let frame = 0; frame < 210; frame++) {
    const keys = frame < 66 ? ['d'] : frame < 114 ? ['s'] : [];
    await lab.step(1, () => ({ keys }));
    const eye = SIGHT.uSightFrom.value;
    const hero = lab.player.pos;
    lag = Math.max(lag, Math.hypot(eye.x - hero.x, eye.y - hero.z));
    const now = contour();
    for (let i = 0; i < now.length; i++) step = Math.max(step, Math.abs(now[i] - previous[i]));
    previous = now;
    if (frame === 113) {
      if (hero.distanceTo(start) < 4) problems.push('hero did not run through the mist');
      change = Math.min(...initial.map((_, shift) => {
        let sum = 0;
        for (let i = 0; i < now.length; i++) {
          const reach = canary ? initial[(i + 3) % now.length] : now[i];
          sum += Math.abs(reach - initial[(i + shift) % now.length]);
        }
        return sum / now.length;
      }));
    }
    if (film ? frame % 3 === 0 : [0, 66, 114, 207].includes(frame)) {
      moments.push(await lab.screenNow('mist-' + String(frame / 3).padStart(3, '0')));
    }
  }
  if ((change < 0.18) !== canary) problems.push(canary ? 'missed a rigid opening' : 'mist travelled as one shape');
  if (step > 0.25) problems.push('the edge jumped over 25 cm in a frame');
  if (lag > 0.66) problems.push('the mist fell too far behind');
  const eye = SIGHT.uSightFrom.value;
  if (Math.hypot(eye.x - lab.player.pos.x, eye.y - lab.player.pos.z) > 0.02) problems.push('mist never settled');
  const stopped = lab.player.pos.clone();
  const bankFront = bankReader();
  const first = bankFront();
  if (!first.length) problems.push('no moving bank on the mist plane');
  const nearest = first.slice();
  const farthest = first.slice();
  for (let frame = 0; frame < 300; frame += 3) {
    await lab.step(3);
    if (lab.player.pos.distanceTo(stopped) > 0.02) throw new Error('hero moved during the idle check');
    const edge = canary ? first : bankFront();
    for (let i = 0; i < edge.length; i++) {
      nearest[i] = Math.min(nearest[i], edge[i]);
      farthest[i] = Math.max(farthest[i], edge[i]);
    }
    if (film) moments.push(await lab.screenNow('idle-' + String(frame / 3).padStart(3, '0')));
  }
  const travel = farthest.reduce((sum, far, i) => sum + far - nearest[i], 0) / Math.max(1, first.length);
  if ((travel < 0.015) !== canary) problems.push(canary ? 'missed a fixed bank' : 'no drift at rest');
  if (travel > 0.35) problems.push('the fog front rolled like a wave');
  const jump = await mistViews(lab, film, canary, moments, problems);
  const text = `Mist reshaped by ${change.toFixed(2)} m, largest step ${step.toFixed(2)} m, lag ${lag.toFixed(2)} m`
    + `, idle bank travel ${travel.toFixed(2)} m, largest opacity step ${jump.toFixed(2)}`;
  return { text, problems, moments };
}
