import { execFileSync } from 'node:child_process';

/** Each of `files` as it stood at `commit` (null where it wasn't), read by one `git cat-file`. */
export function textsAt(commit, files) {
  const input = files.map((file) => `${commit}:${file}`).join('\n') + '\n';
  const out = execFileSync('git', ['cat-file', '--batch'], { input, maxBuffer: 2 ** 28 });
  const texts = new Map();
  let at = 0;
  for (const file of files) {
    const headerEnd = out.indexOf(10, at);
    const header = out.subarray(at, headerEnd).toString('utf8');
    at = headerEnd + 1;
    if (header.endsWith(' missing')) {
      texts.set(file, null);
      continue;
    }
    const size = Number(header.split(' ')[2]);
    texts.set(file, out.subarray(at, at + size).toString('utf8'));
    at += size + 1;
  }
  return texts;
}
