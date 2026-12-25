// Face harness: a face's shape fitted to the reference by least squares instead of by hand (analysis by synthesis):
// the distance from our skin (face.ts's field) at each point of the reference rebuilt in 3D (dense's fit-target.*),
// plus the front view's half-widths from the hand-placed points where that rebuilt face doesn't reach (the face's
// sides), over the mask's knots and the shape's broad scalars, the reference's pose free but its eyes held on ours
// (Levenberg-Marquardt, robust: points far off, where the reference is a guess or a feature we shape apart, count
// less). The mask is kept smooth along its heights and every value is pulled weakly to where it started; the knots
// the reference doesn't reach (under the chin, the forehead's top) are held. The nose, the lips and the eyes are left
// to the pictures' landmarks (the face model's are coarse): their points are out of the target, and the lips are kept
// where they were when the muzzle moves. The problem is fitProblem.mjs's, the solver fitSolve.mjs's.
//   node fit.mjs <out dir> [--class warrior] [--iters 25] [--smooth 1] [--pull 0.15] [--fixknots 0,14,15]
//                [--scalars a,b,c] [--apply]
// Prints the fit and the new values; writes <out dir>/fit.json; --apply writes them into FACES in face.ts.
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { writeIntoFaces } from './fitApply.mjs';
import { FaceFit, MASK_LISTS } from './fitProblem.mjs';
import { fitLeastSquares } from './fitSolve.mjs';
import { loadFace } from './sdf.mjs';

const args = process.argv.slice(2);
/** an option's value, or `fallback` when it isn't given */
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
/** an option's list, its items between commas */
const listOption = (name, fallback) => option(name, fallback).split(',').filter(Boolean);

const OUT = args[0];
const CLS = option('class', 'warrior');
const ITERATIONS = +option('iters', 25);
const SMOOTH = +option('smooth', 1);
const PULL = +option('pull', 0.15);
const HELD = listOption('fixknots', '0,14,15').map(Number);
const SCALARS = listOption('scalars', 'skullFwd,templeNarrow,jaw,chin,chinFwd,muzzleFwd,brow,browFwd,browDrop');

/** a scalar's value when it isn't set: face.ts's own default for it */
const DEFAULTS = { skullFwd: 0, templeNarrow: 0, muzzleFwd: 0, browFwd: 0, browDrop: 0, lipFwd: 0 };

const tenth = (value) => Math.round(value * 10) / 10;
const hundredth = (value) => Math.round(value * 100) / 100;

/** the reference to fit to, as the harness's dense stage wrote it into `folder` */
function readTarget(folder) {
  const { buffer, byteOffset, length } = readFileSync(join(folder, 'fit-target.f32'));
  const points = new Float32Array(buffer.slice(byteOffset, byteOffset + length));
  return { points, ...JSON.parse(readFileSync(join(folder, 'fit-target.json'), 'utf8')) };
}

/** `cls`'s shape as face.ts has it, every scalar the fit moves set */
function startingShape(faces, cls) {
  const shape = structuredClone(faces[cls]);
  for (const name of [...SCALARS, 'lipFwd']) shape[name] ??= DEFAULTS[name] ?? 0;
  return shape;
}

/** the fitted values rounded as face.ts has them */
function fittedValues(shape) {
  const scalars = Object.fromEntries([...SCALARS, 'lipFwd'].map((name) => [name, tenth(shape[name])]));
  const rounded = (list) => shape.mask[list].map(list === 'p' || list === 'pz' ? hundredth : tenth);
  const mask = Object.fromEntries(MASK_LISTS.map((list) => [list, rounded(list)]));
  if (shape.mask.hollow !== undefined) mask.hollow = tenth(shape.mask.hollow);
  return { scalars, mask };
}

/** the scalars that moved and the whole mask, printed */
function printValues(before, shape, { mask }) {
  for (const name of [...SCALARS, 'lipFwd']) {
    if (Math.abs(shape[name] - before[name]) <= 0.05) continue;
    console.log(`  ${name}: ${tenth(before[name])} -> ${tenth(shape[name])}`);
  }
  for (const list of MASK_LISTS) console.log(`  mask.${list}: [${mask[list].join(', ')}]`);
}

const { face, close } = await loadFace();
if (!face.FACES[CLS].mask) {
  console.error(`fit: ${CLS} has no mask to fit`);
  process.exit(1);
}
const target = readTarget(OUT);
const before = startingShape(face.FACES, CLS);
const shape = structuredClone(before);
const fit = new FaceFit({
  distance: face.headSDF, shape, target, held: HELD, scalars: SCALARS, smooth: SMOOTH, pull: PULL,
});
console.log(`fit: ${CLS}, ${fit.values.length} values to ${fit.count} points of the reference and ` +
  `${target.widths.length} widths`);
console.log('  before:', fit.report());
fitLeastSquares(fit, ITERATIONS);
// (the lips where they were: the muzzle carries them forwards and back)
shape.lipFwd = before.muzzleFwd + before.lipFwd - shape.muzzleFwd;
console.log('  after: ', fit.report());
const turned = fit.pose.slice(0, 3).map((angle) => (angle * 180 / Math.PI).toFixed(1));
const moved = fit.pose.slice(3).map((distance) => distance.toFixed(1));
console.log(`  the reference turned ${turned.join(', ')} deg and moved ${moved.join(', ')} mm onto ours`);
const fitted = fittedValues(shape);
printValues(before, shape, fitted);
writeFileSync(join(OUT, 'fit.json'), JSON.stringify({ ...fitted.scalars, mask: fitted.mask }));
if (args.includes('--apply')) {
  writeIntoFaces(CLS, fitted);
  console.log(`  written into FACES.${CLS} in face.ts`);
}
await Promise.race([close(), new Promise((resolve) => setTimeout(resolve, 300))]);
process.exit(0);
