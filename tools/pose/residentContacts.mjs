// The resident tests read bones and skin, with no readback. Keep the
// interactive page and its renderer out of a check that draws nothing.
import { gameHost } from '../lab/headless/host.mjs';

/** Run the same contact checks as the studio, on the lab's Node host. */
export async function residentContacts({ task, from }) {
  if (!['cleaning', 'workbench', 'grips', 'beds'].includes(task)) {
    throw new Error('For --where use cleaning, workbench, grips or beds');
  }
  const host = await gameHost({ width: 640, height: 480 });
  // The lab host has no render loop. Let the resident builder yield its
  // slices to the Node event loop without advancing the measured poses.
  globalThis.requestAnimationFrame = callback => setImmediate(() => callback(performance.now()));
  globalThis.cancelAnimationFrame = clearImmediate;
  try {
    console.log('Preparing the ' + task + ' study');
    const { load } = host;
    const { G } = await load('/src/state.ts');
    const { World } = await load('/src/engine/api/index.ts');
    const { setRelief } = await load('/src/world/ground.ts');
    G.scene = new World();
    G.arena = { place: 'studio', room: null, hallShown: false, villageDaylight: 0 };
    setRelief({ half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false });
    const { residentStudy } = await load('/tools/pose/resident.ts');
    console.log('Checking ' + from);
    const study = await residentStudy(task, G.scene, from);
    const readings = study.read();
    if (!readings.length) throw new Error('No contacts measured for ' + task);
    for (const line of readings) console.log('  LOOK: ' + line);
  } finally {
    await host.close();
  }
}
