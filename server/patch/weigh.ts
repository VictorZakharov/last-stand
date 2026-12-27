// `PATCH_WEIGH=1 npm run patch:server`: what each module puts in the server, heaviest first, by module (and who
// imports it) and by folder.
// Each is minified alone, before the closures' and the keys' passes over the whole, so the sum is near the file's size
// and not equal to it: use it to choose what to cut, and the build's own total to say what the cut gave.
import { relative, resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import { minifySync } from 'rolldown/utils';
import type { Plugin } from 'vite';

const ROOT = resolve(import.meta.dirname, '../..');
const REPORT = resolve(import.meta.dirname, 'dist/weights.txt');

const nameOf = (id: string) => relative(ROOT, id.replaceAll('\0', '').split('?')[0]).replaceAll('\\', '/');
const row = ([name, bytes]: [string, number]) => `${String(bytes).padStart(8)}  ${name}`;
const heaviest = (sizes: Map<string, number>) => [...sizes].sort((a, b) => b[1] - a[1]).map(row).join('\n');

export function weighed(): Plugin {
  const modules = new Map<string, number>(), folders = new Map<string, number>();
  return {
    name: 'patch-weigh',
    apply: () => process.env.PATCH_WEIGH === '1',
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== 'chunk') continue;
        for (const [id, { code }] of Object.entries(file.modules)) {
          if (!code) continue;
          const name = nameOf(id);
          const bytes = Buffer.byteLength(minifySync('module.js', code).code);
          const folder = name.split('/').slice(0, -1).join('/');
          const from = (this.getModuleInfo(id)?.importers ?? []).filter((by) => file.modules[by]?.code).map(nameOf);
          modules.set(`${name}  <- ${from.join(' ')}`, bytes);
          folders.set(folder, (folders.get(folder) ?? 0) + bytes);
        }
      }
    },
    writeBundle() {
      const total = [...modules.values()].reduce((sum, bytes) => sum + bytes, 0);
      writeFileSync(REPORT, `${total} bytes in ${modules.size} modules\n\n${heaviest(folders)}\n\n${heaviest(modules)}\n`);
      console.log(`Weighed ${modules.size} modules: ${REPORT}`);
    },
  };
}
