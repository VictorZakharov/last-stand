// A shared sheet of leaded lancets. The room determines its emblem. The two halves
// of the glass take their colour from the same daylight calculation as the rose.
import { CanvasTexture, floats, SRGBColorSpace, type Geometry } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';

const ink = '#272431', honey = '#ffcb59', pearl = '#fff1be';
const colours = [
  ['#285893', '#b4383a'], ['#247576', '#962d28'], ['#774581', '#30588c'],
  ['#9d3a3b', '#31536c'], ['#277979', '#2f548e'], ['#2b427a', '#b13e28'],
  ['#246e91', '#963454'], ['#a54223', '#317868'], ['#3b4186', '#36739e'],
];
let glass: CanvasTexture | undefined;

export function lancetMap(): CanvasTexture {
  if (glass) return glass;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1536;
  const ctx = canvas.getContext('2d')!, random = mulberry(1373);
  ctx.lineJoin = 'round';
  function panel(fill: string, path: string, weight = 4) {
    const outline = new Path2D(path);
    ctx.fillStyle = fill;
    ctx.fill(outline);
    ctx.strokeStyle = ink;
    ctx.lineWidth = weight;
    ctx.stroke(outline);
  }
  function disc(x: number, y: number, r: number, fill: string, weight = 3) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  const symbols = [
    // Hall tower, crossed blades, chamber moon, grain sheaf, scribe's nib,
    // the nine riders' horseshoe, council crown, solar harp and the star room's compass.
    'M-39 56 L-30 -19 L-43 -31 V-57 H-25 V-42 H-9 V-57 H9 V-42 H25 V-57 H43 V-31 L30 -19 L39 56 H12 V22 Q0 7 -12 22 V56Z',
    'M-50 43 L29 -50 L54 -62 L47 -36 L-41 55Z M41 55 L-47 -36 L-54 -62 L-29 -50 L50 43Z',
    'M40 -53 A62 62 0 1 0 48 46 Q-36 5 40 -53Z',
    'M-4 62 L-6 24 Q-41 22 -48 -13 L-9 4 Q-43 -17 -38 -45 L-8 -20 Q-17 -49 0 -68 Q17 -49 8 -20 L38 -45 Q43 -17 9 4 L48 -13 Q41 22 6 24 L4 62Z',
    'M-47 60 L-21 2 L-12 8 L-21 -16 Q8 -65 52 -67 L42 -21 L14 -7 L38 -9 Q21 21 -25 26Z',
    'M-39 55 Q-90 -60 0 -62 Q90 -60 39 55 L14 47 Q62 -39 0 -40 Q-62 -39 -14 47Z',
    'M-46 43 L-60 -38 L-25 -6 L0 -57 L25 -6 L60 -38 L46 43Z',
    'M-46 -58 Q-24 -74 -4 -52 Q18 -32 48 -52 L58 -34 L-18 62 L-44 60Z M-30 -42 L-27 40 L36 -31 Q8 -16 -12 -36 Q-22 -46 -30 -42Z',
    'M0 -76 L14 -23 L49 -48 L24 -14 L68 0 L24 14 L49 48 L14 23 L0 76 L-14 23 L-49 48 L-24 14 L-68 0 L-24 -14 L-49 -48 L-14 -23Z',
  ];
  for (const [index, [main, contrast]] of colours.entries()) {
    ctx.save();
    ctx.translate(index % 3 * 256 + 128, Math.floor(index / 3) * 512 + 274);
    ctx.beginPath();
    ctx.rect(-128, -274, 256, 512);
    ctx.clip();
    ctx.fillStyle = main;
    ctx.fillRect(-128, -274, 256, 512);
    for (let j = -6; j <= 5; j++) for (let i = -1; i <= 1; i++) {
      const cx = i * 82 + (j % 2 ? 41 : 0);
      ctx.save();
      ctx.translate(cx, j * 47);
      panel(['#b8dbdf', '#d5ebef', '#a0c3da', '#ffffde'][Math.floor(random() * 4)], 'M0 -47 L41 0 L0 47 L-41 0Z', 3);
      disc(0, 0, 6, honey, 2);
      ctx.restore();
    }
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      panel(main, 'M92 241 V-185 H130 V241Z');
      for (let y = -148; y < 241; y += 48) {
        ctx.save();
        ctx.translate(109, y);
        panel(contrast, 'M0 -21 L15 0 L0 21 L-15 0Z', 3);
        disc(0, 0, 5, pearl, 2);
        ctx.restore();
      }
      ctx.restore();
    }
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate(i * TAU / 8);
      disc(0, 84, 27, i % 2 ? main : contrast);
      disc(0, 91, 10, honey);
      ctx.restore();
    }
    disc(0, 0, 88, honey);
    disc(0, 0, 79, main);
    panel(index % 2 ? pearl : honey, symbols[index]);
    if (index === 8) disc(0, 0, 13, contrast);
    // (the crown's stones; the harp's strings)
    if (index === 6) for (const x of [-30, 0, 30]) disc(x, 26, 7, contrast, 2);
    if (index === 7) for (const [x, top, foot] of [[-19, -42, 32], [-7, -34, 18], [5, -25, 4], [17, -22, -9]]) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, foot);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (index === 5) for (const side of [-1, 1]) {
      for (const [x, y] of [[24, -45], [40, -21], [41, 6], [33, 32]]) disc(side * x, y, 4, ink, 1);
    }
    // Thin variations in each sheet from the blowpipe, and blisters caught in the glass.
    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = i % 3 ? '#fffce33d' : '#20143129';
      ctx.fillRect(random() * 256 - 128, random() * 512 - 274, 0.7 + random() * 2, 1 + 9 * random());
    }
    ctx.restore();
  }
  glass = new CanvasTexture(canvas);
  glass.colorSpace = SRGBColorSpace;
  return glass;
}

/** A light's shape glazed with its room's emblem by the `wall` it's in, or with the emblem of a number (`symbols`). */
export function glaze(shape: Geometry, wall: string | number, x: number, half: number, high: number, upper: boolean): Geometry {
  const north = wall === 'keep north', south = wall === 'keep south';
  const westWing = north ? x < 0 : south ? x > 0 : wall === 'keep west';
  const northWing = north || (!south && (westWing ? x > 0 : x < 0));
  const hall = (north || south) && Math.abs(x) < 6;
  const cell = typeof wall === 'number' ? wall : hall ? 0 : (upper ? 5 : 1) + (westWing ? 0 : 1) + (northWing ? 0 : 2);
  const positions = shape.attributes.position, uv = new Float32Array(positions.count * 2);
  for (let i = 0; i < positions.count; i++) {
    const u = 0.5 + 0.484 * positions.getX(i) / half;
    const v = 0.01 + 0.98 * positions.getY(i) / (high + half);
    uv[i * 2] = (cell % 3 + u) / 3;
    uv[i * 2 + 1] = (2 - Math.floor(cell / 3) + v) / 3;
  }
  shape.setAttribute('uv', floats(uv, 2));
  return shape;
}
