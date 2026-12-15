// Pigment, woven patterns and prints used on the joiner's models. All runs use the same seed.
import { LitMaterial } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';

type Print = 'brocade' | 'map' | 'clock' | 'compass' | 'landscape' | 'plaid' | 'porcelain';
type Pen = CanvasRenderingContext2D;
const tau = 2 * Math.PI;

function star(c: Pen, x: number, y: number, radius: number, n: number) {
  c.save();
  c.translate(x, y);
  for (let i = 0; i < n; i++) {
    const r = i % 2 ? radius * .63 : radius;
    for (const s of [1, -1]) {
      c.fillStyle = s === 1 ? '#ffdd87' : '#ad6d3a';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -r);
      c.lineTo(s * radius * .11, -radius * .22);
      c.fill();
    }
    c.rotate(tau / n);
  }
  c.restore();
}

function dial(c: Pen, clock: boolean) {
  c.translate(256, 256);
  c.fillStyle = clock ? '#e3c696' : '#193540';
  c.fillRect(-256, -256, 512, 512);
  for (const r of [72, 77, 144, 149, 212, 217, 243, 251]) {
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.lineWidth = r === 217 ? 6 : 2;
    c.strokeStyle = clock ? '#623814' : '#dbad61';
    c.stroke();
  }
  c.fillStyle = clock ? '#30170b' : '#ffe1a1';
  const count = clock ? 12 : 8;
  const marks = clock ? 'XII I II III IV V VI VII VIII IX X XI'.split(' ') : ['N', '', 'E', '', 'S', '', 'W', ''];
  c.textAlign = 'center';
  c.font = 'bold 40px Georgia';
  for (let i = 0; i < count * 5; i++) {
    c.fillRect(-2, -239, 4, i % 5 ? 10 : 20);
    if (!(i % 5)) c.fillText(marks[i / 5], 0, -167);
    c.rotate(tau / (count * 5));
  }
  star(c, 0, 0, clock ? 124 : 163, 16);
}

function coast(c: Pen) {
  c.fillStyle = '#19576a';
  c.fillRect(0, 0, 512, 512);
  for (const [x, y, w, h] of [[90, 145, 62, 83], [158, 307, 33, 89], [246, 215, 41, 68], [341, 134, 110, 61],
  [399, 346, 48, 37], [478, 190, 24, 31], [290, 363, 9, 21], [65, 396, 24, 36]]) {
    c.beginPath();
    for (let i = 0; i < 140; i++) {
      const a = tau * i / 140, r = .9 + .23 * Math.sin(a * 5 + x) + .14 * Math.cos(i * 1.3) + .07 * Math.sin(i * .57);
      c.lineTo(x + w * Math.cos(a) * r, y + h * Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = '#928454';
    c.fill();
    c.strokeStyle = '#ffe2a2';
    c.lineWidth = 2;
    c.stroke();
  }
  c.fillStyle = '#fce9b968';
  for (let i = 0; i <= 512; i += 32) {
    c.fillRect(i, 0, 1, 512);
    c.fillRect(0, i, 512, 1);
  }
  star(c, 320, 280, 38, 8);
}

function marsh(c: Pen) {
  const sky = c.createLinearGradient(0, 0, 0, 512);
  for (const [i, col] of ['#19394b', '#598b87', '#f8d58b', '#608587', '#0e3337'].entries()) sky.addColorStop(i / 4, col);
  c.fillStyle = sky;
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = '#ffdb90';
  c.beginPath();
  c.arc(335, 160, 49, 0, tau);
  c.fill();
  for (let j = 0; j < 4; j++) {
    c.fillStyle = ['#61817c', '#4c736d', '#335655', '#1c4546'][j];
    for (let x = 0; x < 512; x++) {
      const y = 224 + j * 28 + 35 * Math.sin(x * .018 + j) + 6 * Math.sin(.09 * x) + 3 * Math.sin(x * .31);
      c.fillRect(x, y, 1, 336 - y);
    }
  }
  for (let i = 0; i < 100; i++) {
    const x = i * 97 % 512, y = 338 + i * 29 % 156;
    c.fillStyle = '#eece8666';
    c.fillRect(x, y, 8 + i % 18, 1.4);
    if (Math.abs(x - 255) < 167 && i % 3) continue;
    c.strokeStyle = '#163638';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, 512);
    c.quadraticCurveTo(x - 11, y + 35, x + 1, y - 12);
    c.stroke();
    c.fillStyle = '#efbd75';
    c.fillRect(x, y - 20, 3, 16);
  }
  for (const [x, y, k] of [[120, 130, .65], [218, 95, .4], [322, 211, .76], [427, 134, .48]]) {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.fillStyle = '#fff4d6';
    c.fill(new Path2D('M-58 10 Q-7 -5 0 -4 Q-10 -19 -49 -40 Q-19 -40 10 -12 Q23 -36 53 -32 L18 -5 Q40 -1 55 -13 L67 -12 L54 -8 Q20 10 0 2Z'));
    c.restore();
  }
}

function cloth(c: Pen, kind: Print) {
  const china = kind === 'porcelain';
  c.fillStyle = china ? '#fff0d6' : kind === 'plaid' ? '#215451' : '#741433';
  c.fillRect(0, 0, 512, 512);
  for (let pass = 0; pass < 2; pass++) {
    if (kind === 'plaid') {
      for (let i = 0; i < 512; i += 64) {
        c.fillStyle = '#0716339a';
        c.fillRect(i + 12, 0, 26, 512);
        c.fillStyle = '#bb473680';
        c.fillRect(i + 44, 0, 12, 512);
        c.fillStyle = '#ffe2a2ae';
        c.fillRect(i + 24, 0, 2, 512);
        c.fillRect(i + 4, 0, 1, 512);
      }
    } else {
      c.fillStyle = china ? '#22487c' : '#f8cd76';
      for (const w of [6, 15, 20, 52, 57]) c.fillRect(w, 0, w === 15 ? 5 : 2, 512);
      for (let y = 0; y < 512; y += 32) star(c, 37, y + 16, 13, 8);
      c.fillStyle = china ? '#467199' : '#b6684c';
      for (let x = 98; !pass && x < 460; x += 80) for (let y = 0; y <= 512; y += 64) {
        c.save();
        c.translate(x, y + (x % 160 === 98 ? 32 : 0));
        for (let i = 0; i < 4; i++) {
          c.fill(new Path2D('M0 0 Q-14 -14 0 -27 Q14 -14 0 0'));
          c.rotate(tau / 4);
        }
        star(c, 0, 0, 14, 8);
        c.restore();
      }
    }
    c.translate(512, 0);
    c.rotate(kind === 'plaid' ? tau / 4 : 0);
    if (kind !== 'plaid') c.scale(-1, 1);
  }
}

export function textile(kind: Print | 'velvet' | 'hide' | 'silver') {
  const canvas = canvasOf(512), c = ctx2d(canvas);
  if (kind === 'map') coast(c);
  else if (kind === 'clock' || kind === 'compass') dial(c, kind === 'clock');
  else if (kind === 'landscape') marsh(c);
  else if (kind === 'silver') {
    const sheen = c.createLinearGradient(0, 0, 512, 390);
    for (const [i, col] of ['#546178', '#cfdeea', '#f9feff', '#9ab5c1', '#71808c', '#cedfe4'].entries()) sheen.addColorStop(i / 5, col);
    c.fillStyle = sheen;
    c.fillRect(0, 0, 512, 512);
  } else if (kind === 'velvet' || kind === 'hide') {
    c.fillStyle = '#fefbf9';
    c.fillRect(0, 0, 512, 512);
  } else cloth(c, kind);
  const image = c.getImageData(0, 0, 512, 512);
  let seed = 173;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    const x = (i >> 2) % 512, y = i >> 11;
    const depth = kind === 'hide' ? 46 : kind === 'velvet' ? 31 : 14;
    const grain = (seed >>> 24) * depth / 255 + ((x + y * 2) % 4 === 0 ? depth * .36 : 0);
    for (let j = i; j < i + 3; j++) image.data[j] -= grain;
  }
  c.putImageData(image, 0, 0);
  return textureFromCanvas(canvas, true);
}

export function artwork(kind: Print): LitMaterial {
  return new LitMaterial({ map: textile(kind), roughness: kind === 'porcelain' ? .34 : .81 });
}
