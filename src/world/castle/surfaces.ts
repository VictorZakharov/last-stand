// The same seeded recipes for an offscreen worker canvas or the page's fallback.
import { damask, textileGrain } from '../../furniture/world/joinery/joineryMotifs';
import { mulberry, TAU } from '../../util';
import { lancets } from './lancets';
import { ROSE_PX, roseGlass } from './roseGlass';

export type Surface = 'bay' | 'burnish' | 'cabbage' | 'chart' | 'chestnut' | 'firebrick' | 'gravel' | 'grey' | 'lancets' | 'oak' | 'pass' | 'pool' | 'rose' | 'rug' | 'sand' | 'straw' | 'valley' | 'velvet' | 'weave' | 'wine';

/** The ward's surfaces, including the chart and carpet made together at the castellan's table. */
export const WARD_PAINT: readonly Surface[] = [
  'oak', 'sand', 'gravel', 'straw', 'firebrick', 'pool', 'bay', 'chestnut', 'grey', 'weave', 'burnish',
  'chart', 'rug', 'cabbage', 'valley', 'wine', 'lancets', 'velvet', 'rose',
];

export function surfaceSize(kind: Surface): [number, number] {
  if (kind === 'lancets') return [768, 1536];
  if (kind === 'rose') return [ROSE_PX, ROSE_PX];
  const small = kind === 'weave' || kind === 'firebrick' || kind === 'pool' || kind === 'burnish';
  const size = kind === 'cabbage' ? 128 : small ? 256 : 512;
  return [size, size];
}

export function surfacePixels(kind: Surface, ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): ImageData {
  if (kind === 'lancets') return lancets(ctx);
  if (kind === 'rose') return roseGlass(ctx);
  if (kind === 'velvet') {
    damask(ctx, true);
    const image = ctx.getImageData(0, 0, 512, 512);
    textileGrain(image, 31);
    return image;
  }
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
    // Medullary rays catch the light in little bands between the growth rings.
    for (let i = 0; i < 960; i++) {
      const x = random() * 512, y = random() * 512;
      const long = 1 + random() ** 3 * 15;
      for (const u of [x, x - 512]) fill(i % 3 ? '#ffefc83c' : '#66371630', u, y, long, 0.45 + random());
    }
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
    fill(kind === 'grey' ? '#d1cecd' : kind === 'bay' ? '#e1d8d0' : '#ecd6bd', 0, 0, 512, 512);
    for (let k = 0; k < 126; k++) {
      const a = 512 * random(), b = 512 * random(), size = 6 + random() ** 1.6 * (kind === 'grey' ? 34 : 15);
      for (const x of [a, a < 256 ? a + 512 : a - 512]) for (const y of [b, b < 256 ? b + 512 : b - 512]) {
        const daub = ctx.createRadialGradient(x, y, 1, x, y, size);
        daub.addColorStop(0, kind === 'grey' ? '#fffcef9a' : '#fffbde52');
        daub.addColorStop(0.68, kind === 'grey' ? '#655f691e' : '#59291014');
        daub.addColorStop(1, '#7a777000');
        ctx.fillStyle = daub;
        ctx.fillRect(x - size, y - size, 2 * size, 2 * size);
      }
    }
    // Keep each hair continuous where the coat tiles. Follow the local nap
    // with a separate highlight colour for each coat.
    const glint = kind === 'grey' ? '#fffefe73' : kind === 'bay' ? '#fff1d563' : '#ffddb776';
    for (const tint of ['#fffbe951', '#4b352736', glint]) {
      ctx.strokeStyle = tint;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let k = 0; k < 10300; k++) {
        const x = random() * 512, y = random() * 512;
        const a = 0.24 + 0.37 * Math.sin(TAU * x / 256) + 0.31 * Math.cos(TAU * y / 512) + random() * 0.22;
        const len = 2 + 5 * random();
        const dx = len * Math.cos(a), dy = len * Math.sin(a);
        const ox = x + dx > 512 ? -512 : 0;
        const oy = y + dy > 512 ? -512 : y + dy < 0 ? 512 : 0;
        for (let k = 0; k < 4; k++) {
          if (((k & 1) && !ox) || ((k & 2) && !oy)) continue;
          const u = x + ((k & 1) ? ox : 0), v = y + ((k & 2) ? oy : 0);
          ctx.moveTo(u, v);
          ctx.lineTo(u + dx, v + dy);
        }
      }
      ctx.stroke();
    }
  } else if (kind === 'gravel') {
    // Fine stone rolled into the earth: every pebble its own colour, a shade under it and the light on its shoulder.
    fill('#b9a582', 0, 0, 512, 512);
    const stones = ['#d9ccb0', '#c4b08c', '#b39d7a', '#a5a093', '#cfc6b4', '#93806a', '#b98f6c', '#e4dac4'];
    const pebble = (x: number, y: number, r: number, slim: number, turn: number, colour: string) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * slim, turn, 0, TAU);
      ctx.fill();
    };
    for (let k = 0; k < 7200; k++) {
      const [a, b, r] = [random() * 512, random() * 512, 1.3 + random() ** 3 * 5.2];
      const [slim, turn, colour] = [0.6 + random() * 0.35, random() * TAU, stones[Math.floor(random() * stones.length)]];
      for (const x of a < 9 ? [a, a + 512] : a > 503 ? [a, a - 512] : [a]) for (const y of b < 9 ? [b, b + 512] : b > 503 ? [b, b - 512] : [b]) {
        pebble(x + r * 0.28, y + r * 0.38, r * 1.12, slim, turn, 'rgba(74, 58, 38, 0.55)');
        pebble(x, y, r, slim, turn, colour);
        pebble(x - r * 0.25, y - r * 0.3, r * 0.45, slim, turn, 'rgba(255, 250, 235, 0.35)');
      }
    }
  } else if (kind === 'sand') {
    // Sand raked this morning and fought over since: its rake's lines in broken sweeps, a boot's print here and there.
    fill('#c9b489', 0, 0, 512, 512);
    for (let k = 0; k < 15000; k++) fill(['rgba(255, 244, 214, 0.35)', 'rgba(96, 74, 44, 0.24)', 'rgba(150, 122, 82, 0.3)'][k % 3], random() * 512,
      random() * 512, 1.2, 1.2);
    ctx.lineCap = 'round';
    for (let k = 0; k < 11; k++) {
      const [x, y, turn, r, arc] = [random() * 512, random() * 512, random() * TAU, 120 + random() * 160, 0.35 + random() * 0.5];
      for (let tooth = 0; tooth < 8; tooth++) for (const [off, colour] of [[0, 'rgba(88, 66, 38, 0.32)'], [2.2, 'rgba(255, 243, 212, 0.34)']] as const) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = 2;
        for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
          ctx.beginPath();
          ctx.arc(x + dx, y + dy, r + tooth * 7.5 + off, turn + random() * 0.05, turn + arc - random() * 0.08);
          ctx.stroke();
        }
      }
    }
    for (let k = 0; k < 17; k++) {
      ctx.save();
      ctx.translate(40 + random() * 432, 40 + random() * 432);
      ctx.rotate(random() * TAU);
      for (const [grow, colour] of [[1.22, 'rgba(255, 242, 208, 0.4)'], [1, 'rgba(92, 69, 40, 0.42)']] as const) {
        ctx.fillStyle = colour;
        for (const [y, w, h] of [[-9, 6.6, 12], [13, 5.4, 6.6]]) {
          ctx.beginPath();
          ctx.ellipse(0, y, w * grow, h * grow, 0, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  } else if (kind === 'pool') {
    // Still water looked down into: the sky lying across it in soft drifts, a few wrinkles where the air touches it. (Rings
    // going out from a drip read as a target, and a rim painted round it as a plate in the trough.)
    fill('#24393d', 0, 0, 256, 256);
    for (let k = 0; k < 13; k++) {
      const [x, y, r] = [(k * 97) % 256, (k * 149) % 256, 46 + random() * 44];
      const drift = ctx.createRadialGradient(x, y, 0, x, y, r);
      drift.addColorStop(0, k % 3 ? 'rgba(94, 128, 140, 0.26)' : 'rgba(124, 152, 160, 0.22)');
      drift.addColorStop(1, 'rgba(112, 146, 158, 0)');
      ctx.fillStyle = drift;
      ctx.fillRect(0, 0, 256, 256);
    }
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 26; k++) {
      const [x, y, long] = [random() * 216, 10 + random() * 236, 14 + random() * 40];
      ctx.strokeStyle = k % 3 ? 'rgba(18, 38, 44, 0.2)' : 'rgba(170, 194, 202, 0.12)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + long * 0.3, y - 3, x + long * 0.7, y + 3, x + long, y - 1);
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
  } else if (kind === 'burnish') {
    // Directional polishing marks and isolated nicks on a field of planished metal.
    fill('#f3f2f0', 0, 0, 256, 256);
    for (let i = 0; i < 1580; i++) {
      const x = random() * 256, y = random() * 256;
      const span = 1 + 26 * random() ** 3, dy = (random() - 0.5) * span * 0.42;
      ctx.strokeStyle = i % 4 ? '#40332321' : '#83664658';
      ctx.lineWidth = 0.45 + random() * 0.48;
      ctx.beginPath();
      for (const a of [x, x - 256]) for (const b of [y, y + (y < 128 ? 256 : -256)]) {
        ctx.moveTo(a, b);
        ctx.lineTo(a + span, b + dy);
      }
      ctx.stroke();
      if (i % 8 === 0) {
        fill('#68472954', x, y, 1, 1.5);
        fill('#ffffffb8', x, y + 1.5, 1, 1);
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
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        for (let i = 4; i <= 12; i += 4) {
          fill('#69503b48', x + i * s - 1, y + (16 - i) * t, 2.5, 1.5);
          fill('#fff8dc99', x + i * s, y + (16 - i) * t + 1.5, 2.5, 1);
        }
      }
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
  const size = ctx.canvas.width;
  const image = ctx.getImageData(0, 0, size, size);
  for (let offset = 0; offset < image.data.length; offset += 4) {
    const grain = (random() - 0.5) * 19;
    for (let c = 0; c < 3; c++) image.data[offset + c] += grain;
  }
  return image;
}
