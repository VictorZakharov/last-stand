// Painted surfaces shared by both rooms. Keep one copy per design, independent of the number of props.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';

type Surface = 'oak' | 'rug' | 'wine' | 'page' | 'chart' | 'stars' | 'weave';
const painted = new Map<Surface, CanvasTexture>();

export function surface(kind: Surface): CanvasTexture {
  const kept = painted.get(kind);
  if (kept) return kept;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = kind === 'weave' ? 128 : 512;
  const ctx = canvas.getContext('2d')!;
  const random = mulberry(385);
  const fill = (colour: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
  };
  const ring = (x: number, y: number, r: number, colour: string, weight: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = colour;
    ctx.lineWidth = weight;
    ctx.stroke();
  };
  const star = (x: number, y: number, r: number, colour: string, points = 8) => {
    ctx.beginPath();
    for (let k = 0; k < points * 2; k++) {
      const angle = TAU * k / (points * 2), radius = k % 2 ? r * 0.48 : r;
      ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  };
  if (kind === 'oak') {
    // Long fibres deflected around three knots. The grain wraps around the ends of a board.
    fill('#d5be9b', 0, 0, 512, 512);
    const knots = [[112, 88], [345, 202], [216, 405]];
    for (let i = 0; i < 690; i++) {
      const y = 512 * random();
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 4) {
        let v = y + 2 * Math.sin(TAU * x / 256 + y * 0.049) + Math.sin(TAU * x / 64 + y * 0.21);
        for (const [cx, cy] of knots) {
          const dy = y - cy;
          v += Math.sign(dy) * 12 * Math.exp(-(((x - cx) / 48) ** 2 + (dy / 20) ** 2));
        }
        ctx.lineTo(x, v);
      }
      ctx.strokeStyle = random() > 0.5 ? '#fff4d542' : '#5a2e133f';
      ctx.lineWidth = 0.4 + random() ** 4 * 3;
      ctx.stroke();
    }
    for (const [x, y] of knots) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(2.4, 1);
      for (let r = 1; r < 12; r += 2) ring(0, 0, r, '#723c2096', 1.6);
      ctx.restore();
    }
  } else if (kind === 'weave') {
    fill('#f5efe6', 0, 0, 128, 128);
    for (let i = 0; i < 128; i += 4) {
      fill('#c8b89f', i, 0, 1, 128);
      fill('#dacdbb', 0, i, 128, 1);
      for (let j = 0; j < 128; j += 8) fill('#fffdf7', j + (i % 8), i, 3, 2);
    }
  } else if (kind === 'rug' || kind === 'wine') {
    const ground = kind === 'rug' ? '#243b57' : '#772f2b';
    const accent = kind === 'rug' ? '#993f2d' : '#283e54';
    fill(ground, 0, 0, 512, 512);
    for (let x = 0; x <= 512; x += 128) {
      for (let y = 0; y <= 512; y += 128) {
        const large = (x + y) % 256 === 0;
        star(x, y, large ? 105 : 45, '#bf9253', 4);
        star(x, y, large ? 97 : 38, large ? accent : ground, 4);
        star(x, y, large ? 61 : 20, '#d6b276');
        star(x, y, large ? 44 : 12, ground);
        if (large) star(x, y, 26, '#c17747');
      }
    }
    for (let x = 0; x < 512; x += 4) {
      fill('#ffdba917', x, 0, 1, 512);
      fill('#09070b27', 0, x, 512, 1);
    }
  } else {
    fill('#dfc995', 0, 0, 512, 512);
    for (const edge of [22, 28]) {
      ctx.strokeStyle = '#915432';
      ctx.lineWidth = 2;
      ctx.strokeRect(edge, edge, 512 - 2 * edge, 512 - 2 * edge);
    }
    if (kind === 'page') {
      fill('#932e21', 52, 53, 64, 73);
      star(84, 89, 28, '#e5b95d');
      for (let y = 56; y < 465; y += 17) {
        for (let x = y < 133 ? 134 : 53; x < 439;) {
          const width = 12 + random() * 48;
          fill(y % 102 === 56 ? '#8e3b24' : '#534433', x, y, width, 3.8);
          for (let n = 1; n < width; n += 5) fill('#604730', x + n, y - random() * 6, 2, 7);
          x += width + 9 + random() * 5;
        }
      }
    } else if (kind === 'stars') {
      fill('#203451', 33, 33, 446, 446);
      for (const r of [48, 85, 135, 188, 199, 206]) ring(256, 256, r, '#ae9159', 2);
      for (let i = 0; i < 200; i++) star(47 + random() * 418, 47 + random() * 418, 2 + random() ** 5 * 8, '#edcf8b', 4);
      star(256, 256, 40, '#d89c42', 12);
    } else {
      for (let i = 0; i < 75; i++) {
        const x = 48 + random() * 405, y = 68 + random() * 375;
        ctx.beginPath();
        ctx.moveTo(x - 11, y);
        ctx.lineTo(x, y - 19);
        ctx.lineTo(x + 11, y);
        ctx.strokeStyle = '#796a49';
        ctx.stroke();
      }
      ctx.strokeStyle = '#506d71';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(40, 326);
      ctx.bezierCurveTo(241, 428, 137, 88, 470, 131);
      ctx.stroke();
      for (let i = 0; i < 46; i++) fill('#922e1c', 100 + i * 7, 67 + 8 * i + 30 * Math.sin(i * 0.25), 5, 5);
      star(413, 402, 54, '#643f29');
      star(413, 402, 38, '#e4ba68', 4);
      ring(413, 402, 35, '#714633', 2);
    }
  }
  const size = canvas.width;
  const image = ctx.getImageData(0, 0, size, size);
  for (let offset = 0; offset < image.data.length; offset += 4) {
    const grain = (random() - 0.5) * 19;
    for (let c = 0; c < 3; c++) image.data[offset + c] += grain;
  }
  ctx.putImageData(image, 0, 0);
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  painted.set(kind, map);
  return map;
}
