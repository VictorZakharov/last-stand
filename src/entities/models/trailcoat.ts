// Panel cuts and embroidery travel in the existing cloth UVs. A single
// shared map per cut and motif keeps the thread on the cloth through every skirt fold.
import { type Geometry, type Texture } from '../../engine/api/index.ts';
import { ctx2d, textureFromCanvas, oiled, wool } from '../../core/textures';
import { OpenBuild } from './steps';
import { TAU } from '../../util';
import { newCanvas } from '../../core/canvasMaker';

type Cut = 'body' | 'tails' | 'quiver';
const maps = new Map<string, OpenBuild<Texture>>();

// Names choose a vocabulary of stitches. Keep this finite even for traded items.
const cloth = {
  plain: ['#394539', '#394539', '#394539', '#796546'],
  fern: ['#374f40', '#20383d', '#596136', '#d3ab68'],
  runes: ['#285251', '#152f37', '#42736a', '#97f2d9'],
  keen: ['#354659', '#182432', '#527683', '#d5f3ff'],
  thorn: ['#572d35', '#331f26', '#984128', '#f5b771'],
  sun: ['#71322b', '#341d30', '#ad5831', '#ffe59b'],
  star: ['#38304a', '#211933', '#655277', '#ffe59b'],
  eclipse: ['#301e2b', '#160f22', '#862536', '#ffd788'],
};
type Finish = keyof typeof cloth;

export function finishOf(name = '', rank = 0): Finish {
  if (rank === 6) return 'eclipse';
  if (rank === 5) return 'sun';
  if (rank === 4) return 'star';
  if (/^(Runed|Scholarly|Timeless|Warded)\b/.test(name)) return 'runes';
  if (/^(Keen|Swift)\b/.test(name)) return 'keen';
  if (/^(Ruinous|Savage|Vampiric)\b/.test(name)) return 'thorn';
  return 'fern';
}

function emblem(c: CanvasRenderingContext2D, finish: Finish, tails: boolean) {
  const thread = cloth[finish][3];
  c.translate(tails ? 63 : 67, tails ? 390 : 146);
  c.scale(1, tails ? 1.4 : 1.15);
  c.lineJoin = 'miter';
  const stitch = (points: number[], width = 5, color = thread) => {
    c.beginPath();
    for (let k = 0; k < points.length; k += 2) c.lineTo(points[k], points[k + 1]);
    c.strokeStyle = '#1c1724'; c.lineWidth = width + 3; c.stroke();
    c.strokeStyle = color; c.lineWidth = width; c.stroke();
  };
  if (finish === 'runes') {
    stitch([-29,-62,-29,61], 2); stitch([29,-62,29,61], 2);
    stitch([0,-23,0,-65,17,-52,0,-39,-16,-55]);
    stitch([-15,-16,15,16,15,-16,-15,16]);
    stitch([-16,33,0,47,16,33]); stitch([0,26,0,63]);
  } else if (finish === 'keen') {
    for (let i = 0; i < 3; i++) {
      const y = i * 31 - 22;
      stitch([-38,y-22,0,y+12,38,y-22], i === 2 ? 4 : 10);
    }
    stitch([-9,-51,0,-65,9,-51,0,-37,-9,-51], 4);
  } else if (finish === 'thorn') {
    stitch([0,-64,0,64], 7);
    for (let i = -1; i <= 1; i++) for (const d of [-1, 1])
      stitch([0,i*34+22,32*d,i*34-16,13*d,i*34-7], 5);
  } else if (finish === 'eclipse') {
    for (const d of [-1, 1]) {
      stitch([0,-68,d*45,0,0,68], 5);
      stitch([d*24,-64,d*53,0,d*24,64], 3, '#e0593e');
    }
    c.beginPath(); c.arc(0,0,25,0,TAU);
    c.fillStyle = '#ff5538'; c.fill();
    c.strokeStyle = thread; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(0,-5,20,0,TAU);
    c.fillStyle = '#1b1023'; c.fill();
    stitch([0,31,0,49], 4);
  } else {
    const sun = finish === 'sun';
    c.translate(0, sun ? 10 : 0);
    for (let i = 0; i < (sun ? 9 : 16); i++) {
      c.save(); c.rotate((i - 4) * Math.PI / 8);
      const len = i % 2 ? 36 : i % 4 ? 48 : 60;
      stitch([0,-26,0,-len], i % 2 ? 2 : 5, i % 2 ? '#e9943f' : thread);
      c.restore();
    }
    c.beginPath(); c.arc(0, 0, 21, sun ? Math.PI : 0, TAU);
    c.fillStyle = sun ? '#ffae39' : '#ae96ff'; c.fill();
    c.strokeStyle = thread; c.lineWidth = 4; c.stroke();
    if (sun) for (let i = 0; i < 4; i++) stitch([-54+12*i,i*10,54-12*i,i*10], 5-i);
    else stitch([0,-16,9,0,0,16,-9,0,0,-16], 4);
  }
}

function fern(c: CanvasRenderingContext2D, x: number, y: number, scale: number, angle: number) {
  c.save();
  c.translate(x, y); c.rotate(angle); c.scale(scale, scale);
  c.strokeStyle = '#ecbd63'; c.lineWidth = 2.6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-7, -70, 8, -143); c.stroke();
  for (let i = 0; i < 9; i++) for (const sign of [-1, 1]) {
    const t = (i + (sign === 1 ? 0.4 : 0)) / 9;
    const w = 10 + 24 * Math.sin(Math.PI * (0.18 + t * 0.82));
    c.save();
    c.translate(-3 + 11 * t * t, -17 - 117 * t); c.scale(sign, 1);
    c.fillStyle = i % 2 ? '#f2ce7c' : '#ce9647';
    c.beginPath(); c.moveTo(0, 0);
    c.quadraticCurveTo(w * 0.24, -9, w, -19);
    c.quadraticCurveTo(w * 0.55, -6, 0, 0); c.fill();
    c.restore();
  }
  c.restore();
}

export function needlework(cut: Cut, finish: Finish = 'fern'): Texture {
  return stitches(cut, finish).finish();
}

/** The same work is shared with a synchronous gear change, even halfway through the grain. */
export function stitches(cut: Cut, finish: Finish = 'fern'): OpenBuild<Texture> {
  const key = cut + finish;
  let build = maps.get(key);
  if (!build) maps.set(key, build = new OpenBuild(embroider(cut, finish)));
  return build;
}

function* embroider(cut: Cut, finish: Finish): Generator<void, Texture, undefined> {
  const [field, inset, dart, thread] = cloth[finish];
  const w = cut === 'quiver' ? 256 : 512, h = 512;
  const cv = newCanvas(w, h);
  const c = ctx2d(cv);
  c.fillStyle = cut === 'quiver' ? '#64402a' : field;
  c.fillRect(0, 0, w, h);
  const line = (x: number, y: number, a: number, b: number, width = 3) => {
    c.beginPath(); c.moveTo(x, y); c.lineTo(a, b);
    c.strokeStyle = '#281c16'; c.lineWidth = width + 3; c.stroke();
    c.strokeStyle = thread; c.lineWidth = width; c.stroke();
  };
  if (cut === 'quiver') {
    for (let i = 0; i < 2; i++) {
      const x = i * 128 + 64;
      c.fillStyle = '#432924'; c.fillRect(x - 45, 0, 90, h);
      for (const d of [-44, 44]) line(x + d, 0, x + d, h, 2);
      fern(c, x, 246, 1.04, -0.02); fern(c, x, 409, 0.78, -0.04);
    }
    for (const y of [12, 42, 260, 430, 470]) line(0, y, w, y, 3);
  } else if (finish !== 'plain') {
    const brocade = finish === 'sun' || finish === 'star' || finish === 'eclipse';
    for (const x of [0, 512]) {
      const tails = cut === 'tails', flare = tails ? 122 : 62;
      for (const s of [-1, 1]) {
        c.save(); c.translate(x, 0); c.scale(s, 1);
        c.fillStyle = inset;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(48, 0); c.lineTo(flare, h); c.lineTo(0, h); c.fill();
        line(48, 0, flare, h, 2);
        line(6, 0, 6, h, 3);
        if (!tails) {
          c.fillStyle = dart; c.beginPath(); c.moveTo(177, 97);
          c.lineTo(130, h); c.lineTo(85, h); c.closePath(); c.fill();
          line(177, 97, 85, h, 2);
        }
        if (brocade) {
          line(14, 0, 14, h, 2);
          line(57, 0, flare + 10, h, 4);
          for (let i = 0; i < 12; i++) {
            const y = i * 44, a = 88 + 0.16 * y;
            line(a, y + 16, a + 17, y, 3);
            line(a, y + 16, a + 21, y + 32, 3);
          }
        }
        if (finish !== 'fern') emblem(c, finish, tails);
        else if (tails && x === 512) fern(c, 28, 464, 0.82, 0.36);
        else if (tails) fern(c, 35, 465, 0.84, 0.32);
        else fern(c, 36, 215, 0.94, 0.48);
        c.restore();
      }
    }
    if (brocade && cut === 'tails') {
      c.fillStyle = inset; c.fillRect(0, 453, w, 59);
      line(0, 453, w, 453, 4);
      for (let x = 0; x < w; x += 32) {
        line(x, 461, x + 16, 482, 4); line(x + 16, 482, x + 32, 461, 4);
        c.fillStyle = thread; c.fillRect(x + 13, 460, 6, 6);
      }
    }
    if (cut === 'tails') for (const y of [486, 493, 508]) line(0, y, w, y, y === 493 ? 4 : 2);
  }
  // Keep a single pattern origin and integer edges. A whole panel's multiply can take
  // longer than a frame, and the jacket and tails used to share a single turn.
  yield;
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = 0.44;
  c.fillStyle = c.createPattern(wool().albedo, 'repeat')!;
  for (let y = 0; y < h; y += 64) {
    c.fillRect(0, y, w, 64);
    yield;
  }
  return textureFromCanvas(cv);
}

/** Embossed branches and saddle stitch in the curved shoulder's own UVs. */
function* leather(): Generator<void, Texture, undefined> {
  const cv = newCanvas(512, 256);
  const c = ctx2d(cv);
  c.fillStyle = '#674331'; c.fillRect(0, 0, 512, 256);
  c.strokeStyle = '#321d18'; c.lineWidth = 11;
  c.strokeRect(6, 6, 500, 244);
  c.setLineDash([6, 4]); c.strokeStyle = '#f2c37d'; c.lineWidth = 2;
  c.strokeRect(14, 14, 484, 228); c.setLineDash([]);
  for (const sign of [-1, 1]) {
    c.save(); c.translate(256, 0); c.scale(sign, 1);
    c.strokeStyle = '#dda360'; c.lineWidth = 2.8;
    c.beginPath(); c.moveTo(0, 214); c.bezierCurveTo(67, 162, 151, 240, 224, 170); c.stroke();
    for (let i = 0; i < 9; i++) {
      c.save(); c.translate(19 + i * 23, 201 - 7 * Math.sin(i));
      c.rotate(i % 2 ? -0.89 : 0.54);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(18, -12, 29, 0);
      c.quadraticCurveTo(15, 11, 0, 0); c.stroke(); c.restore();
    }
    c.restore();
  }
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = c.createPattern(oiled().albedo, 'repeat')!;
  c.globalAlpha = 0.55;
  for (let y = 0; y < 256; y += 64) {
    yield;
    c.fillRect(0, y, 512, 64);
  }
  return textureFromCanvas(cv);
}

export const mantleLeather = new OpenBuild(leather());

/** The cut's two halves meet at the front and rear plackets. */
export function bodyUV(g: Geometry) {
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const a = Math.abs(Math.atan2(p.getX(i), p.getZ(i)));
    uv.setXY(i, a * 2 / TAU, (p.getY(i) + 0.12) / 0.42);
  }
  return g;
}

export function tailUV(g: Geometry, radial: number, rows: number) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.abs(1 - 2 * (i % (radial + 1)) / radial), 1 - Math.floor(i / (radial + 1)) / rows);
}
