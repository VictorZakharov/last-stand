// The home page uses the game's paintings but has no reason to transfer the full game art.
// Run after Vite resolves the HTML, before the offline manifest hashes it. Dev uses the originals.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Resvg } from '@resvg/resvg-js';
import type { Plugin } from 'vite';

async function webp(source: Buffer, width: number, quality: number, background?: string): Promise<Buffer> {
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
      const read = (path: string) => readFileSync(join(root, path));
      const emit = (name: string, source: Buffer) => this.getFileName(this.emitFile({ type: 'asset', name, source }));
      const share = emit('landing.jpg', read('docs/screenshots/landing.jpg'));
      const crest = emit('crest.webp', await webp(read('public/loading-shield.webp'), 800, 84));
      const party = emit('heroes.webp', await webp(read('src/ui/gearPortraits.webp'), 960, 82));
      // Bake the six octaves of smoke once instead of rasterizing SVG filters at several sizes on first paint.
      const sky = new Resvg(read('src/ui/styles/sky.svg')).render().asPng();
      const dial = emit('sky.webp', await webp(sky, 940, 84, '#120907'));
      let html = home.source.toString()
        .replaceAll('https://last-stand.cc/landing.jpg', 'https://last-stand.cc/' + share)
        .replaceAll('src="./loading-shield.webp"', `src="./${crest}"`)
        .replace('</title>', `</title>
  <link rel="preload" as="image" href="./${dial}" fetchpriority="high">
  <link rel="preload" as="image" href="./${crest}" fetchpriority="high">
  <link rel="preload" as="image" href="./${party}" fetchpriority="high">
  <style>
    body .brand { background-image: url(./${crest}) }
    body .portrait { background-image: url(./${party}) }
    body .sky, body .classes .painting::before { background-image: url(./${dial}) }
  </style>`);
      for (const [, path, width] of html.matchAll(/<img [^>]*src="\.\/([^"]+)" data-thumbnail="(\d+)"/g)) {
        const asset = bundle[path];
        if (!asset || asset.type !== 'asset') this.error(`Missing home page image ${path}`);
        const name = asset.names[0].replace(/\.[^.]+$/, '-thumb.webp');
        const thumb = emit(name, await webp(Buffer.from(asset.source), Number(width), 80));
        const full = path.endsWith('.jpg') ? ` data-full="./${path}"` : '';
        html = html.replace(`src="./${path}" data-thumbnail="${width}"`, `src="./${thumb}"${full}`);
      }
      home.source = html;
    },
  };
}
