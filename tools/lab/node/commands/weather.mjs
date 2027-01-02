import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

const stops = ['village', 'road', 'croft', 'castle', 'cook', 'garden', 'mews'];

export default {
  summary: 'Compare a clear noon and a storm from the fountain to the castle, checking who takes shelter',
  help: 'Watch the village, the public road and the ward. Choose a single view for a short film.',
  options: {
    village: { kind: 'switch', help: 'Watch the neighbours climb to the Hall.' },
    road: { kind: 'switch', help: 'Walk through the gate to see the woodland shower.' },
    croft: { kind: 'switch', help: 'Watch the rain on the cottage eaves and the dry porch.' },
    castle: { kind: 'switch', help: 'Watch the two gate watches and check the cook.' },
    cook: { kind: 'switch', help: 'See the cook take cover at the stores.' },
    garden: { kind: 'switch', help: 'Follow Alder from the rose beds to the rotunda.' },
    mews: { kind: 'switch', help: 'Watch Wren take Needle in out of the storm.' },
    return: { kind: 'switch', help: 'With --film, show the return after the rain instead of the approach.' },
    film: { kind: 'switch', help: 'Record a 30 fps MP4 with storm sounds using ffmpeg on PATH.' },
    canary: { kind: 'switch', help: 'Leave one walker out in the rain. The shelter check should fail.' },
    ...COMMON_OPTIONS,
  },
  async each(side, options, session) {
    const began = Date.now();
    const progress = message => console.log(new Date().toISOString(), 'Weather +' +
      ((Date.now() - began) / 1000).toFixed(1) + 's', message);
    progress('page ready, loading measure');
    await side.page.exposeFunction('__weatherProgress', progress);
    const chosen = stops.filter(name => options[name]);
    if (chosen.length > 1) throw Error('Choose a single weather view or leave it out for the full route.');
    const view = chosen[0] ?? 'all';
    if (['road', 'croft'].includes(view) && (options.canary || options.return)) {
      throw Error('No walkers on the woodland leg.');
    }
    const frames = [];
    let effects;
    if (options.film) {
      await side.page.exposeFunction('__wagonEffects', (wav, counts) => {
        effects = Buffer.from(wav, 'base64');
        console.log('Storm sounds', counts);
        if (!options.return && !(counts.rain && counts.thunder)) throw Error('Expected rain and delayed thunder.');
      });
      await side.page.exposeFunction('__weatherFrame', jpeg => {
        frames.push(Buffer.from(jpeg, 'base64'));
      });
    }
    const args = { view, film: !!options.film, returning: !!options.return, canary: !!options.canary };
    const result = await side.command('weather', args, {
      ms: options.film ? (['all', 'garden', 'mews'].includes(view) ? 390_000 : 235_000) : 195_000,
      at: 'Noon storm', setBy: 'weather.mjs',
    });
    progress('measurement complete');
    if (!options.film) return result;
    if (!frames.length || !effects && !options.return) throw Error('No storm film or soundtrack received.');
    const dir = session.outFor('weather-film');
    mkdirSync(dir, { recursive: true });
    const prefix = view + (options.return ? '-return-' : '-storm-');
    const file = join(dir, prefix + side.name.replace(/[^a-z0-9_-]/gi, '-') + '.mp4');
    const sound = [];
    if (effects) {
      const track = file.slice(0, -4) + '.wav';
      writeFileSync(track, effects);
      sound.push('-i', track, '-c:a', 'aac');
    }
    const video = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '30', '-f', 'image2pipe',
      '-vcodec', 'mjpeg', '-i', '-', ...sound, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast',
      '-crf', '19', '-maxrate', view === 'all' ? '1200k' : '3000k', '-bufsize', '3000k', '-movflags', '+faststart',
      file], { input: Buffer.concat(frames), timeout: 65_000 });
    if (video.error || video.status) throw Error(video.stderr?.toString() || String(video.error));
    result.text += '\n' + file + ' ' + frames.length + ' frames';
    return result;
  },
  finish(results, options, session) {
    const where = stops.find(name => options[name]) ?? 'all';
    return textWithPictureFiles(results, session.outFor('weather-' + where + (options.return ? '-return' : '')));
  },
  textOf: asText,
  problemsOf: problemsIn,
};
