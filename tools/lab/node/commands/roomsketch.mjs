// `npm run lab -- roomsketch <room>`: a house's room built and sketched in Node, in the command line's own process
// (headless/roomSketch.mjs).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT } from '../paths.mjs';

/** how tall a view's sketch sees unless it says (degrees), and the heights a plan is cut at unless told (m) */
const FOV = 75;
const CUTS = [2.4];

/** Boxes for upstairs checks, covering the rooms and corridor. */
const PLACES = {
  lodgers: [
    [-5.7, 3.2, -5.7, 0.7, 6.6, -0.5], [0.5, 3.2, -5.7, 5.7, 6.6, -0.5],
    [-4, 3.2, 1.2, -1.4, 6.6, 5.7], [-1.6, 3.2, 1.2, 1.6, 6.6, 5.7], [1.4, 3.2, 1.2, 5.7, 6.6, 5.7],
    [-5.7, 3.2, -0.95, 5.7, 6.6, 1.55],
  ],
};

/** Parse a named place, one room such as `lodgers:3`, or semicolon-separated boxes. */
function boxesOf(text) {
  const [name, one] = text.split(':');
  if (PLACES[name]) return one ? [PLACES[name][Number(one) - 1]] : PLACES[name];
  return text.split(';').filter(Boolean).map((box) => box.split(',').map(Number));
}

/** `text`'s eyes: `x,y,z>x,y,z@fov`, several by `;`. */
function eyesOf(text) {
  return text.split(';').filter(Boolean).map((each) => {
    const [line, fov] = each.split('@');
    const [eye, at] = line.split('>').map((point) => point.split(',').map(Number));
    if (![...eye, ...(at ?? [NaN])].every(Number.isFinite)) throw new Error(`lab: roomsketch: not an eye: ${each}`);
    return { eye, at, fov: Number(fov ?? FOV) };
  });
}

/** `lab roomsketch`, run by the command line itself: the game's code in Node, no page, no server. */
export default {
  summary: 'a house\'s room built in Node and sketched in plain colours in seconds, with no browser and no GPU: from '
    + 'above, cut at any height, with what a body is kept off, and from any eye; what stops it being built is said',
  help: 'sketch a house\'s room without a browser: plans cut at a height, and views',
  argument: 'room',
  options: {
    cuts: { kind: 'text', usage: 'm,m', help: 'the heights its plans are cut at (2.4)' },
    eyes: { kind: 'text', usage: '"x,y,z>x,y,z@fov;..."', help: 'views from an eye to a point, in the room\'s frame' },
    faults: { kind: 'text', usage: 'lodgers|"x,y,z,x,y,z;..."',
      help: 'what floats or flickers in each box (low corner, high), or in a place\'s by its name'
        + ' (one alone: lodgers:3)' },
    doors: { kind: 'switch', help: 'what the Ember & Oak\'s upstairs doors would swing into between shut and open' },
    hung: { kind: 'switch',
      help: 'what goes through a picture, a shelf, a lantern or anything else hung on the Ember & Oak\'s walls' },
    canary: { kind: 'switch', help: 'plant a floating square and a flickering one in each box, which must be found'
      + ' (with --hung, a post through the first thing hung)' },
  },
  async run(options) {
    const boxes = boxesOf(options.faults ?? '');
    const { roomSketch } = await import('../../headless/roomSketch.mjs');
    const cuts = options.cuts ? options.cuts.split(',').map(Number) : CUTS;
    const { lines, sketches, problems } = await roomSketch(options._[0], {
      cuts, eyes: eyesOf(options.eyes ?? ''), boxes, canary: Boolean(options.canary),
      doors: Boolean(options.doors), hung: Boolean(options.hung),
    });
    const folder = join(OUT, 'roomsketch');
    mkdirSync(folder, { recursive: true });
    for (const [k, { name, canvas }] of sketches.entries()) {
      const file = join(folder, `${options._[0]}-${k + 1}.png`);
      writeFileSync(file, canvas.toBuffer('image/png'));
      lines.push(`${name}: ${file}`);
    }
    console.log([...lines, ...problems.map((problem) => `PROBLEM ${problem}`)].join('\n'));
    return problems.length ? 1 : 0;
  },
};
