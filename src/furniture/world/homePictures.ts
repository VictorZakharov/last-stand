// The room builder, Furnish previews and a visitor's living room all paint the same oils.
import { FRAMES, type Frame } from '../data/gallery.ts';
import { mulberry } from '../../util.ts';
import { wildlife, studies } from './homeCollection.ts';

type Brush = CanvasRenderingContext2D;

/** A painting in oils: hills under an evening sky, a river winding through them, a few trees, in a gilt frame's
 *  canvas (`w` by `h` px). */
function landscape(cx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const sky = cx.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, '#3a4a6a'); sky.addColorStop(0.6, '#c88a50'); sky.addColorStop(1, '#e8c080');
  cx.fillStyle = sky;
  cx.fillRect(0, 0, w, h);
  let r = seed;
  const rnd = (): number => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  // (hills, far to near, darker as they come)
  const hills = ['#6a6a5a', '#4a5a3a', '#2e4428', '#1e2e1a'];
  hills.forEach((colour, k) => {
    cx.fillStyle = colour;
    cx.beginPath();
    const base = h * (0.5 + k * 0.12);
    cx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 16) cx.lineTo(x, base - Math.sin(x / w * (3 + k) + k * 2.1) * h * 0.06 - rnd() * h * 0.02);
    cx.lineTo(w, h);
    cx.fill();
  });
  // (the river catching the sky)
  cx.strokeStyle = 'rgba(232,192,128,0.75)';
  cx.lineWidth = h * 0.03;
  cx.beginPath();
  cx.moveTo(w * 0.45, h * 0.62);
  cx.bezierCurveTo(w * 0.3, h * 0.75, w * 0.7, h * 0.82, w * 0.5, h);
  cx.stroke();
  // (trees, dark crowns on short trunks)
  for (let k = 0; k < 7; k++) {
    const x = rnd() * w, y = h * (0.7 + rnd() * 0.22), s = h * (0.04 + rnd() * 0.04);
    cx.fillStyle = '#141e10';
    cx.fillRect(x - s * 0.1, y - s * 0.2, s * 0.2, s);
    cx.beginPath();
    cx.arc(x, y - s * 0.5, s * 0.6, 0, Math.PI * 2);
    cx.fill();
  }
  // (a varnish's warmth over it all, and a dark edge where the frame shades it)
  cx.fillStyle = 'rgba(120,70,20,0.12)';
  cx.fillRect(0, 0, w, h);
  cx.strokeStyle = 'rgba(0,0,0,0.45)';
  cx.lineWidth = w * 0.03;
  cx.strokeRect(0, 0, w, h);
}

function wash(c: Brush, stops: string[], top = 0, height = 500) {
  const ink = c.createLinearGradient(0, top, 0, top + height);
  stops.forEach((tone, i) => ink.addColorStop(i / (stops.length - 1), tone));
  c.fillStyle = ink;
  c.fillRect(0, top, 500, height);
}

function disc(c: Brush, x: number, y: number, radius: number, tone: string) {
  c.fillStyle = tone;
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.fill();
}

function shape(c: Brush, tone: string, path: string) {
  c.fillStyle = tone;
  c.fill(new Path2D(path));
}

// A lantern throwing light past the headland over a moonlit sea.
function beacon(c: Brush) {
  const rnd = mulberry(88);
  wash(c, ['#0a132d', '#23497a', '#459cad', '#c7edc4'], 0, 316);
  for (let i = 0; i < 110; i++) disc(c, rnd() * 500, rnd() * 215, 0.3 + rnd(), '#fff9dc99');
  for (const r of [112, 87, 68]) disc(c, 151, 138, r, '#d1fdfa17');
  disc(c, 151, 138, 55, '#fff7d2');
  shape(c, '#8fd9d888', 'M0 188L252 163L184 180L312 178L198 192Z');
  wash(c, ['#6ebcc0', '#285986', '#192e54', '#0e163a'], 316, 184);
  for (let i = 0; i < 500; i++) {
    const x = rnd() * 530 - 30, y = 316 + rnd() * 184;
    c.fillStyle = Math.abs(x - 148) < rnd() * 75 ? '#ffe5ad9e' : '#a5d6e348';
    c.fillRect(x, y, rnd() * 35, 1 + rnd() * 3);
  }
  shape(c, '#13243b', 'M500 266L446 251L395 277L347 267L294 308L225 340L282 365L383 395L500 425Z');
  shape(c, '#26495b', 'M500 277L444 264L374 311L335 316L311 353L344 335L500 373Z');
  shape(c, '#ffe6a5', 'M300 289L324 135H361L382 285L342 295Z');
  shape(c, '#924036', 'M311 216L368 191L373 224L306 248Z');
  shape(c, '#30233c77', 'M344 145H361L382 285L342 295Z');
  for (const y of [174, 222, 268]) {
    c.fillStyle = '#3c2531';
    c.fillRect(328, y, 7, 15);
  }
  shape(c, '#12182a', 'M308 136H376V148H308ZM311 107L341 76L373 107ZM321 105H363V137H321Z');
  c.fillStyle = '#fff1ab';
  c.fillRect(325, 107, 33, 26);
  shape(c, '#fff9b245', 'M344 113L0 34V191L344 126Z');
  for (const r of [65, 38, 20]) disc(c, 339, 118, r, '#ffca5c33');
  shape(c, '#0c1628', 'M0 365L46 410L96 402L116 434L162 425L313 481L414 431L500 436V500H0Z');
}

// Low sun behind the keep, stacked ridge lines with lit windows on the near face.
function citadel(c: Brush) {
  const rnd = mulberry(164);
  wash(c, ['#522743', '#da6144', '#ffbd69', '#fada94']);
  disc(c, 293, 185, 117, '#ffd679');
  disc(c, 293, 185, 98, '#ffe69e');
  for (let i = 0; i < 54; i++) {
    c.fillStyle = '#ffe69944';
    c.fillRect(rnd() * 530 - 30, 50 + rnd() * 240, 4 + rnd() * 100, rnd() * 5);
  }
  shape(c, '#b34b46', 'M0 190L85 281L196 227L322 301L500 181V500H0Z');
  shape(c, '#793044', 'M0 320L104 279L233 323L367 297L500 238V500H0Z');
  for (const [x, y, w] of [[168, 206, 47], [236, 132, 62], [294, 187, 41], [344, 215, 44], [125, 242, 43]]) {
    c.fillStyle = '#442136';
    c.fillRect(x - w / 2, y, w, 370 - y);
    c.fillStyle = '#bf4b38';
    c.fillRect(x + w / 4, y, w / 4, 370 - y);
    for (let j = 0; j < 4; j++) {
      c.fillStyle = '#ffcf77';
      c.fillRect(x - 10, y + 15 + j * 35, 5, 12);
      c.fillRect(x + 5, y + 15 + j * 35, 5, 12);
    }
    shape(c, '#361933', `M${x-w*.65} ${y}L${x} ${y-w*1.3}L${x+w*.65} ${y}Z`);
    c.fillStyle = '#2a1628';
    c.fillRect(x - 1, y - w * 1.3 - 20, 2, 30);
    shape(c, '#972537', `M${x} ${y-w*1.3-20}l27 4 -27 8Z`);
  }
  shape(c, '#291829', 'M0 463L90 416L115 331L204 299L349 317L431 450L500 471V500H0Z');
  shape(c, '#8a3936', 'M328 318L381 340L394 390L353 367L358 414L307 342L231 329Z');
  shape(c, '#191229', 'M0 310L107 404L205 430L246 477L425 385L500 353V500H0Z');
  for (let i = 0; i < 45; i++) {
    const x = rnd() * 540 - 20, y = 324 + Math.sin(x / 175) * 90 + rnd() * 110;
    shape(c, '#191229', `M${x} ${y}l-18 53 10 -5 -22 44h59l-23 -43 12 5Z`);
  }
}

// A white hart framed by the dark canopy. Mirror the two halves of his rack and mask.
function hart(c: Brush) {
  const rnd = mulberry(901);
  wash(c, ['#092b36', '#387065', '#bbbe80', '#537348', '#0b3431']);
  disc(c, 250, 233, 142, '#f6db8299');
  disc(c, 250, 233, 134, '#f6db82bb');
  for (let i = 0; i < 45; i++) {
    const x = rnd() * 500, depth = Math.abs(x - 250);
    if (depth < 143) continue;
    c.fillStyle = '#0621257d';
    c.fillRect(x, 0, rnd() * 13, 500);
    for (let j = 0; j < 20; j++) disc(c, x + rnd() * 110 - 55, rnd() * 112, rnd() * 20, '#0c3434ad');
  }
  for (const sign of [-1, 1]) {
    c.save();
    c.translate(250, 0);
    c.scale(sign, 1);
    shape(c, '#ede1bb', 'M-1 302L28 315Q30 366 85 393L139 500H-1Z');
    shape(c, '#947958', 'M37 366L75 411L58 403L107 488L79 462L90 500L29 451Z');
    shape(c, '#472616', 'M18 289Q38 237 92 214Q175 175 145 56Q162 71 164 123L190 91Q185 126 163 147Q151 200 102 225Q51 243 38 298Z');
    shape(c, '#66341a', 'M124 193Q81 125 115 65Q100 117 125 141L133 108Q137 156 139 174Z M71 233Q40 202 52 148Q54 193 83 221Z');
    shape(c, '#d1ac7c', 'M33 298Q91 246 134 252Q100 313 44 313Z');
    shape(c, '#543129', 'M47 300Q77 273 115 261Q79 300 47 304Z');
    shape(c, '#fbefce', 'M-1 266L35 272L57 310L26 344L14 378H-1Z');
    shape(c, '#ba9468', 'M16 289L36 274L55 307L27 327Z');
    shape(c, '#352025', 'M20 314Q37 302 43 305Q39 318 20 314Z');
    disc(c, 35, 310, 2, '#ffffff');
    shape(c, '#251f22', 'M-1 365L16 362L9 376H-1Z');
    c.restore();
  }
  for (let i = 0; i < 175; i++) {
    const x = rnd() * 500, y = rnd() * 500;
    if (Math.abs(x - 250) > 143) disc(c, x, y, rnd() * 4, '#ffe070af');
  }
}

export function homePicture(frame: Frame, choice: number) {
  return (c: Brush, w: number, h: number) => {
    c.save();
    const subject = [beacon, citadel, hart, ...wildlife, ...studies][choice - 1];
    if (!subject) landscape(c, w, h, FRAMES[frame]);
    else {
      // Centre-crop the square paintings in the wider loft and the two upright frames.
      const side = Math.max(w, h);
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
      c.translate((w - side) / 2, (h - side) / 2);
      c.scale(side / 500, side / 500);
      subject(c);
      // A scattering of dry brush marks and the gilt frame's occlusion.
      const rnd = mulberry(532);
      if (w > 100) for (let i = 0; i < 4200; i++) {
        c.fillStyle = rnd() > .5 ? '#f3d49015' : '#190f191b';
        c.fillRect(rnd() * 500, rnd() * 500, rnd() * 10, 1 + rnd());
      }
      const shade = c.createRadialGradient(250, 249, 118, 250, 249, 350);
      shade.addColorStop(0, 'transparent');
      shade.addColorStop(1, '#21080688');
      c.fillStyle = shade;
      c.fillRect(0, 0, 500, 500);
    }
    c.restore();
  };
}
