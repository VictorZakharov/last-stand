import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  summary: 'Odo’s pack donkey from dispatch through the Homestead door, floor contact and actual collection',
  help: 'buy a curio or furniture with gear, follow the delivery and check that only pickup grants ownership',
  options: {
    canary: { kind: 'switch', help: 'detach the parcel in transit and check that the test reports it' },
    film: { kind: 'switch', help: 'film the complete trip at normal speed, 20 fps' },
    furniture: { kind: 'switch', help: 'order the trestle table instead of the candlesticks' },
    ...COMMON_OPTIONS,
  },
  async each(side, options, session) {
    const { furniture = false, film = false, canary = false } = options;
    if (canary && film) throw new Error('courier: run the canary and film separately');
    const frames = [];
    let effects;
    if (film) {
      await side.page.exposeFunction('__parcelFrame', jpeg => { frames.push(Buffer.from(jpeg, 'base64')); });
      await side.page.exposeFunction('__wagonEffects', (wav, counts) => {
        effects = Buffer.from(wav, 'base64');
        console.log('Courier sounds', counts);
      });
    }
    const result = await side.command('courier', { furniture, film, canary }, {
      ms: film ? 420000 : 115000, at: 'the Homestead handoff',
    });
    if (film) {
      if (!frames.length || !effects) throw Error('No delivery pictures or missing audio');
      const dir = session.outFor('courier-film');
      mkdirSync(dir, { recursive: true });
      const tag = (furniture ? 'table-' : 'curio-') + side.name.replace(/[^a-z0-9_-]/gi, '-');
      const file = join(dir, tag + '.mp4');
      const track = join(dir, tag + '-effects.wav');
      writeFileSync(track, effects);
      const video = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '20', '-f', 'image2pipe',
        '-vcodec', 'mjpeg', '-i', '-', '-i', track, '-c:a', 'aac', '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '18', '-movflags', '+faststart', file],
      { input: Buffer.concat(frames), timeout: 65000 });
      if (video.error || video.status) throw new Error(video.stderr?.toString() || String(video.error));
      result.text += '\n' + file + ' ' + frames.length + ' frames';
    }
    return result;
  },
  finish(results, options, session) {
    if (options.film) return [...results].map(([, result]) => asText(result)).join('\n');
    return textWithPictureFiles(results, session.outFor('courier'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
