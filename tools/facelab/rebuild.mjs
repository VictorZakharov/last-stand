// Face harness: a turnaround's reference rebuilt in 3D (the analysis page's `recon` stage, analysis/recon/), kept
// beside its views until they, its hand-placed points or the rebuild's own code change.
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { absolute, absoluteOrNull } from './options.mjs';
import { MODELS } from './session.mjs';

const CODE = join(dirname(fileURLToPath(import.meta.url)), 'analysis', 'recon');
const VIEWS = ['front', '34', 'side'];
/** the side view ours is shot at is a multiple of this, between these (degrees) */
const SIDE_TURNS = { step: 5, least: 60, most: 90 };

/** Whether the rebuild in `folder` is there whole and no older than any of `sources`. */
function isCurrent(folder, sources) {
  // (recon.json is written last; the mesh beside it too, which a rebuild by the old recon.py never wrote)
  const done = join(folder, 'recon.json');
  if (!existsSync(done) || !existsSync(join(folder, 'recon-mesh.f32'))) return false;
  const made = statSync(done).mtimeMs;
  return sources.every((file) => !existsSync(file) || statSync(file).mtimeMs <= made);
}

/**
 * The turnaround rebuilt in 3D (`<turn>recon/`), unless a current rebuild is there: its folder, and the side panel's
 * turn, which ours is shot at. Null without the face model.
 * @param {import('./session.mjs').FacelabSession} session
 * @param {string} turn the views' prefix
 * @param {string | undefined} points the hand-placed points' file
 */
export async function rebuildTurnaround(session, turn, points) {
  if (!existsSync(join(MODELS, 'bfm.json'))) {
    console.warn('facelab: no face model for the 3D rebuild: run `npm run facelab -- --setup`');
    return null;
  }
  const folder = `${turn}recon`;
  const pictures = VIEWS.map((view) => `${turn}${view}.png`);
  const code = readdirSync(CODE).map((name) => join(CODE, name));
  const sources = [...pictures, ...code];
  if (points) sources.push(points);
  if (!isCurrent(folder, sources)) {
    const views = Object.fromEntries(VIEWS.map((view, i) => [view, { path: absolute(pictures[i]) }]));
    console.log(await session.run('recon', {
      folder: absolute(folder), views, points: absoluteOrNull(points), freeScale: false,
    }));
  }
  const turned = Math.abs(JSON.parse(readFileSync(join(folder, 'recon.json'), 'utf8')).yaw.side);
  const { step, least, most } = SIDE_TURNS;
  return { folder: absolute(folder), sideAz: Math.min(most, Math.max(least, Math.round(turned / step) * step)) };
}
