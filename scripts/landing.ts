// The home page uses the game's paintings but has no reason to transfer the full game art.
// Run after Vite resolves the HTML, before the offline manifest hashes it. Dev uses the originals.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Resvg } from '@resvg/resvg-js';
import type { Plugin } from 'vite';
import { kept, madeBy } from './kept.ts';
import { CLASSES } from '../src/data/classes/index.ts';
import { heroGuide } from './heroGuide.ts';

// Order the signature skills first and write the short descriptions for visitors. Read the
// names, class membership and icon keys at build time so the browser needs no game data.
const EFFECTS: Record<string, string> = {
  glacialNova: 'Freeze the foes around you to buy time for your next spell.',
  starfall: 'Call down three crystals to crush the pack and chill the survivors.',
  blink: 'Slip through the horde in a streak of light, leaving nearby foes dazed.',
  cinderburst: 'Hurl a fireball that bursts on impact and can set nearby foes alight.',
  stormcall: 'Charge your staff to unleash a wider, stronger bolt of lightning.',
  lifethread: 'Keep a beam of light on an ally to mend their wounds.',
  splinterBolt: 'Fire a seeking bolt that splits on impact to hunt two more targets.',
  voidLance: 'Open a portal and channel a beam through a whole line of foes.',
  maelstrom: 'Send a rolling firestorm through the pack and lash it with lightning.',
  hollowStar: 'Open a black hole that draws enemies in and swallows smaller foes.',
  tempest: 'Spin through a crowd, cutting down foes until your energy runs out.',
  cleave: 'Sweep your blade across the front line. Each hit restores energy.',
  crescent: 'Slam your weapon down and send lightning tearing through a line of foes.',
  bullRush: 'Charge into a pack and fling the foes you carry ahead of you.',
  powerStrike: 'Hold your attack for a crushing blow that knocks foes flat.',
  ironBellow: 'Drive foes back with a roar and surround yourself with spectral shields.',
  raiseShield: 'Brace against blows from the front. A heavy hit can break your guard.',
  turnabout: 'Seize a foe with your free hand and turn its back to your blade.',
  twinFangs: 'Lunge forward and strike with both blades in quick succession.',
  savageFists: 'Charge a punch to stun a foe. Each hit builds Frenzy.',
  pounce: 'Leap at a target and land a blow with both fists.',
  rampage: 'Advance behind a flurry of punches. Each hit builds Frenzy.',
  bloodrush: 'Dash through a line of foes, striking each one you pass.',
  wrath: 'Spend your Frenzy on a single blow. At full strength it cracks the ground.',
  unchained: 'Hold on to your Frenzy and build it beyond its usual limit.',
  colossusForm: 'Grow into a giant. Hurl smaller foes and pummel the heavy ones.',
  arrowRain: 'Rain arrows on a distant pack. Move your aim to follow the horde.',
  fanShot: 'Draw five arrows at once and loose them in a wide fan.',
  crimsonFlight: 'Pick a target. One arrow hunts down more foes or circles back to strike again.',
  nockShot: 'Tap to fire quickly or draw the bow further for a harder hit.',
  piercingShot: 'Loose a heavy arrow that pierces every foe in its path.',
  snarebloom: 'Fire a seed that erupts into vines, rooting nearby enemies.',
  strawman: 'Raise a scarecrow to draw a crowd away from you.',
};

const attribute = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

// Stretch the sheet by an integer number of cells. A position of 100% lines up the last
// cell's right/bottom edge, so the spacing denominator is the number of gaps.
const ICONS = [...new Set(Object.values(CLASSES).flatMap(c => c.skills.map(s => s.impl)))].filter(id => id !== 'potion');
const COLUMNS = 8;
const ROWS = Math.ceil(ICONS.length / COLUMNS);
const CELL = 104;
const percent = (n: number, count: number) => 100 * n / Math.max(1, count - 1) + '%';

const OWN = madeBy('./landing.ts');
const skillSheet = (root: string): Promise<Buffer> =>
  kept([OWN, 'skills', ...ICONS.flatMap(id => [id, readFileSync(join(root, 'src/ui/skillArt', id + '.webp'))])],
    () => drawSkillSheet(root));

async function drawSkillSheet(root: string): Promise<Buffer> {
  const canvas = createCanvas(COLUMNS * CELL, ROWS * CELL);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  for (const [i, id] of ICONS.entries()) {
    const image = await loadImage(readFileSync(join(root, 'src/ui/skillArt', id + '.webp')));
    ctx.drawImage(image, (i % COLUMNS) * CELL, Math.floor(i / COLUMNS) * CELL, CELL, CELL);
  }
  return canvas.encodeSync('webp', 82);
}

/** The homepage carousel and the guide share an order, deep links and one icon sheet. */
function skillsOf(hero: string) {
  const order = Object.keys(EFFECTS);
  const rank = (id: string) => Object.hasOwn(EFFECTS, id) ? order.indexOf(id) : order.length;
  return CLASSES[hero].skills.filter(skill => skill.impl !== 'potion').sort((a, b) => rank(a.impl) - rank(b.impl));
}

function iconStyle(id: string, dev: boolean) {
  const cell = ICONS.indexOf(id);
  const position = percent(cell % COLUMNS, COLUMNS) + ' ' + percent(Math.floor(cell / COLUMNS), ROWS);
  return 'background-position:' + position + (dev ? ';background-image:url(/landing-skills.webp)' : '');
}

export function landingSkills(): Plugin {
  return {
    name: 'last-stand-landing-skills',
    configureServer(server) {
      server.middlewares.use('/landing-skills.webp', async (_req, res, next) => {
        try {
          const sheet = await skillSheet(server.config.root);
          res.setHeader('Content-Type', 'image/webp');
          res.end(sheet);
        } catch (error) { next(error); }
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html, ctx) => {
        const icon = (id: string) => `<span class="skill-icon" style="${iconStyle(id, !!ctx.server)}"></span>`;
        const size = `--sheet-size:${COLUMNS * 100}% ${ROWS * 100}%`;
        if (ctx.path === '/heroes.html') return heroGuide(html, skillsOf, icon, size);
        return html.replace(/<!-- skills: (\w+) -->/g, (_, hero: string) => {
          const buttons = skillsOf(hero).map(({ impl: id, name, desc }, index) => {
            return `<a href="./heroes.html#${hero}/${id}" draggable="false" aria-label="${attribute(name)}" data-active="${index === 0}" data-effect="${attribute(EFFECTS[id] ?? desc)}"${index < 3 ? '' : ' inert'}>
                  ${icon(id)}
                </a>`;
          });
          return `<button class="back" aria-label="Previous ${hero} skills"><svg aria-hidden="true"><use href="#arrow"/></svg></button>
              <div class="skill-strip" style="${size}">
                ${buttons.join('\n              ')}
              </div>
              <button class="forward" aria-label="Next ${hero} skills"><svg aria-hidden="true"><use href="#arrow"/></svg></button>`;
        });
      },
    },
  };
}

const webp = (source: Buffer, width: number, quality: number, background?: string): Promise<Buffer> =>
  kept([OWN, 'webp', source, width, quality, background], () => drawWebp(source, width, quality, background));

async function drawWebp(source: Buffer, width: number, quality: number, background?: string): Promise<Buffer> {
  const image = await loadImage(source);
  const canvas = createCanvas(width, Math.round(image.height * width / image.width));
  const ctx = canvas.getContext('2d');
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.encodeSync('webp', quality);
}

export function landingArt(): Plugin {
  let root: string;
  return {
    name: 'last-stand-landing-art',
    apply: 'build',
    enforce: 'post',
    configResolved(config) { root = config.root; },
    async generateBundle(_options, bundle) {
      const home = bundle['index.html'];
      if (!home || home.type !== 'asset') return;
      const require = createRequire(import.meta.url);
      for (const family of ['alegreya-sans', 'cinzel']) {
        const source = readFileSync(require.resolve(`@fontsource/${family}/LICENSE`));
        this.emitFile({ type: 'asset', fileName: `licenses/${family}.txt`, source });
      }
      const read = (path: string) => readFileSync(join(root, path));
      const emit = (name: string, source: Buffer) => this.getFileName(this.emitFile({ type: 'asset', name, source }));
      const share = emit('landing.jpg', read('docs/screenshots/landing.jpg'));
      const sword = emit('sword.webp', await webp(read('public/brand/sword.png'), 180, 90));
      const crest = emit('crest.webp', await webp(read('public/loading-shield.webp'), 800, 84));
      const party = emit('heroes.webp', await webp(read('src/ui/gearPortraits.webp'), 960, 82));
      const sheet = emit('skills.webp', await skillSheet(root));
      // Bake the six octaves of smoke once instead of rasterizing SVG filters at several sizes on first paint.
      const skySource = read('src/ui/styles/sky.svg');
      const sky = await kept([OWN, 'sky', skySource], () => new Resvg(skySource).render().asPng());
      const dial = emit('sky.webp', await webp(sky, 940, 84, '#120907'));
      const html = home.source.toString()
        .replaceAll('https://last-stand.cc/landing.jpg', 'https://last-stand.cc/' + share)
        .replaceAll('src="./loading-shield.webp"', `src="./${crest}"`)
        .replace('</title>', `</title>
  <link rel="preload" as="image" href="./${dial}" fetchpriority="high">
  <link rel="preload" as="image" href="./${crest}" fetchpriority="high">
  <link rel="preload" as="image" href="./${party}" fetchpriority="high">
  <link rel="preload" as="image" href="./${sheet}" fetchpriority="low">
  <style>
    body .skill-icon { background-image: url(./${sheet}) }
    body .brand { background-image: url(./${sword}) }
    body .portrait { background-image: url(./${party}) }
    body .sky, body .classes .painting::before { background-image: url(./${dial}) }
  </style>`);
      home.source = html;
      const pictures = bundle['pictures.html'];
      if (pictures?.type === 'asset') {
        pictures.source = pictures.source.toString()
          .replace('</head>', `<style>body .brand { background-image: url(./${sword}) }</style></head>`);
      }
      for (const page of [home, pictures]) {
        if (page?.type !== 'asset') continue;
        let markup = page.source.toString();
        for (const [, path, width] of markup.matchAll(/<img [^>]*src="\.\/([^"]+)" data-thumbnail="(\d+)"/g)) {
          const asset = bundle[path];
          if (!asset || asset.type !== 'asset') this.error(`Missing screenshot ${path}`);
          const name = asset.names[0].replace(/\.[^.]+$/, '-thumb.webp');
          const thumb = emit(name, await webp(Buffer.from(asset.source), Number(width), 80));
          const full = path.endsWith('.jpg') ? ` data-full="./${path}"` : '';
          markup = markup.replace(`src="./${path}" data-thumbnail="${width}"`, `src="./${thumb}"${full}`);
        }
        page.source = markup;
      }
      const guide = bundle['heroes.html'];
      if (guide?.type === 'asset') {
        guide.source = guide.source.toString().replace('</head>', `<style>
    body .skill-icon { background-image: url(./${sheet}) }
    body .painting::before, body .hero-tabs a .tab-label::before { background-image: url(./${dial}) }
    body .brand { background-image: url(./${sword}) }
  </style></head>`);
      }
    },
  };
}
