// Face harness, the harness checked on itself (--canary; the verdict is analysis/canary.ts's): our render compared
// with itself must read near zero everywhere, and the same render with its jaw widened a known amount must read that
// much wider, its eyes unmoved.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { absolute } from './options.mjs';

/** what the comparison needs of our pictures, copied into a folder of its own */
const OUR_PICTURES = ['ours.png', 'ours-hair.png', 'ours-face.png', 'ours-depth.png', 'ours-parts.png', 'ours-clay.png',
  'points.json'];

/**
 * The canary run on the pictures in `folder`, its verdict printed and written there; whether it passed.
 * @param {import('./session.mjs').FacelabSession} session
 * @param {string} folder the tag's
 * @param {{ tag: string, widen: number }} options how much the jaw is widened (0.12: 12% at the chin)
 */
export async function runCanary(session, folder, { tag, widen }) {
  const self = `${folder}-self`;
  mkdirSync(self, { recursive: true });
  for (const name of OUR_PICTURES) {
    if (existsSync(join(folder, name))) copyFileSync(join(folder, name), join(self, name));
  }
  const reference = absolute(join(folder, 'ours.png'));
  await session.run('compare', { reference, out: absolute(self), tag: `${tag} against itself` });
  const widened = absolute(`${folder}-canary`);
  await session.run('makeCanary', { from: absolute(folder), to: widened, widen });
  await session.run('compare', { reference, out: widened, tag: `${tag} with its jaw widened` });
  const verdict = await session.run('canaryCheck', { self: absolute(self), widened, widen });
  console.log(verdict.text);
  writeFileSync(join(folder, 'canary.txt'), `${verdict.text}\n`);
  return verdict.passed;
}
