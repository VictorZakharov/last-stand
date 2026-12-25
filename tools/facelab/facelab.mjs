// Face harness: renders a hero's head in a studio (no biome, a grey backdrop, a soft key light from the front, the
// camera square to the face) and compares it with a reference picture, feature by feature. Node, the lab's Chrome
// and npm packages alone: the pictures are the engine's (shoot.mjs), the measures run in a page of their own
// (session.mjs, analysis/: MediaPipe's landmarks, the comparison, the 3D rebuild, every sheet). This file runs them in
// turn: the arguments are read in options.mjs, the stages called in compare.mjs, rebuild.mjs and canary.mjs, and the
// commands run by hand are commands.mjs's.
//
//   npm run facelab -- --setup                         once: the face models (tools/facelab/models, setup.mjs)
//   npm run facelab -- --ref path/to/reference.jpg     render and compare (--class warrior, --tag name, --helm)
//   ... --turn path/to/head_                           and a turnaround's head views: head_front.png, head_34.png,
//                                                      head_side.png (cropped from one sheet, so at one scale)
//   ... --points path/to/points.json                   and landmarks placed by hand on the reference (annotate),
//                                                      against the model's own (landmarks.ts)
//   ... --no-render                                    the measures again on the tag's pictures, nothing rendered
//   ... --canary                                       the harness checked on itself (canary.mjs): ours against ours
//                                                      reads near zero, and a jaw widened a known amount reads so
//   With --turn the reference is also rebuilt in 3D (analysis/recon, kept in head_recon/ beside the views until they
//   change) and our head compared with it everywhere on its surface (analysis/dense); `node tools/facelab/fit.mjs
//   <out dir>` then fits the face's shape to it (see the README).
//
//   npm run facelab -- annotate grid <picture> x0 y0 x1 y1 [out.png]    a zoomed crop with a grid in its pixels
//   npm run facelab -- annotate show <picture> <points.json> <view> [out.png]    hand-placed points drawn back
//   npm run facelab -- recon <dir> front=<p> 34=<p> side=<p>[:x0,y0,x1,y1] [--points=<json>] [--free-scale]
//   npm run facelab -- dense <out dir> nearest <class>  the real face nearest ours as the fitter's target
//   npm run facelab -- sidemap <class> <out dir>        the side of the head's curvature
//
// Output goes to tools/facelab/out/<tag>/: ours.png, the passes the comparison reads, the zoomed sheets and report.txt.
import { lowerPriority } from '../lab/node/priority.mjs';
import { existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { runCanary } from './canary.mjs';
import { COMMANDS } from './commands.mjs';
import { compareWithReference } from './compare.mjs';
import { readOptions } from './options.mjs';
import { rebuildTurnaround } from './rebuild.mjs';
import { MODELS, startSession } from './session.mjs';
import { setup } from './setup.mjs';
import { shoot } from './shoot.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

/** the side view's turn when neither the options nor a rebuild says (degrees) */
const PROFILE = 90;

/** `work` with a session, which is closed after it whatever happens */
async function withSession(work) {
  const session = await startSession();
  try {
    await work(session);
  } finally {
    await session.close();
  }
}

/** the run stopped before it starts, and why */
function refuse(why) {
  console.error(`facelab: ${why}`);
  process.exit(1);
}

/** a tag's run: the pictures rendered, then measured against the reference or against themselves */
async function run(session, options, folder) {
  // (a turnaround's reference rebuilt in 3D, once per set of views: its side panel's turn decides where ours is shot)
  const rebuilt = options.turn && options.compare
    ? await rebuildTurnaround(session, options.turn, options.points)
    : null;
  const sideAz = options.sideAz ?? rebuilt?.sideAz ?? PROFILE;
  if (options.render) {
    await shoot(session, {
      out: folder,
      cls: options.cls,
      size: options.size,
      helm: options.helm,
      turn: Boolean(options.turn),
      sideAz,
      faceOnly: options.faceOnly || !options.compare,
      studio: options.studio,
    });
  }
  if (!options.compare) {
    console.log(`facelab: renders in ${folder}`);
    return;
  }
  if (options.canary) {
    if (!await runCanary(session, folder, options)) process.exitCode = 1;
    return;
  }
  await compareWithReference(session, options, folder, sideAz, rebuilt);
  console.log(`facelab: sheets and report in ${folder}`);
}

// (below normal, as the lab runs, before Vite and the browser start: each inherits it)
lowerPriority();
const argv = process.argv.slice(2);
const options = readOptions(argv);
if (options.setup) {
  await setup(MODELS);
  process.exit(0);
}
const [command, ...rest] = argv;
if (command in COMMANDS) {
  await withSession((session) => COMMANDS[command](session, rest));
  process.exit(0);
}
if (options.compare && !options.canary && (!options.reference || !existsSync(options.reference))) {
  refuse('--ref <reference picture> is required (a front view of a face)');
}
const folder = join(HERE, 'out', options.tag);
mkdirSync(folder, { recursive: true });
if (options.compare && !existsSync(join(MODELS, 'face_landmarker.task'))) {
  refuse('no face models: run `npm run facelab -- --setup` first');
}
await withSession((session) => run(session, options, folder));
