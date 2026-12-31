// A recording said to the camera (`npm run talk -- --say hollis/quest`): filmed with his voice under it, and a sheet of
// his face at the middle of each sound he makes, its name and its word over it, to judge his mouth by.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readTracks } from '../lips/kept.ts';
import { scriptOf } from '../lips/script.ts';
import { soundsIn } from '../lips/track.ts';
import { bytesOf, FILM_RATE, joined } from './film.mjs';

/** the talk each voice's recordings are said in (`scenes.ts`) */
const SAID_IN = { bertram: 'bertram', hollis: 'hollis', odo: 'odo' };
/** a face in the sheet: its width and height, how many to a row, the height of its name (px), and which part of a frame
 *  it's cut from (shares of its side: his brows to his chin) */
const FACE = { width: 200, height: 220, across: 12, name: 24 };
const CUT = { x: 0.3, y: 0.22, width: 0.4, height: 0.44 };

/**
 * The recordings `names` name ("hollis/quest"), and the talk each is said in; an error where there is none.
 * @param {string} names with commas between them
 */
export function recordingsOf(names) {
  return names.split(',').map((name) => {
    const [voice, id] = name.split('/');
    const scene = voice === 'castle' ? id?.split('-')[0] : SAID_IN[voice];
    if (!scene) throw new Error(`talk: no voice ${voice} (${Object.keys(SAID_IN).join(', ')}, castle)`);
    const line = scriptOf(voice).find((one) => one.id === id);
    if (!line) throw new Error(`talk: ${voice} has no recording ${id} (src/audio/${voice}/AGENTS.md lists them)`);
    return { voice, id, line, scene };
  });
}

/**
 * `voice`'s recording `id` said on `page`, a stage of his room, as an mp4 and a sheet in `folder`.
 * @returns {Promise<{ file: string, inTalk: boolean, faults: string[] }>}
 */
export async function filmSaid(page, { voice, id, line, scene }, folder) {
  const words = line.words.map(({ word }) => word);
  const spoke = await page.evaluate((args) => window.talkStage.say(...args), [scene, voice, id, words.join(' ')]);
  const file = join(folder, `say-${voice}-${id}.mp4`);
  // A fault on the first pose leaves no frames to encode. Keep the
  // stage's diagnosis rather than replacing it with an encoder error.
  if (spoke.faults.length) throw Error(spoke.faults.join(', '));
  if (!spoke.pictures.length) throw Error('No frames for ' + id);
  joined(spoke.pictures, file, { sound: line.path, after: spoke.before });
  const track = readTracks(voice)[id];
  if (track) writeFileSync(`${file.slice(0, -4)}.png`, await sheetOf(spoke, soundsIn(track), words));
  return { file, inTalk: spoke.text !== null, faults: spoke.faults };
}

/** His face at the middle of each of `sounds`, of `words`. */
async function sheetOf({ pictures, before }, sounds, words) {
  const { width, height, across, name } = FACE;
  const sheet = createCanvas(across * width, Math.ceil(sounds.length / across) * (height + name));
  const pen = sheet.getContext('2d');
  pen.fillStyle = '#16181c';
  pen.fillRect(0, 0, sheet.width, sheet.height);
  pen.font = '16px sans-serif';
  for (const [at, { phone, stressed, word, from, to }] of sounds.entries()) {
    const x = (at % across) * width;
    const y = Math.floor(at / across) * (height + name);
    const frame = Math.min(pictures.length - 1, Math.round((before + (from + to) / 2) * FILM_RATE));
    const face = await loadImage(bytesOf(pictures[frame]));
    const side = face.width;
    pen.fillStyle = stressed ? '#ffd54a' : '#ffffff';
    pen.fillText(`${phone}  ${words[word] ?? ''}  ${((from + to) / 2).toFixed(2)}`, x + 6, y + 17);
    pen.drawImage(face, CUT.x * side, CUT.y * side, CUT.width * side, CUT.height * side, x, y + name, width, height);
  }
  return sheet.toBuffer('image/png');
}
