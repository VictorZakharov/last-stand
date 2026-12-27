// `npm run foes:cards -- <foes>`: a foe's painted card, as a Versus mob player picks it by (src/ui/foeCards/), painted
// by Codex from the foe's brief (briefs/<foe>.md) and the studio's pictures of it, several foes at once. `--add` makes
// the paintings into the game's WebP files, `--sheet` stands them side by side at a card's size. README.md says how.
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { lowerPriority } from '../lab/node/priority.mjs';
import { encodeWebp } from '../webp.mjs';
import { joined } from './joined.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const BRIEFS = join(HERE, 'briefs');
/** the studio's pictures of each foe as it stands (foes.mjs) */
const OURS = join(HERE, 'out');
/** where the paintings go, and Codex's own scratch: inside the repo, where its sandbox may write */
const PAINTED = join(ROOT, '.tmp/foe-cards');
const SCRATCH = join(ROOT, '.tmp/codextmp');
/** the game's own, and what each is: wider than tall as a card is, at twice its size on a 1080p screen */
const GAME = join(ROOT, 'src/ui/foeCards');
const CARD = { width: 256, height: 208, quality: 84 };
/** the paintings made at once (Codex draws them on its own servers), and how long one may take (ms) */
const AT_ONCE = 9;
const MOST = 25 * 60_000;
/** the party portrait every card is painted to match */
const STYLE = join(ROOT, 'src/ui/portraits/warrior/portrait-warrior-11.webp');

/** the portrait as Codex takes it */
const STYLE_PNG = join(PAINTED, 'style.png');

/** What Codex is asked for `foe`. */
function promptFor(foe) {
  const brief = readFileSync(join(BRIEFS, `${foe}.md`), 'utf8').replaceAll('\r', '');
  const what = brief.split('\n\n').slice(1).join('\n\n').trim();
  return `Paint one picture with your image generation tool: the card art of a creature in a fantasy action game, seen
on a small card at the foot of the screen. Write it into the current folder as card.png. Create or change no other
file. Do not read other folders.

The first attached picture is the creature as the game models it: keep who it is, its shapes, its colours, what it
wears and holds. The second attached picture is a hero's portrait from the same game: match its craft (a finished
digital painting, lit from one side, real materials, deep shadows), not its subject.

THE CREATURE: ${what}

THE PICTURE, a landscape of 5 by 4:
- its head, shoulders and whatever it is known by (a weapon, horns, a hat, a crystal), LARGE: the head's middle at a
  third of the way down, the creature filling the frame from edge to edge, cropped by the frame where it must be;
- turned a little to one side, a bold silhouette that is told apart from any other creature at 90 pixels wide;
- a strong warm key light on the face, a cooler rim light along one edge, clear bright eyes;
- behind it a plain dark backdrop, warm charcoal to near black, darker toward the corners, nothing in it;
- the lowest quarter falls into shadow and holds no detail that matters: figures are written over it.
No text, letters, numbers, frame, border, card edge, logo or watermark. No other creature.

MOOD: an adventure for the whole family: a grand, characterful opponent, proud, grumpy or mischievous. No gore, no
blood, no wounds, no rot, no scream, no horror. An original design: imitate and name no existing game, film,
character or artist.

Look at it after making it, also shrunk to 90 by 73 pixels: make it again if the creature is small in the frame, if it
can't be told at that size, if it's murky, or if anything is written on it. When done, say its name.
`;
}

/** Codex's own copies of the pictures of the run logged in `log`, deleted: kept in its home otherwise. */
function clearCopies(log) {
  const session = /session id: ([0-9a-f-]{36})/.exec(readFileSync(log, 'utf8'))?.[1];
  if (session) rmSync(join(homedir(), '.codex/generated_images', session), { recursive: true, force: true });
}

/** `foe`'s card painted, in a folder of its own. */
async function paint(foe) {
  const folder = join(PAINTED, foe);
  mkdirSync(folder, { recursive: true });
  const ours = join(PAINTED, `${foe}-ours.png`);
  const pictured = ['body', 'head'].map((sheet) => join(OURS, `${foe}-${sheet}.png`));
  if (!pictured.every(existsSync)) throw new Error(`picture it first (npm run foes -- ${foe})`);
  await joined(pictured, { high: 700, across: 1 }, ours);
  const log = join(PAINTED, `${foe}.log`);
  const said = createWriteStream(log);
  const codex = spawn('codex', ['exec', '-c', 'daybreak=false', '-c', 'model_reasoning_effort=medium', '-C', folder,
    '--skip-git-repo-check', '-s', 'workspace-write', '-i', ours, '-i', STYLE_PNG], {
    shell: process.platform === 'win32',
    windowsHide: true,
    timeout: MOST,
    env: { ...process.env, TEMP: SCRATCH, TMP: SCRATCH },
  });
  codex.stdout.pipe(said);
  codex.stderr.pipe(said);
  codex.stdin.end(promptFor(foe));
  await new Promise((done) => { codex.on('close', done); });
  clearCopies(log);
  if (!existsSync(join(folder, 'card.png'))) throw new Error(`no card.png (${relative(ROOT, log)})`);
}

/** The painting of `foe` drawn over a card of `width` by `height`, its middle kept, a taller one's top kept more. */
async function cardOf(foe, width, height) {
  const painting = await loadImage(join(PAINTED, foe, 'card.png'));
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  const scale = Math.max(width / painting.width, height / painting.height);
  const [wide, tall] = [painting.width * scale, painting.height * scale];
  context.imageSmoothingQuality = 'high';
  context.drawImage(painting, (width - wide) / 2, (height - tall) * 0.3, wide, tall);
  return canvas;
}

/** `foe`'s painting made into the game's file. */
async function add(foe) {
  const canvas = await cardOf(foe, CARD.width, CARD.height);
  const { data } = canvas.getContext('2d').getImageData(0, 0, CARD.width, CARD.height);
  const file = join(GAME, `foe-card-${foe}.webp`);
  const coded = await encodeWebp(data, CARD.width, CARD.height, CARD.quality);
  mkdirSync(GAME, { recursive: true });
  writeFileSync(file, coded);
  console.log(`${foe}: ${relative(ROOT, file)} (${(coded.length / 1024).toFixed(1)} KB)`);
}

/** The paintings side by side, large and at a card's size, unnamed: each must be told from every other. */
async function sheet(foes) {
  const across = 6;
  const down = Math.ceil(foes.length / across);
  const [wide, tall] = [CARD.width + 8, CARD.height + 8];
  const [small, low] = [104, 84];
  const canvas = createCanvas(across * wide, down * (tall + low + 8));
  const context = canvas.getContext('2d');
  context.fillStyle = '#14110d';
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (const [i, foe] of foes.entries()) {
    const [x, y] = [(i % across) * wide, Math.floor(i / across) * tall];
    context.drawImage(await cardOf(foe, CARD.width, CARD.height), x, y);
    const under = down * tall + Math.floor(i / across) * (low + 8);
    context.drawImage(await cardOf(foe, small, low), (i % across) * (small + 8), under);
  }
  const file = join(PAINTED, 'sheet.png');
  writeFileSync(file, canvas.toBuffer('image/png'));
  console.log(relative(ROOT, file));
}

const words = process.argv.slice(2);
const known = readdirSync(BRIEFS).map((file) => file.replace('.md', ''));
const named = words.filter((word) => !word.startsWith('--'));
const foes = named.includes('all') ? known : named;
const unknown = foes.filter((foe) => !known.includes(foe));
if (unknown.length || !foes.length) {
  throw new Error(`foes:cards: name foes that have a brief, or all, not "${unknown.join(' ')}" (${known.join(', ')})`);
}
mkdirSync(SCRATCH, { recursive: true });
mkdirSync(PAINTED, { recursive: true });
lowerPriority();
let failed = false;
if (words.includes('--sheet')) await sheet(foes);
if (words.includes('--add')) for (const foe of foes) await add(foe);
if (!words.includes('--sheet') && !words.includes('--add')) {
  await joined([STYLE], { high: 512, across: 1 }, STYLE_PNG);
  const began = performance.now();
  const left = [...foes];
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, left.length) }, async () => {
    for (let foe = left.shift(); foe; foe = left.shift()) {
      const wrong = await paint(foe).then(() => '', (error) => error.message);
      failed ||= !!wrong;
      const minutes = ((performance.now() - began) / 60_000).toFixed(1);
      console.log(`${foe}: ${wrong ? `FAILED ${wrong}` : 'painted'} (${minutes} min)`);
    }
  }));
}
process.exit(failed ? 1 : 0);
