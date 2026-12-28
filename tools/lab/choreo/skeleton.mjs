// The Warrior's joints with nothing on them, built in Node, and a pose read off them as points.
import { createServer } from 'vite';
import { REPO } from '../node/paths.mjs';

/** the Warrior's own proportions, where they differ from the rig's (src/entities/models/warrior.ts) */
const WARRIOR = { shoulderW: 0.21, shoulderY: 0.45, shinL: 0.41, headR: 0.125 };
/** the blade's way in the hand's own frame */
export const BLADE = [0, -0.643, 0.766];
/** the Sword from his fist to its tip (m) */
export const SWORD = 0.95;

/** The game's modules as Vite serves them, with nothing drawn. */
export async function gameModules() {
  const server = await createServer({
    configFile: false,
    root: REPO,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  const load = (path) => server.ssrLoadModule(path);
  return { load, close: () => server.close() };
}

/** His joints, and `read()`: where each is now, as points in his own axes (x his left, y up, z ahead). */
export async function skeleton(load) {
  const { buildHumanoid, resetPose } = await load('/src/entities/models/rig.ts');
  const { LitMaterial, Quat, Vec3 } = await load('/src/engine/api/index.ts');
  const joints = buildHumanoid({ skin: new LitMaterial({}) }, WARRIOR);
  const at = (name) => joints[name].getWorldPosition(new Vec3());
  const read = () => {
    joints.root.updateMatrixWorld(true);
    const frame = {};
    for (const name of ['hips', 'chest', 'neck', 'head', 'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR',
      'handR', 'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR']) frame[name] = at(name);
    const turn = (name) => joints[name].getWorldQuaternion(new Quat());
    const along = (name, x, y, z) => new Vec3(x, y, z).applyQuaternion(turn(name));
    frame.toeL = along('ankleL', 0, -0.05, 0.17).add(frame.ankleL);
    frame.toeR = along('ankleR', 0, -0.05, 0.17).add(frame.ankleR);
    frame.crown = along('head', 0, 0.2, 0).add(frame.head);
    frame.nose = along('head', 0, 0.1, 0.16).add(frame.head);
    frame.tip = along('handR', ...BLADE).multiplyScalar(SWORD).add(frame.handR);
    return frame;
  };
  return { joints, read, reset: () => resetPose(joints), Vec3 };
}

/** The middle joint of a limb of two bones from `from` to `to`, bent towards `pole`; and how far short it falls (m),
 *  its end brought in to where it reaches. */
export function bend(from, to, upper, lower, pole) {
  const way = to.clone().sub(from);
  const far = way.length();
  const most = (upper + lower) * 0.999;
  const reach = Math.min(far, most);
  way.normalize();
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, upper * upper - along * along));
  const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize();
  return {
    middle: from.clone().addScaledVector(way, along).addScaledVector(side, out),
    end: from.clone().addScaledVector(way, reach),
    short: far - reach,
  };
}
