// The tour's two insets, from one party on the lab's link. The host sees the same guest in both.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Record the host and guest during the guided village tour. */
export async function recordTourParty(pair, pictures, startFrames) {
  const folder = join(pictures, 'tour-hd');
  mkdirSync(folder, { recursive: true });
  const on = (page, action) => pair.call(page, 'coopTourFilm', { action });
  const save = async (name) => {
    const image = await on(pair.host, 'frame');
    writeFileSync(join(folder, name + '.jpg'), Buffer.from(image, 'base64'));
  };
  await on(pair.host, 'party');
  await pair.run(24);
  await save('party');
  await on(pair.host, 'close');
  await pair.call(pair.host, 'coopStart');
  await pair.until((a, b) => a.mode === 'run' && b.mode === 'run', startFrames, 'tour party never entered battle');
  await Promise.all(pair.pages.map(async page => {
    await pair.call(page, 'coopClearWave');
    await on(page, page === pair.host ? 'host' : 'guest');
  }));
  await pair.run(74);
  await on(pair.host, 'record');
  for (let frame = 0; frame < 84; frame++) {
    if (frame === 12) await Promise.all(pair.pages.map(page => on(page, 'attack')));
    await pair.run(2);
    await save('fight-' + String(frame).padStart(3, '0'));
  }
  return 'Party screen and 84 battle frames at 30 fps in ' + folder;
}
