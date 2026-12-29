// The falling water must scroll on screen while its meshes and camera stay in place.
import { Vec3, Mesh, Material } from './sceneApi';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { lookOf } from '../../../src/engine/custom';
import { heldHour, holdHour } from '../../../src/game/clock';
import { holdAdaptation } from '../../../src/core/renderer';
import { drawFrame, drawNow, type Canvas, type CanvasBox } from './light';
import { BOWL, SPOUT, TOP } from '../../../src/world/fountainStone';
import { boxRound, tileOf } from './hallGlow';
import type { Lab, Pictured } from './lab';
import type { LightsChecked } from './villageLights';

const PHASE_STEP = 0.29;
// The grade alone can change a channel by 0.025 between frames. Require more contrast to call a stream visible.
const ABOVE_GRAIN = 8 / 255;
const VISIBLE = 20 / 255;

function changedPixels(first: Canvas, next: Canvas, box: CanvasBox, threshold: number): number {
  let changed = 0;
  for (let y = box.bottom; y < box.bottom + box.height; y++) {
    let at = 4 * (y * first.width + box.left);
    for (let x = 0; x < box.width; x++, at += 4) {
      if (Math.max(Math.abs(first.pixels[at] - next.pixels[at]),
        Math.abs(first.pixels[at + 1] - next.pixels[at + 1]),
        Math.abs(first.pixels[at + 2] - next.pixels[at + 2])) > threshold) changed++;
    }
  }
  return changed;
}

// The jets share a draw. Look down enough to see the first stretch out of each mouth clear of the others.
function outlets() {
  return [
    [
      { name: 'lower spill', box: boxRound(new Vec3(0, 1.35, BOWL.r + 0.24), 0.55) },
      { name: 'upper spill', box: boxRound(new Vec3(0, 2.35, TOP.r + 0.14), 0.4) },
    ],
    [
      { name: 'top jet', box: boxRound(new Vec3(0, TOP.tip + 0.2, 0), 0.46) },
      ...Array.from({ length: 4 }, (_, k) => {
        const at = new Vec3(0.12, SPOUT.y + 0.19, SPOUT.at + 0.5).applyAxisAngle(new Vec3(0, 1, 0), k * Math.PI / 2);
        return { name: `spout ${k + 1}`, box: boxRound(at, 0.58) };
      }),
    ],
  ];
}

function flowAt(time: number): void {
  G.time = time;
  G.arena.update(0, time);
}

/** Check each outlet at noon and midnight. A moving spill must never cover up a dry spout. */
export async function fountainWaterFlows(lab: Lab, canary: boolean, film = false): Promise<LightsChecked> {
  const fountain = G.scene.getObjectByName('fountain');
  if (!fountain?.parent) throw new Error('lab: village: the fountain was not found');
  const falls = fountain.children.filter((node): node is Mesh => node instanceof Mesh
    && node.material instanceof Material && lookOf(node.material)?.shader.name === 'fountain-falling');
  if (falls.length !== 2) throw new Error('lab: village: expected the fountain curtain and jet meshes');

  if (film) await lab.step(210); // let the village title fade before framing the upper bowl
  const hour = heldHour();
  const camera = G.camera;
  const lines: string[] = [], problems: string[] = [];
  const moments: Pictured[] = [];
  const { temporalAA } = RUST.tune;
  let caught = true;
  for (const h of [12, 0]) {
    holdHour(h);
    await lab.step(2);
    const time = G.time;
    const eye = camera.position.clone(), turn = camera.quaternion.clone(), fov = camera.fov;
    const hidden = [...fountain.parent.children.filter((node) => node !== fountain), ...fountain.children]
      .filter((node) => node.visible);
    holdAdaptation(true);
    try {
      camera.fov = 40;
      camera.updateProjectionMatrix();
      if (film) {
        // Two full cycles of both scrolls (1.6 and 2.4 tiles/s) at 20 fps.
        camera.position.set(1.6, 3.45, 7.25);
        camera.lookAt(new Vec3(0, 1.84, 0));
        camera.updateMatrixWorld(true);
        drawNow(lab);
        for (let frame = 0; frame < 50; frame++) {
          flowAt(time + frame / 20);
          const tiles = [tileOf('fountain', drawFrame(lab))];
          moments.push({ label: `${h ? 'flow' : 'night'}-${frame}`, tiles, notes: [] });
        }
      }
      // Keep temporal filtering in the film. For the pixel comparison its jitter moves even a frozen jet.
      RUST.tune.temporalAA = 0;
      camera.position.set(0, 6, 6.2);
      camera.lookAt(new Vec3(0, 1.8, 0));
      camera.updateMatrixWorld(true);
      const groups = outlets();
      for (const node of hidden) node.visible = false;
      for (const [index, mesh] of falls.entries()) {
        flowAt(time);
        drawNow(lab);
        const withoutWater = drawFrame(lab);
        mesh.visible = true;
        const first = drawFrame(lab);
        flowAt(canary ? time : time + PHASE_STEP);
        const next = drawFrame(lab);
        mesh.visible = false;
        for (const { name, box } of groups[index]) {
          const visible = changedPixels(withoutWater, first, box, VISIBLE);
          const changed = changedPixels(first, next, box, ABOVE_GRAIN);
          const label = `fountain ${h ? 'noon' : 'midnight'} ${name}`;
          const phase = canary ? 'time held' : 'time advancing';
          lines.push(`${label}: ${visible} visible pixels, ${changed} changed with ${phase}`);
          const still = changed < Math.max(4, visible * 0.01);
          if (visible < 20) problems.push(`${label}: the water was too faint`);
          if (still) problems.push(`${label}: the water stood still`);
          caught &&= visible >= 20 && still;
        }
      }
    } finally {
      for (const node of hidden) node.visible = true;
      RUST.tune.temporalAA = temporalAA;
      holdHour(hour);
      flowAt(time);
      camera.position.copy(eye);
      camera.quaternion.copy(turn);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      holdAdaptation(false);
    }
  }
  return { lines, problems: canary ? [] : problems, caught: canary ? caught : null, moments };
}
