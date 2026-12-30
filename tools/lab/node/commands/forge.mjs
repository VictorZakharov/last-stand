// The last blade, from the smith's hammer to the full crate.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  summary: 'The smith’s hammer, grindstone rotation and sparks, all six swords packed by the shortest clear way.',
  help: 'Check a blade at the anvil and wheel and a complete order at the trestles.',
  options: {
    canary: { kind: 'switch', help: 'Reverse the recorded spark direction. The check must catch it.' },
    film: { kind: 'switch', help: 'Write 30 fps JPEGs under out/forge-film, one sequence per station.' },
    dialogue: { kind: 'switch', help: 'Check the ten recordings. With --film save both exchanges at 30 fps with WAV.' },
    packing: { kind: 'switch', help: 'With --film record the wheel, full packing and meeting at 15 fps.' },
    ...COMMON_OPTIONS,
  },
  async each(side, options, session) {
    if (options.film) {
      const dir = session.outFor('forge-film');
      mkdirSync(dir, { recursive: true });
      await side.page.exposeFunction('__forgeSound', (station, wav) => {
        if (station !== 'meet' && station !== 'farewell') throw new Error('Invalid forge sound');
        writeFileSync(join(dir, (side.filePrefix ?? '') + station + '.wav'), Buffer.from(wav, 'base64'));
      });
      await side.page.exposeFunction('__forgeFrame', (station, index, jpeg) => {
        const validStation = ['hammer', 'grind', 'pack', 'order', 'wheel', 'meet', 'farewell'].includes(station);
        if (!validStation || !Number.isSafeInteger(index)) throw new Error('Invalid forge frame');
        if (index % 240 === 0) console.log('Forge ' + station + ' frame ' + index);
        const file = (side.filePrefix ?? '') + station + '-' + String(index).padStart(4, '0') + '.jpg';
        writeFileSync(join(dir, file), Buffer.from(jpeg, 'base64'));
      });
    }
    const flags = {
      film: !!options.film, canary: !!options.canary, packing: !!options.packing, dialogue: !!options.dialogue,
    };
    return side.command('forge', flags, {
      ms: options.film ? (options.packing ? 690_000 : 900_000) : 150_000, at: 'the forge', setBy: 'forge.mjs',
    });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
