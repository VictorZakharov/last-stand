// What's new (src/data/whatsNew/, the root AGENTS.md's Workflow): every entry in its form, a file of its own named
// for its day and PR holding one line of plain words, and a PR a player can see adding its own. A PR that changes the
// game and needs no entry says so with the `no-news` label.

/** where the entries are, a file each */
export const WHATS_NEW = 'src/data/whatsNew';
/** the label a PR a player can't see carries instead of an entry */
export const NO_NEWS = 'no-news';
/** "about 70 characters at most": an entry's words */
const MOST_CHARS = 72;
/** an entry's path: `src/data/whatsNew/YYYY-MM-DD-<PR>.txt` */
const NAME = /^src\/data\/whatsNew\/(\d{4})-(\d{2})-(\d{2})-([1-9]\d*)\.txt$/;
/** markdown, a tag or a link (a `>` between words is a menu's path, "Pause > Performance") */
const MARKUP = /`|\*\*|\]\(|<\/?[a-z]|https?:/i;

/** Whether a repo path lies in the entries' folder. */
export const isEntryPath = (file) => file.startsWith(`${WHATS_NEW}/`);

/** An entry's path read as its day and its PR, or null when it isn't named so. */
export function parseName(file) {
  const parts = NAME.exec(file);
  if (!parts) return null;
  const [, year, month, day, pr] = parts;
  const date = new Date(`${year}-${month}-${day}T00:00:00Z`);
  const real = date.getUTCFullYear() === Number(year) && date.getUTCMonth() + 1 === Number(month) &&
    date.getUTCDate() === Number(day);
  return { day: `${year}-${month}-${day}`, pr: Number(pr), real };
}

/** Every entry out of its form, as `{ file, message }`: `entries` is `{ file, text }`, each file's path and text. */
export function entryProblems(entries) {
  const problems = [];
  const byPr = new Map();
  for (const { file, text } of entries) {
    const say = (message) => problems.push({ file, message });
    const parsed = parseName(file);
    if (!parsed) {
      say(`isn't named '${WHATS_NEW}/YYYY-MM-DD-<PR>.txt'`);
      continue;
    }
    if (!parsed.real) say(`${parsed.day} isn't a day`);
    if (byPr.has(parsed.pr)) say(`#${parsed.pr} has an entry already (${byPr.get(parsed.pr)}): one a PR`);
    else byPr.set(parsed.pr, file);
    const lines = text.replace(/\r?\n$/, '').split(/\r?\n/);
    const words = lines[0].trim();
    if (lines.length > 1) say(`#${parsed.pr}'s entry is ${lines.length} lines: one line of words`);
    if (!words) say(`#${parsed.pr}'s entry is empty`);
    if (words.length > MOST_CHARS) say(`#${parsed.pr}'s words are ${words.length} characters, ${MOST_CHARS} at most`);
    if (MARKUP.test(words)) say(`#${parsed.pr}'s words hold markup or a link: plain words alone`);
  }
  return problems;
}

/** Whether a changed file is one a player may see (the game's code, its page and what it serves). */
export function playerSees(file) {
  // (the entries and their loader, which only gathers them: What's new itself)
  if (isEntryPath(file) || file === `${WHATS_NEW}.ts`) return false;
  if (/\.md$|\.test\.ts$/.test(file)) return false;
  if (/^src\/(dev|headless)\//.test(file)) return false;
  return file.startsWith('src/') || file.startsWith('public/') || ['index.html', 'heroes.html', 'pictures.html', 'play.html'].includes(file);
}

/** A PR's entries against what it changes: `{ pr, labels, changed, added }`, `added` the paths of the entries it
 *  adds or changes. Each problem is a message. */
export function prProblems({ pr, labels, changed, added }) {
  const problems = [];
  const named = added.map(parseName).filter(Boolean);
  const own = named.filter((parsed) => parsed.pr === pr);
  const others = named.filter((parsed) => parsed.pr !== pr);
  const seen = changed.filter(playerSees);
  // (a PR that changes nothing a player sees may catch up on others' entries: #1421 added ten beside its screenshots)
  if (others.length && seen.length) {
    const prs = others.map((parsed) => `#${parsed.pr}`).join(', ');
    problems.push(`it adds entries for ${prs}: a PR adds its own (#${pr}); others' go in a PR that changes ` +
      'nothing else a player sees');
  }
  if (seen.length && own.length === 0 && !labels.includes(NO_NEWS)) {
    problems.push(`it changes what a player may see (${seen.slice(0, 3).join(', ')}${seen.length > 3 ? '...' : ''}) ` +
      `and adds no entry for #${pr} (${WHATS_NEW}/YYYY-MM-DD-${pr}.txt): add one, or the label '${NO_NEWS}' if ` +
      'no player can tell the difference');
  }
  return problems;
}
