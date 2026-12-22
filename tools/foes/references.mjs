// `npm run foes:refs -- <foes>`: a foe's reference pictures, made by Codex from its brief (briefs/<foe>.md) and the
// studio's pictures of it as it stands, several foes at once, each cut into the views it's compared by. README.md says
// how; docs/agents/foe-models.md what a reference must pass before it's used.
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lowerPriority } from '../lab/node/priority.mjs';
import { joined } from './joined.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const BRIEFS = join(HERE, 'briefs');
/** the studio's pictures of each foe as it stands (foes.mjs) */
const OURS = join(HERE, 'out');
/** where the references go, and Codex's own scratch: inside the repo, where its sandbox may write */
const REFERENCES = join(ROOT, '.tmp/foe-refs');
const SCRATCH = join(ROOT, '.tmp/codextmp');
/** the pictures of a set, in the order they're made */
const VIEWS = ['sheet', 'quarter', 'head', 'headside'];
/** the sets made at once (Codex draws them on its own servers), and how long one may take (ms): some 10 to 20
 *  minutes */
const AT_ONCE = 8;
const MOST = 40 * 60_000;

/** What the mood asks of a foe by what it's made of. */
const MADE = {
  bone: {
    anatomy: 'a real skeleton whose bones meet at real joints',
    joints: 'is a real bone joint, the two bones shaped to each other and touching',
    mood: `clean, dry, smooth ivory bone. This creature IS a living skeleton and must read as one at once: a
rounded skull with big expressive eye sockets, bare bones with nothing on them. It is a storybook skeleton, likeable and
a little comical. NO skin, no flesh, no muscle, no gore, no blood, no rot, no needle teeth, no scream. The finish stays
that of a top-quality realistic character: real bone with fine cracks and worn edges, real cloth, crystal and iron.`,
  },
  body: {
    anatomy: 'one continuous body with no gaps or stacked balls',
    joints: 'is part of one body, with the real shape of its kind',
    mood: `a well-fed healthy body. NO gore, no blood, no wounds, no torn or rotting flesh, no exposed bones
or ribs, no human skulls, no starved or corpse-like body, no gaping mouth of needle teeth, no body horror. The finish
stays that of a top-quality realistic character: real skin, wood, stone, cloth and moss, finely detailed.`,
  },
  spirit: {
    anatomy: 'every part of it one solid, believable thing, no gaps or stacked balls',
    joints: 'of a spirit is soft and rounded',
    mood: `soft rounded shapes. NO gore, no scream, no torn face, no horror: a gentle storybook ghost. The
finish stays top-quality and realistic: real metal, real light, real mist, finely detailed.`,
  },
};

/** The close-ups' words, unless a brief has its own. */
const CLOSE = {
  head: 'head, neck and shoulders close up, from the front and slightly from its own left',
  headside: 'head, neck and shoulders close up, exact left profile, facing the left of the picture',
};

/** A foe's brief: what it's made of, its close-ups' own words, and what it is. */
function readBrief(foe) {
  const file = join(BRIEFS, `${foe}.md`);
  if (!existsSync(file)) throw new Error(`foes:refs: no brief ${relative(ROOT, file)} (write one: README.md)`);
  const [settings, ...what] = readFileSync(file, 'utf8').replaceAll('\r', '').split('\n\n');
  const said = Object.fromEntries(settings.split('\n').map((line) => {
    const colon = line.indexOf(':');
    return [line.slice(0, colon), line.slice(colon + 1).trim()];
  }));
  if (!MADE[said.made]) {
    throw new Error(`foes:refs: ${foe} is made of ${Object.keys(MADE).join(', ')}, not ${said.made}`);
  }
  return { made: MADE[said.made], close: { ...CLOSE, ...said }, what: what.join('\n\n').trim() };
}

/** What Codex is asked for `foe`. */
function promptFor(foe) {
  const { made, close, what } = readBrief(foe);
  return `You are making reference pictures of one creature with your image generation tool. Write the pictures into the
current folder with exactly the names below. Create or change no other file. Do not read other folders.

The attached picture is our current, plain version of the creature: front, three-quarter, side, back, above, and two
close-ups of the head. Keep its design (who it is, what it wears, where each thing sits, its colours, its pose, its
proportions as a whole) and show the same creature as a finished, top-quality, realistic real-time character:
believable anatomy, ${made.anatomy}, rich sculpted detail, real materials. It is an original design. Do not imitate or
name any existing game, film, character or artist.

MOOD: this is an adventure for the whole family, played by children from about seven, not a horror game. The creature
is a grand, characterful opponent: proud, grumpy or mischievous, never horrifying. Appealing, clear shapes with some
roundness, expressive readable eyes, ${made.mood}

THE FACE: ignore the face in the attached picture, its shape and its expression: it is a crude placeholder. Design the
face afresh from the words below, well shaped and full of character: it is what a player remembers.

THE CREATURE: ${what}

JOINTS: every knee, elbow, wrist, ankle and shoulder ${made.joints}. Never a ball seated in a ring, or a limb pushed
into a socket. Both hands have the same count of fingers, each with three segments, none fused.

EVERY PICTURE: plain flat mid blue-grey background (#5a6272), soft even studio light from the front and above, no cast
shadow on the background, no floor, no text, no labels, no border, no other object. Photographic realism, sharp, no
painterly strokes, no fog, no depth-of-field blur, no glow haze round the creature. Long lens, straight on, no
wide-angle distortion. The whole creature in frame with a small margin, except in the close-ups.

Make these, in this order. Look at each after making it, and make it again if the anatomy is wrong (fingers, toes,
joints), if a view disagrees with the others, if anything is on the wrong side, or if it looks painted.

1. sheet.png, landscape: the creature four times side by side at the same size with clear background between them:
   front; three-quarter (turned so we see it from its own front left); its left side in profile, facing the left of the
   picture; its back. Heads level, feet level. The same relaxed standing pose in all four.
Then, using sheet.png as the reference for who it is, each a picture of its own, larger and in more detail, exactly the
same creature:
2. quarter.png, tall portrait (2:3): the whole creature from its own front left, as in the sheet.
3. head.png, portrait: ${close.head}.
4. headside.png, portrait: ${close.headside}.

When done, list the files.
`;
}

/** Codex's own copies of the pictures of the run logged in `log`, deleted: 20 to 35 MB a set, kept in its home. */
function clearCopies(log) {
  const session = /session id: ([0-9a-f-]{36})/.exec(readFileSync(log, 'utf8'))?.[1];
  if (session) rmSync(join(homedir(), '.codex/generated_images', session), { recursive: true, force: true });
}

/** `foe`'s set made, in a folder of its own; what's missing of it, if anything. */
async function make(foe) {
  const folder = join(REFERENCES, foe);
  mkdirSync(folder, { recursive: true });
  const ours = join(REFERENCES, `${foe}-ours.png`);
  const pictured = ['body', 'head'].map((sheet) => join(OURS, `${foe}-${sheet}.png`));
  if (!pictured.every(existsSync)) throw new Error(`${foe}: picture it first (npm run foes -- ${foe})`);
  await joined(pictured, { high: 700, across: 1 }, ours);
  const log = join(REFERENCES, `${foe}.log`);
  const said = createWriteStream(log);
  const codex = spawn('codex', ['exec', '-c', 'daybreak=false', '-C', folder, '--skip-git-repo-check',
    '-s', 'workspace-write', '-i', ours], {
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
  return VIEWS.filter((view) => !existsSync(join(folder, `${view}.png`)));
}

const words = process.argv.slice(2);
const prompts = words.includes('--prompt');
const known = readdirSync(BRIEFS).map((file) => file.replace('.md', ''));
const foes = words.filter((word) => word !== '--prompt');
const unknown = foes.filter((foe) => !known.includes(foe));
if (unknown.length || !foes.length) {
  throw new Error(`foes:refs: name foes that have a brief, not "${unknown.join(' ')}" (${known.join(', ')})`);
}
mkdirSync(SCRATCH, { recursive: true });
if (prompts) {
  for (const foe of foes) writeFileSync(join(REFERENCES, `${foe}-prompt.md`), promptFor(foe));
  process.exit(0);
}
lowerPriority();
const began = performance.now();
const left = [...foes];
let failed = false;
await Promise.all(Array.from({ length: Math.min(AT_ONCE, left.length) }, async () => {
  for (let foe = left.shift(); foe; foe = left.shift()) {
    const missing = await make(foe).catch((error) => [error.message]);
    failed ||= missing.length > 0;
    const minutes = ((performance.now() - began) / 60_000).toFixed(1);
    if (missing.length) console.log(`${foe}: MISSING ${missing.join(', ')} (${minutes} min; its log beside it)`);
    else {
      const all = join(REFERENCES, `${foe}-all.jpg`);
      await joined(VIEWS.map((view) => join(REFERENCES, foe, `${view}.png`)), { high: 700, across: 4 }, all);
      console.log(`${foe}: ${relative(ROOT, all)} (${minutes} min)`);
    }
  }
}));
process.exit(failed ? 1 : 0);
