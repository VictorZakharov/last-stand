// The room builder, Furnish previews and a visitor's living room all paint the same oils.
import { FRAMES, type Frame } from '../data/gallery.ts';
import { mulberry } from '../../util.ts';
import { wildlife, studies } from './homeCollection.ts';

type Brush = CanvasRenderingContext2D;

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

/** The river bends into the light. Keep the bridge and the sun inside all three frame crops. */
function valley(c: Brush, seed: number) {
  const rnd = mulberry(seed);
  const dab = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  };
  wash(c, ['#263966', '#976293', '#f58c75', '#ffd279', '#fff2b0'], 0, 268);
  const halo = c.createRadialGradient(294, 174, 44, 294, 174, 166);
  halo.addColorStop(0, '#ffdf76');
  halo.addColorStop(1, '#ff916900');
  c.fillStyle = halo;
  c.fillRect(0, 0, 500, 268);
  disc(c, 294, 174, 53, '#fff5bc');
  // Warm edges of the long evening clouds.
  for (const [x, y, width] of [[-20, 99, 175], [142, 84, 94], [328, 126, 225], [225, 157, 63]]) {
    for (let i = 0; i < 28; i++) {
      const u = rnd();
      dab(x + u * width, y - rnd() * 13 * Math.sin(Math.PI * u), width * rnd() * .4, 1 + rnd() * 3, '#ffe6ad65');
    }
    dab(x, y + 2, width * 1.22, 2, '#fff4c485');
  }
  for (const [x, y, size] of [[218, 132, 1], [244, 117, .72], [268, 129, .53]]) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    shape(c, '#5d3a55', 'M-13 -6Q-6 -7 0 -1Q6 -9 14 -8Q5 -5 0 3Q-5 -3 -13 -6');
    c.restore();
  }
  shape(c, '#ef9975', 'M0 167L119 191L171 157L211 188L239 166L287 209L359 143L456 200L500 169V293H0Z');
  shape(c, '#b36a78', 'M0 147L128 196L183 174L219 214L251 201L276 213L301 200L324 203L384 154L500 181V300H0Z');
  shape(c, '#795674', 'M0 133L56 160L85 140L142 77L165 110L181 119L224 182L290 237L500 215V300H0Z');
  shape(c, '#ed8971', 'M142 77L165 110L181 119L224 182L280 229L194 190L182 165L182 177L151 138L162 171L131 142Z');
  shape(c, '#ffdeb2', 'M77 149L142 77L165 110L181 119L202 150L162 125L165 138L141 105L125 137L124 124L108 137L111 126Z');
  shape(c, '#574969', 'M0 181L108 155L155 202L210 221L255 254H0ZM500 103L437 132L397 175L373 177L300 232L500 249Z');
  shape(c, '#c7726c', 'M437 132L397 175L373 177L300 232L355 210L391 188L383 208L421 162L416 180Z');
  shape(c, '#427077', 'M0 186Q72 182 162 221T289 254L387 205L500 191V300H0Z');
  shape(c, '#f3ba79', 'M100 232L389 248L237 261Z');
  // The lit side of the bend widens toward the viewer. Break its reflection up into short strokes.
  wash(c, ['#ffe095', '#f2b273', '#42a5a0', '#28466b'], 246, 254);
  for (let i = 0; i < 280; i++) {
    const v = rnd(), x = 305 - v * 124 + (rnd() - .5) * (50 + v * 170);
    dab(x, 246 + v * 246, 3 + rnd() * (9 + v * 33), 1 + v * 2, i % 3 ? '#ffedaf99' : '#e1fffa8c');
  }
  shape(c, '#285566', 'M0 190Q116 215 178 236T289 249L215 259L0 290Z');
  shape(c, '#295163', 'M500 171L363 226Q195 269 424 275L500 276Z');
  shape(c, '#71834e', 'M0 238Q146 233 235 268C362 298 319 279 96 322L0 311Z');
  shape(c, '#f2b64e', 'M0 255L161 261L277 283L240 294L78 279Z');
  shape(c, '#db9149', 'M500 241Q204 262 371 284L500 297Z');
  shape(c, '#346055', 'M500 246C142 276 525 270 245 312L500 330Z');

  // A little group of cottages and a single tower above the bridge.
  for (const [x, y, w, h] of [[181, 262, 18, 32], [158, 270, 28, 16], [203, 274, 30, 17], [136, 277, 24, 14]]) {
    const peak = h > w ? 24 : 12;
    dab(x - w / 2, y - h, w, h, '#ffcf83');
    dab(x - w / 2, y - h, w * .43, h, '#993e44');
    shape(c, '#612b40', `M${x-w*.65} ${y-h}L${x} ${y-h-peak}L${x+w*.65} ${y-h}Z`);
    dab(x - 4, y - h + 3, 3, 5, '#fff8ae');
    dab(x + 3, y - h + 4, 4, 6, '#78454b');
  }
  shape(c, '#27394c', 'M150 331Q258 241 367 331L362 352L299 336C294 296 214 296 209 336L151 354Z');
  shape(c, '#fbb665', 'M150 331Q258 241 367 331Q255 256 150 337Z');
  shape(c, '#bc7141', 'M207 335C216 291 291 291 302 335L294 335C283 299 223 301 212 335Z');
  for (let i = -3; i <= 3; i++) {
    const x = 254 + i * 11, y = 302 + i * i * 1.32;
    shape(c, '#f2b467', `M${x} ${y}l${i + 1} -5h-3Z`);
  }
  shape(c, '#20444b', 'M500 271Q398 284 381 306Q359 323 279 343Q428 373 500 414ZM0 262L216 332Q175 351 103 372L0 368Z');
  shape(c, '#cb7937', 'M0 322C468 373 84 361 100 500H0Z');
  shape(c, '#192f39', 'M0 319C445 382 70 352 97 500H0ZM500 341C314 363 269 394 195 500H500Z');
  shape(c, '#e19d46', 'M500 337Q374 354 298 394L358 378L500 367Z');

  function pine(x: number, ground: number, high: number, shade: string) {
    c.save();
    c.translate(x, ground);
    c.scale(high / 100, high / 100);
    dab(-1.5, -76, 3, 76, shade);
    shape(c, shade, 'M0 -100L-9 -70L-4 -72L-15 -48L-8 -51L-20 -27L-12 -30L-24 -9L0 -16L21 -10L12 -31L18 -27L7 -52L14 -50L4 -73L9 -69Z');
    c.restore();
  }
  for (let i = 0; i < 44; i++) {
    const x = rnd() * 140;
    pine(500 - x, 295 + x * .12, 22 + rnd() * 55, '#1c3e46');
    pine(x, 295 + x * .19, 24 + rnd() * 42, '#224247');
  }
  for (const [x, y, h] of [[14, 372, 290], [66, 373, 214], [110, 371, 95], [388, 393, 136], [438, 394, 240], [486, 369, 299]]) {
    pine(x, y, h, '#132739');
  }
  // A shower of gold leaves frames the dark bank, away from the water and the village.
  for (let i = 0; i < 210; i++) {
    const x = rnd() * 150, y = 315 + x * .31 + rnd() * 106;
    disc(c, i % 2 ? x : 500 - x, y, 1 + rnd() * 2.6, ['#ffc766', '#d87b3c', '#ac4145'][i % 3]);
  }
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
    // Centre-crop the square paintings in the wider loft and the two upright frames.
    const side = Math.max(w, h);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.translate((w - side) / 2, (h - side) / 2);
    c.scale(side / 500, side / 500);
    if (subject) subject(c);
    else valley(c, FRAMES[frame]);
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
    c.restore();
  };
}
