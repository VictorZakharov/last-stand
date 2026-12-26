// Takes a person from the owner's own sdf-harness into the game: the two files Bulwark's people module grows them from,
// as the harness last packed them (`npm run people -- take <sdf-harness> [person]`). A person's numbers alone: the code
// and the shader that grow and draw them are Bulwark's (src/engine/pkg-people), and stay in it.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const INTO = join(HERE, '../../src/entities/models/person/people');

/** `person` taken from the checkout at `harness`, and which commit it stood at written beside them. */
export function take(harness, person) {
  const files = ['people.base.bin', `${person}.person.bin`];
  for (const name of files) {
    const from = join(harness, 'out/people', name);
    if (!existsSync(from)) throw new Error(`${from} isn't there: the harness packs it`);
    copyFileSync(from, join(INTO, name));
  }
  const commit = String(execFileSync('git', ['-C', harness, 'rev-parse', '--short', 'HEAD'])).trim();
  writeFileSync(join(INTO, 'FROM'), `sdf-harness ${commit}\n`);
  return { commit, files };
}

const [command, harness, person = 'hollis'] = process.argv.slice(2);
if (command === 'take' && harness) {
  const { commit, files } = take(harness, person);
  console.log(`${person}: ${files.join(', ')} from sdf-harness ${commit}`);
} else {
  console.log('npm run people -- take <the sdf-harness checkout> [person]');
}
