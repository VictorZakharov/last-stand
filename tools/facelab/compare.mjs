// Face harness: a tag's pictures compared with the reference, stage by stage in the analysis page (analysis/), each
// stage's lines printed and its sheets and report written into the tag's folder.
import { appendFileSync, existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { absolute, absoluteOrNull } from './options.mjs';

/** the page's own measures of the beard and the body (bodyMeasures.mjs), added to the report */
const BODY_REPORTS = ['beard.txt', 'body.txt'];

/** The page's own measures in `folder` printed and added to its report. */
function addBodyReports(folder) {
  for (const name of BODY_REPORTS) {
    if (!existsSync(join(folder, name))) continue;
    const text = readFileSync(join(folder, name), 'utf8');
    process.stdout.write(text);
    appendFileSync(join(folder, 'report.txt'), text);
  }
}

/** A turnaround's three-quarter and side views compared with ours, the side at `sideAz`. */
async function compareTurnaround(session, { turn, az34 }, out, sideAz) {
  const prefix = absolute(turn);
  console.log(await session.run('turn', { prefix, out, sideAz }));
  console.log(await session.run('sideOutline', {
    reference: `${prefix}side.png`,
    ours: `${out}/turn-sil.png`,
    out,
    clay: `${out}/turn-clay-${sideAz}.png`,
  }));
  console.log(await session.run('angles', { prefix, out, az34, sideAz }));
}

/**
 * The pictures in `folder` compared with the reference.
 * @param {import('./session.mjs').FacelabSession} session
 * @param {import('./options.mjs').Options} options
 * @param {string} folder the tag's
 * @param {number} sideAz the turn our side view was shot at (degrees)
 * @param {{ folder: string } | null} rebuilt the turnaround's 3D rebuild
 */
export async function compareWithReference(session, options, folder, sideAz, rebuilt) {
  const out = absolute(folder);
  const reference = absolute(options.reference);
  const points = absoluteOrNull(options.points);
  console.log(await session.run('compare', { reference, out, tag: options.tag }));
  if (!options.faceOnly) addBodyReports(folder);
  if (points) console.log(await session.run('points', { points, reference, out }));
  if (options.turn) await compareTurnaround(session, options, out, sideAz);
  if (rebuilt) console.log(await session.run('dense', { out, recon: rebuilt.folder, cls: options.cls, points }));
}
