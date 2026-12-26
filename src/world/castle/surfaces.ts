// Painted surfaces shared by both rooms. Keep one copy per design, independent of the number of props.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';

export type Surface = 'bay' | 'cabbage' | 'chart' | 'chestnut' | 'firebrick' | 'grey' | 'oak' | 'page' | 'pass' | 'rug' | 'stars' | 'straw' | 'valley' | 'weave' | 'wine';
const painted = new Map<Surface, CanvasTexture>();

export function surface(kind: Surface): CanvasTexture {
  const kept = painted.get(kind);
  if (kept) return kept;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = kind === 'cabbage' ? 128 : kind === 'weave' || kind === 'firebrick' ? 256 : 512;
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
  if (kind === 'firebrick') {
    // The inside of the bakehouse oven, lit from the sill. Mortar darkens towards the flue.
    fill('#180e0b', 0, 0, 256, 256);
    for (let row = 0; row < 9; row++) {
      for (let x = row % 2 ? -24 : 0; x < 256; x += 48) {
        const brick = ctx.createLinearGradient(0, row * 29, 0, row * 29 + 28);
        brick.addColorStop(0, random() < 0.5 ? '#351711' : '#241210');
        brick.addColorStop(1, '#813625');
        ctx.fillStyle = brick;
        ctx.fillRect(x, row * 29, 46, 27);
      }
    }
    const glow = ctx.createRadialGradient(128, 207, 9, 128, 207, 197);
    glow.addColorStop(0, '#ffa23a');
    glow.addColorStop(0.31, '#e94d10d9');
    glow.addColorStop(0.64, '#350e0177');
    glow.addColorStop(1, '#0d0807');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 256);
  } else if (kind === 'pass' || kind === 'valley') {
    // A pair of woven landscapes. Lay the mountains and pines in bands behind the watchtower.
    const moon = kind === 'pass';
    fill(moon ? '#293650' : '#9e4c35', 0, 0, 512, 512);
    const gold = '#e2bd76';
    const poly = (points: number[][], colour: string) => {
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fillStyle = colour;
      ctx.fill();
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(37, 37, 438, 438);
    ctx.clip();
    const sun = moon ? 155 : 362;
    for (let k = 0; k < 42; k++) star(random() * 512, random() * 180, 2 + random() * 4, gold, 4);
    star(sun, 139, 83, gold, 24);
    ring(sun, 139, 54, '#f7daa2', 26);
    if (moon) ring(sun + 16, 121, 31, '#293650', 37);
    for (let k = 0; k < 6; k++) {
      const x = k * 105 + 28, y = 126 + random() * 119;
      poly([[x - 150, 337], [x, y], [x + 146, 337]], k % 2 ? '#716477' : '#956c60');
      poly([[x, y], [x + 146, 337], [x + 3, 337]], '#51465a');
      poly([[x - 38, y + 55], [x, y], [x + 41, y + 56], [x, y + 33], [x - 14, y + 57], [x - 14, y + 39]], '#efdab2');
    }
    fill('#274d53', 0, 323, 512, 189);
    for (let i = 0; i < 5; i++) {
      const x = (moon ? 207 : 92) + i * 40, y = (i === 2 ? 179 : i % 2 ? 260 : 221);
      fill('#d3a063', x, y, 45, 362 - y);
      fill('#86543a', x + 32, y, 13, 362 - y);
      for (let h = y + 13; h < 330; h += 39) fill('#342734', x + 16, h, 6, 18);
      poly([[x - 6, y + 1], [x + 22, y - 66], [x + 51, y + 1]], '#482938');
      fill(gold, x + 21, y - 86, 2, 27);
      poly([[x + 22, y - 86], [x + 49, y - 80], [x + 22, y - 74]], gold);
    }
    for (let k = 0; k < 84; k++) {
      const x = random() * 512, y = 384 + random() * 154;
      const h = 43 + random() * (x < 94 || x > 419 ? 220 : 72);
      for (let j = 0; j < 3; j++) {
        const b = y - j * h * 0.23, w = (0.24 - 0.04 * j) * h;
        poly([[x - w, b], [x, b - h * 0.58], [x + w, b]], k % 2 ? '#1d3637' : '#416053');
      }
    }
    ctx.restore();
    for (const edge of [7, 31, 36]) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = gold;
      ctx.strokeRect(edge, edge, 512 - edge * 2, 512 - edge * 2);
    }
    for (let i = 19; i < 501; i += 24) for (const e of [19, 493]) {
      star(i, e, 9, gold, 4);
      star(e, i, 9, gold, 4);
    }
    for (let i = 0; i < 512; i += 3) {
      fill('#ffe0a829', 0, i, 512, 1);
      fill('#120a1627', i, 0, 1, 512);
    }
  } else if (kind === 'oak') {
    // Long fibres deflected around three knots. They run up the picture, as the relief's do (core/pbr.ts `wood`) and as a
    // board's v does: painted across it, every plank was woven like a basket.
    ctx.setTransform(0, 1, 1, 0, 0, 0);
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
  } else if (kind === 'grey' || kind === 'bay' || kind === 'chestnut') {
    // A seamless coat with soft dapples underneath short guard hairs. The nap
    // turns round the shoulder and the flecks are smaller on the two warm coats.
    fill(kind === 'grey' ? '#d1cecd' : '#e3dbd3', 0, 0, 512, 512);
    for (let k = 0; k < 126; k++) {
      const a = 512 * random(), b = 512 * random(), size = 5 + random() * (kind === 'grey' ? 27 : 13);
      for (const x of [a, a < 256 ? a + 512 : a - 512]) for (const y of [b, b < 256 ? b + 512 : b - 512]) {
        const daub = ctx.createRadialGradient(x, y, 1, x, y, size);
        daub.addColorStop(0, kind === 'grey' ? '#fffcefda' : '#fffbde52');
        daub.addColorStop(0.68, kind === 'grey' ? '#655f6938' : '#5929101a');
        daub.addColorStop(1, '#7a777000');
        ctx.fillStyle = daub;
        ctx.fillRect(x - size, y - size, 2 * size, 2 * size);
      }
    }
    for (const tint of ['#fffbe951', '#4b352736', '#fff7ec64']) {
      ctx.strokeStyle = tint;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let k = 0; k < 10300; k++) {
        const x = random() * 524 - 6, y = random() * 524 - 6;
        const a = 0.24 + 0.37 * Math.sin(TAU * x / 256) + 0.31 * Math.cos(TAU * y / 512) + random() * 0.22;
        const len = 2 + 5 * random();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len * Math.cos(a), y + len * Math.sin(a));
      }
      ctx.stroke();
    }
  } else if (kind === 'cabbage') {
    // A leaf from its white foot (at the picture's foot) to its green edge, ribbed up its middle and out to its sides.
    const down = ctx.createLinearGradient(0, 128, 0, 0);
    for (const [at, colour] of [[0, '#d7dfae'], [0.3, '#a3bd6d'], [0.7, '#68943f'], [1, '#4a7831']] as const) down.addColorStop(at, colour);
    ctx.fillStyle = down;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#d5e0a8b0';
    for (let k = -4; k <= 4; k++) {
      for (let n = 0; n < (k ? 5 : 1); n++) {
        ctx.lineWidth = k ? 1.1 : 4.5;
        ctx.beginPath();
        ctx.moveTo(51, 124 - n * 23);
        ctx.quadraticCurveTo(51 + k * 7, 108 - n * 23, 51 + k * 14, 78 - n * 23 - Math.abs(k) * 5);
        ctx.stroke();
      }
    }
  } else if (kind === 'straw') {
    // Stalks combed up the picture, some lying a little across the rest, dark where one looks down between them.
    fill('#9c7c43', 0, 0, 512, 512);
    const shades = ['#5d431fd0', '#c8a561', '#b08c4c', '#e2c581', '#8a6a36', '#d3b26c', '#f0d99a'];
    for (let i = 0; i < 2600; i++) {
      const [x, y, long] = [512 * random(), 512 * random(), 60 + 150 * random()];
      const lean = (random() - 0.5) * (random() > 0.86 ? 60 : 12);
      ctx.strokeStyle = shades[Math.floor(random() ** (1.6 - i / 2600) * shades.length)];
      ctx.lineWidth = 0.8 + random() * 2;
      for (const dx of [-512, 0, 512]) {
        for (const dy of [-512, 0]) {
          ctx.beginPath();
          ctx.moveTo(x + dx, y + dy);
          ctx.quadraticCurveTo(x + dx + lean * 0.3, y + dy + long / 2, x + dx + lean, y + dy + long);
          ctx.stroke();
        }
      }
    }
  } else if (kind === 'weave') {
    // Twill in alternating herringbone bands. Keep the highlights narrow at portrait distances.
    fill('#e5ddcf', 0, 0, 256, 256);
    for (let i = 0; i < 256; i += 2) {
      for (let j = 0; j < 256; j += 4) {
        const line = Math.floor(j / 16) % 2 ? 1 : -1;
        const y = (i + line * (j / 4) + 256) % 256;
        fill('#ae9e895f', j, y, 4, 1);
        fill('#fffdf4bf', j, y + 1, 2, 1);
      }
    }
    for (let x = 0; x <= 256; x += 32) for (let y = 0; y <= 256; y += 32) {
      if ((x + y) % 64) continue;
      star(x, y, 21, '#85705625', 4);
      star(x, y, 15, '#fffef97a', 4);
      ring(x, y, 5, '#78665038', 2);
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
