// `npm run lab -- roomsketch <room>`: a house's room built and sketched in Node, in the command line's own process
// (headless/roomSketch.mjs).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT } from '../paths.mjs';

/** how tall a view's sketch sees unless it says (degrees), and the heights a plan is cut at unless told (m) */
const FOV = 75;
const CUTS = [2.4];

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
  },
  async run(options) {
    const { roomSketch } = await import('../../headless/roomSketch.mjs');
    const cuts = options.cuts ? options.cuts.split(',').map(Number) : CUTS;
    const { lines, sketches } = await roomSketch(options._[0], { cuts, eyes: eyesOf(options.eyes ?? '') });
    const folder = join(OUT, 'roomsketch');
    mkdirSync(folder, { recursive: true });
    for (const [k, { name, canvas }] of sketches.entries()) {
      const file = join(folder, `${options._[0]}-${k + 1}.png`);
      writeFileSync(file, canvas.toBuffer('image/png'));
      lines.push(`${name}: ${file}`);
    }
    console.log(lines.join('\n'));
    return 0;
  },
};
