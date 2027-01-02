// Odo's offer, the escort and its two scenes.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  summary: 'The Last Wagon from Odo’s counter to Highwarden, including a lost load with --canary',
  help: 'Walk the escort road with a ranger, drawing and loosing arrows at the bandits.',
  options: {
    map: { kind: 'switch', help: 'Unfold the regional map and zoom to both settlements.' },
    portals: { kind: 'switch', help: 'See both village portals and the Highwarden gate from above.' },
    approach: { kind: 'switch', help: 'With --film, record only the last bend, bridge and gate.' },
    bandits: { kind: 'switch', help: 'Watch the two road enemies close, attack and reposition.' },
    bow: { kind: 'switch', help: 'Check all three Ranger fights. With --film, show the first from the side.' },
    departure: { kind: 'switch', help: 'Follow the wagon through the village gate and back into play.' },
    detour: { kind: 'switch', help: 'Turn back through the village arch and catch the same wagon again.' },
    elder: { kind: 'switch', help: 'Follow the woodcutter’s hands through a full grindstone cycle.' },
    forest: { kind: 'switch', help: 'Follow wolf prints, hunt with the Ranger, tend the carter and check both exits.' },
    woodland: { kind: 'switch', help: 'See the gate sign and approach the rabbit, raven and roe doe on foot.' },
    walk: { kind: 'switch', help: 'Take the public road on foot without accepting the escort.' },
    combat: { kind: 'switch', help: 'Test the mage’s left click and Void Lance reach on the road.' },
    canary: { kind: 'switch', help: 'Let the raiders destroy the cargo and check the return without a reward.' },
    film: { kind: 'switch', help: 'Film both scenes and the road through ffmpeg on PATH at 30 fps.' },
    ...COMMON_OPTIONS,
  },
  async each(side, options, session) {
    if (options.portals) return side.command('wagon', { portals: true });
    if (options.map) return side.command('wagon', { map: true });
    if (options.combat) return side.command('wagon', { walk: true, combat: true, canary: !!options.canary });
    const frames = [];
    const voices = [];
    let effects;
    if (options.film) await side.page.exposeFunction('__wagonEffects', (wav, counts) => {
      effects = Buffer.from(wav, 'base64');
      console.log('Wagon effects', counts);
    });
    if (options.film) await side.page.exposeFunction('__wagonFrame', (jpeg, take) => {
      const last = voices.at(-1);
      if (take && take === last?.take && last.end === frames.length) last.end++;
      else if (take) voices.push({ take, frame: frames.length, end: frames.length + 1 });
      frames.push(Buffer.from(jpeg, 'base64'));
      if (frames.length % 180 === 0) console.log('Wagon film ' + frames.length + ' frames');
    });
    const args = {
      film: !!options.film, walk: !!(options.walk || options.elder || options.woodland || options.bandits
        || options.forest), forest: !!options.forest,
      canary: !!options.canary, bandits: !!options.bandits,
      detour: !!options.detour,
      woodland: !!options.woodland,
      approach: !!options.approach, elder: !!options.elder, bow: !!options.bow,
    };
    const result = await side.command('wagon', { ...args, departure: !!options.departure }, {
      ms: options.elder ? 240_000 : options.departure && options.film ? 470_000 : options.film ? 540_000
        : options.bow ? 330_000 : 215_000,
      at: 'Highwarden road', setBy: 'wagon.mjs',
    });
    if (frames.length) {
      // textWithPictureFiles refreshes the stills directory after each run.
      const dir = session.outFor('wagon-film');
      mkdirSync(dir, { recursive: true });
      const prefix = options.detour ? 'detour-' :
        options.forest ? 'forest-' : options.bandits ? 'bandits-' : options.bow ? 'bow-' :
        options.canary ? 'loss-' :
        options.woodland ? 'woodland-' :
        options.elder ? 'elder-' : options.departure ? 'departure-' :
        (options.walk ? 'public-road-' : 'last-wagon-') + (options.approach ? 'gate-' : '');
      const file = join(dir, prefix + side.name.replace(/[^a-z0-9_-]/gi, '-') + '.mp4');
      const audio = [], mix = [];
      // Match the voices to the road track before amix. Otherwise ffmpeg folds the footsteps down to 24 kHz mono.
      const format = effects ? 'aformat=sample_rates=48000:channel_layouts=stereo,' : '';
      if (effects) {
        const track = file.replace(/\.mp4$/, '-effects.wav');
        writeFileSync(track, effects);
        audio.push('-i', track);
        mix.push('[1:a]apad[v0]');
      }
      for (const { take, frame, end } of voices) {
        if (!/^(offer|enter2|leave2|friend|cargo|warning|ask|easy|home|bandits|archers|please|hold|lost)$/.test(take)) {
          throw Error('Unknown wagon voice');
        }
        const folder = take === 'enter2' || take === 'leave2' ? 'odo/' : 'castle/rowan-';
        const path = take === 'offer' ? 'street/odo-ngy5hg' : folder + take;
        audio.push('-i', 'src/audio/' + path + '.webm');
        const trim = 'atrim=duration=' + ((end - frame) / 30).toFixed(4) + ',';
        mix.push('[' + (mix.length + 1) + ':a]' + trim + 'adelay=' + Math.round(frame * 1000 / 30) +
          ',' + format + 'apad[v' + mix.length + ']');
      }
      // Keep every input alive until the last frame, so older ffmpeg
      // builds divide by the same count even after an earlier line finishes.
      if (mix.length) audio.push('-filter_complex', mix.join(';') + ';' + mix.map((_, i) => '[v' + i + ']').join('') +
        'amix=inputs=' + mix.length + ',volume=' + mix.length + '[voice]', '-map', '0:v', '-map', '[voice]',
        '-t', String(frames.length / 30), '-c:a', 'aac');
      const video = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '30', '-f', 'image2pipe',
        '-vcodec', 'mjpeg', '-i', '-', ...audio, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast',
        '-crf', '18', '-movflags', '+faststart', file], { input: Buffer.concat(frames), timeout: 65000 });
      if (video.error || video.status) throw new Error(video.stderr?.toString() || String(video.error));
      result.text += '\n' + file + ' ' + frames.length + ' frames';
    }
    return result;
  },
  finish(results, options, session) {
    const { width, height, ratio } = options.screen ?? {};
    const size = width ? `${width}x${height}@${ratio ?? 1}` : 'default';
    const folder = options.forest ? 'wagon-forest' : options.woodland ? 'wagon-woodland' :
      options.elder ? 'wagon-elder' : options.bandits ? 'wagon-bandits' : options.combat ? 'wagon-combat' :
      options.map ? 'wagon-map-' + size : options.departure ? 'wagon-departure' : 'wagon';
    return textWithPictureFiles(results, session.outFor(options.portals ? 'wagon-portals' : folder));
  },
  textOf: asText,
  problemsOf: problemsIn,
};
