// Pigment, woven patterns and prints used on the joiner's models. All runs use the same seed.
import { LitMaterial, RepeatWrapping } from '../../../engine/api/index.ts';
import { canvasOf, readCtx2d, textureFromCanvas } from '../../../core/textures';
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
  c.save();
  // Equirectangular longitudes. Leave the seam in open water.
  c.scale(1.5, 1.5);
  const sea = c.createLinearGradient(0, 0, 0, 512);
  for (const [n, col] of ['#568e92', '#113c55', '#0f5762', '#12354e', '#548b8e'].entries()) sea.addColorStop(n / 4, col);
  c.fillStyle = sea;
  c.fillRect(0, 0, 1024, 512);
  c.lineJoin = c.lineCap = 'round';
  // Major capes and inlets stay legible at room scale. Subdivide the long
  // coast segments for the small coves visible in Odo's turntable.
  let seed = 337;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  function shore(x: number, y: number, u: number, v: number) {
    if (Math.hypot(u - x, v - y) < 3) return c.lineTo(u, v);
    const d = (rand() - .5) * .36;
    const a = (x + u) / 2 + (y - v) * d, b = (y + v) / 2 + (u - x) * d;
    shore(x, y, a, b);
    shore(a, b, u, v);
  }
  const lands = [
    [34,138,84,69,175,85,197,115,166,144,182,184,144,209,158,258,120,240,65,198,78,170],
    [139,285,184,262,247,311,212,342,199,390,164,437,170,381,133,339],
    [220,146,250,115,301,123,294,157,330,175,313,202,343,236,290,219,262,261,266,216,229,207],
    [322,86,384,63,426,82,456,68,541,94,555,129,615,145,577,188,534,181,517,224,491,232,481,197,450,188,433,214,407,188,388,229,367,204,381,167,346,153,359,127,401,144,388,112],
    [312,305,342,272,379,287,397,269,426,298,477,307,453,331,411,340,383,382,367,419,342,381,347,344],
    [481,268,526,251,562,279,601,259,674,292,647,336,596,347,568,392,530,394,548,346,526,303],
    [632,116,697,82,753,123,785,184,746,211,718,185,676,239,653,207,667,173,618,162],
    [703,322,770,285,815,328,778,373,721,409,686,392],
    [782,100,886,53,976,96,948,143,989,171,956,229,911,208,886,245,838,192,868,156],
    [863,278,919,262,970,303,916,347,883,403,846,367,871,333],
  ];
  for (const [x, y] of [[301,268],[449,232],[479,256],[601,213],[240,245],[833,251],[80,309],[621,396],[725,258]]) {
    for (let i = 0; i < 6; i++) {
      const a = x + i * 5, b = y - i * 6 + 8 * rand(), r = 9 / (i + 1);
      lands.push([a - r,b,a,b - r * 1.6,a + r,b,a,b + r]);
    }
  }
  c.beginPath();
  for (const points of lands) {
    c.moveTo(points[0], points[1]);
    for (let i = 0; i < points.length; i += 2) shore(points[i], points[i + 1], points[(i + 2) % points.length], points[(i + 3) % points.length]);
    c.closePath();
  }
  for (const [w, ink] of [[15,'#67c5ad24'],[8,'#91e5c94d'],[4,'#f6daa4'],[2,'#54361e']] as const) {
    c.strokeStyle = ink;
    c.lineWidth = w;
    c.stroke();
  }
  c.save();
  c.clip();
  const land = c.createLinearGradient(0, 64, 0, 415);
  for (const [n, col] of ['#eee1af','#acac64','#d9af68','#9b9c56','#dcc38b'].entries()) land.addColorStop(n / 4, col);
  c.fillStyle = land;
  c.fill();
  for (let i = 0; i < 620; i++) {
    const x = rand() * 1024, y = rand() * 512;
    const wash = c.createRadialGradient(x, y, 0, x, y, 21);
    wash.addColorStop(0, i % 2 ? '#35553068' : '#ffde8180');
    wash.addColorStop(1, '#98722c00');
    c.fillStyle = wash;
    c.fillRect(x - 21, y - 21, 42, 42);
  }
  c.strokeStyle = '#286a73';
  c.lineWidth = 1.5;
  c.stroke(new Path2D('M395 97q8 20 31 27t-4 39t21 41M293 152q-30 17 -9 38t-18 29M510 128q-37 18 -10 39t-20 26M364 303q55 15 16 46t5 49M561 290q42 12 27 32t12 39M100 136q-6 49 59 58M701 145q40 8 12 84M887 104q50 18 35 83'));
  for (const [x,y,n] of [[75,124,10],[159,316,6],[244,162,7],[368,105,7],[438,131,14],[344,312,9],[536,294,10],[678,139,9],[721,350,7],[879,137,11],[888,309,6]]) {
    for (let j = 0; j < n; j++) {
      const u = x + j * 7, v = y + 7 * Math.sin(.63 * j) + rand() * 9;
      c.save();
      c.translate(u, v);
      c.scale(1, .6 + rand() * .8);
      c.fillStyle = '#744832';
      c.fill(new Path2D('M-8 0L0 -13L8 0L1 -3Z'));
      c.fillStyle = '#f6dea1';
      c.fill(new Path2D('M-6 -2L0 -12L-1 -6Z'));
      c.restore();
    }
  }
  c.restore();
  c.strokeStyle = '#ffdf914b';
  c.lineWidth = .65;
  c.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = 1024 * i / 24;
    c.moveTo(a, 0); c.lineTo(a, 512);
    c.moveTo(0, a); c.lineTo(1024, a);
  }
  c.stroke();
  c.strokeStyle = '#ffe3a0';
  c.lineWidth = 1.45;
  c.setLineDash([3, 5]);
  c.stroke(new Path2D('M310 208Q378 283 435 196M394 284Q452 205 520 287M523 184Q664 235 677 320M153 230Q211 211 237 177M754 185Q827 319 885 282'));
  c.setLineDash([]);
  for (const [x,y] of [[310,208],[435,196],[394,284],[520,287],[523,184],[677,320],[153,230],[237,177],[754,185],[885,282]]) {
    c.fillStyle = '#882e21';
    c.beginPath();
    c.arc(x, y, 3.5, 0, tau);
    c.fill();
    c.stroke();
  }
  for (const [x,y] of [[362,251],[808,228],[110,307]]) {
    c.strokeStyle = '#ffde9380';
    c.lineWidth = .8;
    c.beginPath();
    for (const r of [13, 16, 20]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, tau); }
    c.stroke();
    star(c, x, y, 25, 8);
  }
  c.restore();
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
  // (the map and the chart drawn in their old units at half that: 1536 by 768 and 1024 square were 6.3 and 5.6 MB
  // on the GPU, finer than a print a metre across is ever seen)
  const units = kind === 'map' ? 1536 : kind === 'chart' ? 1024 : 512;
  const side = units > 512 ? units / 2 : units;
  // Grain reads every pixel back. Avoid waiting for the village's GPU work on the way into Highwarden.
  const canvas = canvasOf(side, kind === 'map' ? side / 2 : side), c = readCtx2d(canvas);
  c.scale(side / units, side / units);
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
  const image = c.getImageData(0, 0, side, canvas.height);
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
