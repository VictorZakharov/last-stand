// Face harness: the commands beside its own run (`npm run facelab -- <command> ...`), each one stage of the analysis
// page by hand: points placed on a reference, a turnaround rebuilt, the real face nearest ours, the head's curvature.
import { absolute, absoluteOrNull } from './options.mjs';

/** a drive's colon in a Windows path is its second letter: a box's comes after it */
const DRIVE_COLON = 1;

/** `annotate grid` / `annotate show`: points placed by hand on a reference, and checked. */
async function annotate(session, [kind, picture, ...rest]) {
  if (kind === 'grid') {
    const box = rest.slice(0, 4).map(Number);
    await session.run('annotateGrid', { picture: absolute(picture), box, out: absolute(rest[4] ?? 'grid.png') });
    return;
  }
  if (kind !== 'show') throw new Error('facelab: annotate grid|show');
  const [points, view, out] = rest;
  await session.run('annotateShow', {
    picture: absolute(picture), points: absolute(points), view, out: absolute(out ?? 'points.png'),
  });
}

/** A view as `recon` is given it: `view=<picture>`, or `view=<picture>:x0,y0,x1,y1` with a box round the face. */
function readView(argument) {
  const equals = argument.indexOf('=');
  const name = argument.slice(0, equals);
  const given = argument.slice(equals + 1);
  // (the box after the last colon only when it's four numbers: a Windows path has a colon after its drive)
  const colon = given.lastIndexOf(':');
  const box = given.slice(colon + 1).split(',');
  if (colon <= DRIVE_COLON || box.length !== 4) return [name, { path: absolute(given), box: null }];
  return [name, { path: absolute(given.slice(0, colon)), box: box.map(Number) }];
}

/** `recon <dir> view=<picture>[:box] ...`: a turnaround rebuilt in 3D by hand (a box where no face is found). */
async function recon(session, [folder, ...rest]) {
  const views = Object.fromEntries(rest.filter((argument) => !argument.startsWith('--')).map(readView));
  const points = rest.find((argument) => argument.startsWith('--points='))?.slice('--points='.length);
  console.log(await session.run('recon', {
    folder: absolute(folder), views, points: absoluteOrNull(points), freeScale: rest.includes('--free-scale'),
  }));
}

/** `dense <out dir> nearest <class>`: the real face nearest ours written as the fitter's target. */
async function dense(session, [out, against, cls = 'warrior']) {
  const from = against === 'nearest' ? 'nearest' : absolute(against);
  console.log(await session.run('dense', { out: absolute(out), recon: from, cls, points: null }));
}

/** `sidemap <class> <out dir>`: the skin's mean curvature over the side of the head. */
async function sidemap(session, [cls, out]) {
  console.log(await session.run('sidemap', { cls, out: absolute(out) }));
}

/** The commands by name, each given the session and the arguments after its name. */
export const COMMANDS = { annotate, recon, dense, sidemap };
