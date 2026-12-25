// Face harness: what the command line asks of a run (facelab.mjs), read once into one object.
import { resolve } from 'path';

/** An absolute path, forward slashes (what the analysis page is given). */
export const absolute = (path) => resolve(path).split('\\').join('/');

/** An absolute path, or null when none was given. */
export const absoluteOrNull = (path) => (path ? absolute(path) : null);

/**
 * The studio's lens and lights.
 * @typedef {{ fov: number, keyAz: number, keyEl: number, fill: number, exposure: number }} Studio
 */

/**
 * A run's options, as the README names them. Paths are as they were given; `turn` is a turnaround's prefix, `sideAz`
 * the side view's turn when it's told (else the 3D rebuild's), `az34` the three-quarter's.
 * @typedef {{ reference?: string, turn?: string, points?: string, cls: string, tag: string, size: number,
 *   helm: boolean, setup: boolean, canary: boolean, widen: number, render: boolean, compare: boolean,
 *   faceOnly: boolean, sideAz: number | null, az34: number, studio: Studio }} Options
 */

/**
 * The options in `argv`.
 * @param {string[]} argv
 * @returns {Options}
 */
export function readOptions(argv) {
  const flag = (name) => argv.includes(`--${name}`);
  const option = (name, fallback) => {
    const at = argv.indexOf(`--${name}`);
    return at < 0 ? fallback : argv[at + 1] ?? true;
  };
  const [keyAz, keyEl] = String(option('key', '20,30')).split(',').map(Number);
  return {
    reference: option('ref'),
    turn: option('turn'),
    points: option('points'),
    cls: option('class', 'warrior'),
    tag: option('tag', 'latest'),
    size: +option('size', 1200),
    helm: flag('helm'),
    setup: flag('setup'),
    canary: flag('canary'),
    widen: +option('widen', 0.12),
    render: !flag('no-render'),
    compare: !flag('render-only'),
    faceOnly: flag('face-only'),
    sideAz: option('side-az') ? +option('side-az') : null,
    // (the three-quarter shown at the turn its reference was drawn at: Codex's clay turnaround's is about 30 degrees)
    az34: +option('az34', 30),
    studio: {
      fov: +option('fov', 14),
      // the key light's direction, as the reference is lit: degrees round from the front (+ from the picture's right),
      // and up
      keyAz,
      keyEl,
      // how strong the soft fill from all round is against the key (the shading across the face shows it)
      fill: +option('fill', 1.3),
      // both lights scaled together, so the forehead's lightness matches the reference's (a camera's exposure)
      exposure: +option('exposure', 1.3),
    },
  };
}
