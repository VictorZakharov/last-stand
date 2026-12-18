// What's new (#1053): the pause menu's What's new tab (`ui/whatsNew.ts`), one short line a player-visible PR, read
// as it is by the player. Each entry is a file of its own, `whatsNew/YYYY-MM-DD-<PR>.txt`: its name the day it was
// written and the PR's number, its one line plain words of what the player now sees, about 70 characters at most, no
// markup. A file an entry, so two PRs adding theirs touch no common line and never conflict (one array, every PR
// adding at its end, made each merge conflict every other open PR). Kept short because every line ships in the
// game's bundle; a PR of tools, the lab or docs alone adds none. Old entries are cleared out now and then, in a PR of
// their own. Collected here as `'YYYY-MM-DD PR words'`, sorted by day then number.

const FILES = import.meta.glob<string>('./whatsNew/*.txt', { eager: true, query: '?raw', import: 'default' });

/** An entry's file and words as its line: `./whatsNew/2026-12-17-1541.txt` → `2026-12-17 1541 words`. */
function lineOf(path: string, words: string): { day: string; pr: number; line: string } {
  const name = path.slice(path.lastIndexOf('/') + 1, -'.txt'.length);
  const day = name.slice(0, 10);
  const pr = Number(name.slice(11));
  return { day, pr, line: `${day} ${pr} ${words.trim()}` };
}

export const WHATS_NEW: readonly string[] = Object.entries(FILES)
  .map(([path, words]) => lineOf(path, words))
  .sort((a, b) => (a.day === b.day ? a.pr - b.pr : a.day < b.day ? -1 : 1))
  .map((entry) => entry.line);
