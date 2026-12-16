// The small contour feathers lie flat against the skin. Each long feather gets its own vane.
import { DoubleSide, LitMaterial, type Node } from '../engine/api/index.ts';
import { plane, sphere } from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { group, part, sides, tau } from './joineryKit';
import { keepApart } from './rooms';

type Pattern = 'down' | 'flecks' | 'mantle' | 'flight' | 'barred' | 'covert';
const maps = new Map<Pattern, ReturnType<typeof textureFromCanvas>>();
const colours = new Map<string, LitMaterial>();

function featherMap(pattern: Pattern) {
  const cached = maps.get(pattern);
  if (cached) return cached;
  const canvas = canvasOf(512), c = ctx2d(canvas);
  let seed = 53;
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296;
  const flight = pattern === 'flight' || pattern === 'barred' || pattern === 'covert';
  const shade = c.createLinearGradient(0, 0, 0, 512);
  const tones = flight ? ['#a28b7e', '#efe1cc', '#fffdf5', '#e7e7ee', '#8393b1']
    : ['#ebdecd', '#fffdf8', '#f6f1ea', '#dedbe0', '#adb2c0'];
  tones.forEach((v, i) => shade.addColorStop(i / 4, v));
  c.fillStyle = shade;
  c.fillRect(0, 0, 512, 512);
  if (flight) {
    for (const s of sides) for (let j = 0; j < 350; j++) {
      const x = j * 1.7 - 110, h = 256 * s;
      c.lineWidth = .6 + rand() * 2;
      c.strokeStyle = j % 4 ? '#5f413541' : '#ffffffa8';
      c.beginPath();
      c.moveTo(x, 256);
      c.quadraticCurveTo(x + 96, 256 + h * .46, x + 118 + rand() * 14, 256 + h);
      c.stroke();
    }
    if (pattern === 'covert') {
      // Cream-tipped owl coverts with dark arrowhead markings either side of the shaft.
      for (const y of [210, 320]) {
        c.strokeStyle = '#41281994';
        c.lineWidth = 21;
        c.beginPath(); c.moveTo(y - 30, 0); c.lineTo(y + 58, 264); c.lineTo(y, 512); c.stroke();
      }
      c.fillStyle = '#462c1d';
      c.beginPath(); c.ellipse(413, 251, 24, 46, 0, 0, tau); c.fill();
      c.fillStyle = '#fffbee';
      c.beginPath(); c.ellipse(428, 256, 19, 32, 0, 0, tau); c.fill();
    }
    if (pattern === 'barred') {
      for (let j = 0; j < 4; j++) {
        c.strokeStyle = '#44261568';
        c.lineWidth = 34 - j * 4;
        c.beginPath(); c.moveTo(162 + 87 * j, 0);
        c.quadraticCurveTo(86 + j * 87, 240, 179 + j * 87, 512); c.stroke();
      }
      c.fillStyle = '#ffedd3';
      c.beginPath(); c.ellipse(420, 246, 17, 36, 0, 0, tau); c.fill();
    }
    c.fillStyle = '#43272269'; c.fillRect(0, 257, 485, 6);
    c.fillStyle = '#ffffffbd'; c.fillRect(0, 248, 479, 9);
  } else {
    // Offset and splay the barbs so the breast reads as down, without a tiled scale outline.
    for (let row = 26; row >= -2; row--) for (let j = 0; j < 42; j++) {
      const x = 512 * (j + .8 * rand()) / 42, y = row * 20 + rand() * 11;
      const lean = (rand() - .5) * 11, len = 16 + rand() * 13;
      for (let i = -7; i <= 7; i++) {
        c.strokeStyle = rand() < .41 ? '#ffffffad' : '#603a2b21';
        c.lineWidth = .68 + rand() * .9;
        c.beginPath(); c.moveTo(x + i * .26, y);
        c.quadraticCurveTo(x + i, y + 12, x + lean + i * .94, y + len - Math.abs(i) + rand() * 5);
        c.stroke();
      }
      if (pattern === 'down' || rand() > (pattern === 'mantle' ? .36 : .112)) continue;
      c.fillStyle = '#50260edf';
      c.beginPath(); c.ellipse(x, y + 14, 1.45, 3.9, -.17, 0, tau); c.fill();
      c.fillStyle = '#fff8df';
      c.beginPath(); c.ellipse(x, y + 16, 1, 1.6, 0, 0, tau); c.fill();
    }
  }
  const texture = textureFromCanvas(canvas, true);
  maps.set(pattern, texture);
  return texture;
}

export function plumage(color: number, pattern: Pattern = 'down') {
  const key = pattern + color;
  if (!colours.has(key)) colours.set(key, new LitMaterial({
    color, map: featherMap(pattern), side: DoubleSide, roughness: .91,
  }));
  return colours.get(key)!;
}

const iris = new Map<boolean, LitMaterial>();
function irisPaint(gold: boolean) {
  const cached = iris.get(gold);
  if (cached) return cached;
  const canvas = canvasOf(128), c = ctx2d(canvas);
  const colour = c.createRadialGradient(64, 62, 0, 64, 64, 64);
  colour.addColorStop(0, '#05040a');
  colour.addColorStop(gold ? .48 : .62, '#08050a');
  colour.addColorStop(gold ? .52 : .68, gold ? '#d59340' : '#3d1e0c');
  colour.addColorStop(.8, gold ? '#ffe7a6' : '#653923');
  colour.addColorStop(.94, '#130d0b');
  c.fillStyle = colour; c.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 110; k++) {
    const a = k * 2.4, d = (gold ? 34 : 43) + 4 * Math.sin(k);
    c.strokeStyle = k % 3 ? '#1d0c045e' : '#fff4b845';
    c.beginPath(); c.moveTo(64 + Math.cos(a) * d, 64 + Math.sin(a) * d);
    c.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55); c.stroke();
  }
  c.fillStyle = '#a2b9dc18';
  c.beginPath(); c.ellipse(58, 40, 38, 17, -.13, 0, tau); c.fill();
  c.fillStyle = '#fffaff';
  c.beginPath(); c.ellipse(44, 44, 9, 8, 0, 0, tau); c.fill();
  c.beginPath(); c.arc(62, 38, 3, 0, tau); c.fill();
  const mat = new LitMaterial({ map: textureFromCanvas(canvas, true), roughness: .98, envMapIntensity: .01 });
  iris.set(gold, mat);
  return mat;
}

// Rotate a pair of lids over a fixed cornea. Flatten the whole socket in depth so both
// lids travel on the same ellipsoid and take the catchlight out of view during a blink.
export function eye(g: Node, x: number, y: number, z: number, r: number, yaw: number, skin: LitMaterial, kind: 'owl' | 'parrot' | 'tit') {
  const socket = group(g, x, y, z);
  socket.rotation.y = yaw;
  const owl = kind === 'owl';
  if (owl) socket.rotation.z = Math.sign(x) * .136;
  socket.scale.set(r, r * (owl ? .903 : 1.04), r * (owl ? .415 : .55));
  const globe = sphere(1, 32, 20), p = globe.attributes.position;
  for (let i = 0; i < p.count; i++) globe.attributes.uv.setXY(i, .5 + .49 * p.getX(i), .5 + .49 * p.getY(i));
  part(socket, globe, irisPaint(kind === 'parrot'), 0, 0, 0);
  const lids = sides.map(s => {
    const pivot = group(socket, 0, 0, 0);
    for (const rim of [false, true]) {
      const geo = plane(1, 1, 22, rim ? 1 : 10), v = geo.attributes.position;
      for (let i = 0; i < v.count; i++) {
        const angle = v.getX(i) * Math.PI, across = Math.cos(angle);
        const edge = owl ? .16 * (s > 0 ? across - 1 : 1 - across) : 0;
        const a = (v.getY(i) + s * .5) * (rim ? .112 : 1.78) - (rim ? s * .07 : 0) + edge;
        v.setXYZ(i, Math.sin(angle), across * Math.sin(a), across * Math.cos(a));
      }
      geo.computeVertexNormals();
      part(pivot, geo, rim ? plumage(0x382119) : skin, 0, 0, 0).scale.setScalar(rim ? 1.061 : 1.035);
    }
    keepApart(pivot, true);
    return pivot;
  });
  return (shut: number) => {
    const lower = owl ? .88 : 1.09, upper = owl ? .592 : .982;
    lids[0].rotation.x = lower * (1 - shut) + .2 * shut;
    lids[1].rotation.x = -upper * (1 - shut) + .2 * shut;
  };
}
