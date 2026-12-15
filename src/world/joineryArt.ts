// Pigment, woven patterns and prints used on the joiner's models. All runs use the same seed.
import { LitMaterial, RepeatWrapping } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { damask, folio, medallion, spray, veins } from './joineryMotifs';
import { copperwork, sailcloth, seaChart, tapestry } from './joineryPrints';

type Print = 'woven' | 'chart' | 'sail' | 'enamel' | 'brocade' | 'map' | 'clock' | 'compass' | 'landscape' | 'plaid' | 'porcelain' | 'plate' | 'silk' | 'inlay' | 'score' | 'letter' | 'leaf';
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
  c.save();
  for (let i = 0; i < 32; i++) {
    c.rotate(tau / 32);
    c.fillStyle = i % 2 ? '#b97b41' : clock ? '#123b44' : '#287076';
    c.fill(new Path2D('M0 -83 L13 -136 L0 -143 L-13 -136 Z'));
    if (!clock) {
      c.fillStyle = i % 2 ? '#674032' : '#82afa0';
      c.fill(new Path2D('M-18 -204 L0 -158 L18 -204 Z'));
    }
  }
  c.restore();
  star(c, 0, 0, clock ? 98 : 159, 16);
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
    c.save();
    c.clip();
    for (let k = 0; k < 45; k++) {
      const a = x + .67 * w * Math.cos(k * 7), b = y + .72 * h * Math.sin(k * .32);
      c.fillStyle = k % 3 ? '#576544' : '#775a39';
      c.fill(new Path2D(`M${a} ${b} l5 -8 l5 8Z`));
      c.fillStyle = '#dfc393';
      c.fillRect(a + 5, b - 5, 2, 3);
    }
    c.restore();
    c.strokeStyle = '#ffe2a2';
    c.lineWidth = 2;
    c.stroke();
  }
  c.fillStyle = '#fce9b968';
  for (let i = 0; i <= 512; i += 32) {
    c.fillRect(i, 0, 1, 512);
    c.fillRect(0, i, 512, 1);
  }
  c.strokeStyle = '#ffdda685';
  c.lineWidth = 1;
  for (let j = 0; j < 12; j++) {
    c.beginPath();
    c.moveTo(320, 280);
    c.lineTo(320 + 166 * Math.sin(j * tau / 12), 280 + 166 * Math.cos(j * tau / 12));
    c.stroke();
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
  // Far pines break up the shoreline. Leave an open channel for the sun's reflection.
  for (let i = 0; i < 128; i++) {
    const x = i * 4, y = 301 - 26 * Math.sin(.012 * x) - 5 * Math.sin(x * .123);
    const h = 12 + 34 * Math.pow(Math.cos(i * 7.67), 4);
    c.fillStyle = i % 3 ? '#153f3d' : '#2d5041';
    c.fillRect(x, y - h, 1.6, 335 - y + h);
    for (let t = 0; t < 4; t++) {
      const r = 2 + t * 1.8;
      c.fill(new Path2D(`M${x} ${y - h + t * h / 5} l${r} ${h * .36} h${-2 * r} Z`));
    }
  }
  for (let j = 0; j < 45; j++) {
    c.fillStyle = '#ffc67d9a';
    c.fillRect(335 + Math.sin(j * 7) * j - 17, 339 + j * 3, 27 + 12 * Math.sin(j), 1);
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
    c.fillStyle = '#315441';
    for (const s of [-1, 1]) {
      c.fill(new Path2D(`M${x} 512 q${s * 2} -67 ${s * 26} ${y - 502} Q${x + s * 9} ${y + 46} ${x + 4} 512`));
    }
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

function tartan(c: Pen) {
  c.fillStyle = '#215451';
  c.fillRect(0, 0, 512, 512);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 512; i += 64) {
      c.fillStyle = '#0716339a';
      c.fillRect(i + 12, 0, 26, 512);
      c.fillStyle = '#bb473680';
      c.fillRect(i + 44, 0, 12, 512);
      c.fillStyle = '#ffe2a2ae';
      c.fillRect(i + 24, 0, 2, 512);
      c.fillRect(i + 4, 0, 1, 512);
    }
    c.translate(512, 0);
    c.rotate(tau / 4);
  }
}

export function textile(kind: Print | 'velvet' | 'feather' | 'hide' | 'silver') {
  const side = kind === 'chart' ? 1024 : 512;
  const canvas = canvasOf(side), c = ctx2d(canvas);
  if (kind === 'woven') tapestry(c);
  else if (kind === 'chart') seaChart(c);
  else if (kind === 'sail') sailcloth(c);
  else if (kind === 'enamel') copperwork(c);
  else if (kind === 'map') coast(c);
  else if (kind === 'clock' || kind === 'compass') dial(c, kind === 'clock');
  else if (kind === 'landscape') marsh(c);
  else if (kind === 'silver') {
    const sheen = c.createLinearGradient(0, 0, 512, 390);
    for (const [i, col] of ['#546178', '#cfdeea', '#f9feff', '#9ab5c1', '#71808c', '#cedfe4'].entries()) sheen.addColorStop(i / 5, col);
    c.fillStyle = sheen;
    c.fillRect(0, 0, 512, 512);
    c.translate(256, 256);
    c.strokeStyle = '#fff4d6a6';
    c.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      c.rotate(tau / 24);
      c.stroke(new Path2D('M-32 -238 Q0 -181 32 -238 M-32 -239 Q0 -197 32 -239 M0 -239 Q-12 -224 0 -215 Q12 -224 0 -239'));
    }
  } else if (kind === 'velvet' || kind === 'brocade') damask(c, kind === 'velvet');
  else if (kind === 'silk' || kind === 'plate') medallion(c, kind === 'plate');
  else if (kind === 'porcelain' || kind === 'inlay') spray(c, kind === 'porcelain');
  else if (kind === 'score') {
    c.fillStyle = '#ddc08d';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#412317';
    for (let row = 0; row < 5; row++) {
      const y = 63 + row * 91;
      for (let j = 0; j < 5; j++) c.fillRect(32, y + 9 * j, 448, 2);
      for (let i = 0; i < 19; i++) {
        const x = 44 + 23 * i, h = y + 22 + Math.round(Math.sin(i * 1.2 + row) * 4) * 4.5;
        c.beginPath();
        c.ellipse(x, h, 9, 6, -.5, 0, tau);
        c.fill();
        c.fillRect(x + 6, h - 31, 3, 31);
      }
    }
  } else if (kind === 'letter') folio(c);
  else if (kind === 'leaf') veins(c);
  else if (kind === 'feather') {
    const shade = c.createLinearGradient(0, 0, 0, 512);
    for (const [i, col] of ['#a9a6ad', '#d6d5da', '#fffef5', '#c8c5c7', '#969699'].entries()) shade.addColorStop(.25 * i, col);
    c.fillStyle = shade;
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#ffffeb9c';
    c.lineWidth = 3;
    for (let j = -18; j < 60; j++) for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(j * 10, 256);
      c.quadraticCurveTo(j * 10 + 72, 256 + 92 * s, j * 10 + 156, 256 + 256 * s);
      c.stroke();
    }
    c.fillStyle = '#fffbed';
    c.fillRect(0, 252, 480, 8);
    const edge = c.createLinearGradient(0, 0, 512, 0);
    edge.addColorStop(0, '#34445748');
    edge.addColorStop(.64, '#f5edcb08');
    edge.addColorStop(.87, '#5468864c');
    edge.addColorStop(.94, '#45597d68');
    edge.addColorStop(1, '#fffff4d9');
    c.fillStyle = edge;
    c.fillRect(0, 0, 512, 512);
  } else if (kind === 'hide') {
    c.fillStyle = '#fefbf9';
    c.fillRect(0, 0, 512, 512);
  } else tartan(c);
  const image = c.getImageData(0, 0, side, side);
  let seed = 173;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    const x = (i >> 2) % side, y = Math.floor(i / (side * 4));
    const depth = kind === 'hide' ? 46 : kind === 'velvet' ? 31 : 14;
    const grain = (seed >>> 24) * depth / 255 + ((x + y * 2) % 4 === 0 ? depth * .36 : 0);
    for (let j = i; j < i + 3; j++) image.data[j] -= grain;
  }
  c.putImageData(image, 0, 0);
  const map = textureFromCanvas(canvas, true);
  if (kind === 'velvet') map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

export function artwork(kind: Print): LitMaterial {
  return new LitMaterial({ map: textile(kind), roughness: kind === 'porcelain' ? .34 : .81 });
}
