// Keep the existing command path for checkouts that used the old Voicebox backend.
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lowerPriority } from '../lab/node/priority.mjs';
import { checkModel, reference, render, setup } from './chatterbox.mjs';
import recipe from './village-voices.json' with { type: 'json' };

lowerPriority();
const out = new URL('./out/', import.meta.url);

async function main(command, id, line, ...extra) {
  const voices = recipe.voices.filter(v => id === undefined || id === v.id);
  const say = command === 'say';
  if (!['check', 'setup', 'say'].includes(command) || !voices.length || extra.length ||
      (say ? voices.length !== 1 || !line?.trim() : line !== undefined)) {
    throw new Error('Expected check [speaker], setup [speaker] or say <speaker> "text"');
  }
  if (new Set(voices.map(v => v.id)).size !== voices.length) throw new Error('Duplicate speaker ID');
  if (command !== 'check') await checkModel();
  for (const voice of voices) {
    const sample = reference(voice);
    console.log('Verified', voice.reference, sample.name);
    if (command === 'check') continue;
    await setup(sample);
    console.log('Ready', voice.id);
    if (!say) continue;
    mkdirSync(out, { recursive: true });
    const file = new URL(voice.id + '-' + randomUUID() + '.wav', out);
    writeFileSync(file, await render(voice, sample.name, line), { flag: 'wx' });
    console.log(fileURLToPath(file));
  }
}

main(...process.argv.slice(2)).catch(error => {
  console.error(error.message, error.cause?.message ?? '');
  process.exitCode = 1;
});
