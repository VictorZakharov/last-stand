// Test the timing and draws at the boundary between an attack and its picture.
// Load through the native fight's swaps so no browser or graphics device is needed.
import '../../src/headless/page';
import { G } from '../../src/state';
import { PerspectiveCamera, Vec3, World } from '../../src/engine/api/index.ts';
import { mulberry } from '../../src/util';
import {
  clearEffects, crackDecal, crystalBurst, driftGlow, effectCount, fireLine, glyphMarker, glowTelegraph, iceSpikes,
  laneMark, lightning, soundRing, telegraph, updateEffects,
} from '../../src/fx/effects';

export function combatTrace() {
  G.scene = new World();
  G.camera = new PerspectiveCamera(50, 16 / 9, 0.1, 1);
  const random = Math.random, roll = mulberry(73);
  const events: number[][] = [], draws: number[] = [];
  let step = 0, rolls = 0;
  Math.random = () => { rolls++; return roll(); };
  try {
    const at = new Vec3(2, 1, 3);
    const warning = telegraph(at, 2, 1);
    const lane = laneMark(3, 1, 0.2, 7, 1, 0.8);
    glowTelegraph(at, 1, 0.6, 0xff0000);
    glyphMarker(at);
    crackDecal(at);
    iceSpikes(at, 2, 9);
    iceSpikes(at, 2, [{ x: 0, z: 1, scale: 1 }]);
    lightning(at, new Vec3(5, 3, 2), { branches: 3, segments: 7 });
    fireLine(0, 0, 4, 1, 2, 2);
    soundRing(at, { delay: 0.1, reach: 4, onStep: (from, to) => events.push([step, from, to]) });
    driftGlow(t => { events.push([step, t]); return t < 0.25; }, 1, 2);
    crystalBurst(at);
    crystalBurst(at, { count: 4, life: 0.5, onShatter: p => events.push([step, p.x, p.y, p.z]) });
    const pictures = G.scene.children.length;
    draws.push(rolls);
    for (step = 1; step <= 200; step++) {
      if (step === 4) { warning.cancel(); lane.cancel(); }
      updateEffects(step % 2 ? 1 / 20 : 1 / 60);
      draws.push(rolls);
    }
    return { pictures, events, draws, live: effectCount() };
  } finally {
    Math.random = random;
    clearEffects();
  }
}
