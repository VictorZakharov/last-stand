// The head is a single continuous surface from bill to nape. Map distance around the
// skull from the bill, so the feathered heart turns away over each cheek.
import { DoubleSide, LitMaterial, type Node } from '../engine/api/index.ts';
import { plane, sphere } from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { group, part, sides, tau } from './joineryKit';
import { eye, plumage } from './joineryPlumage';
import { keepApart } from './rooms';

function noise(seed: number) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
}

const arc = 1.128, radius = 512 * arc / Math.PI;
let mask: LitMaterial | undefined;
function face() {
  if (mask) return mask;
  const canvas = canvasOf(1024), c = ctx2d(canvas), rand = noise(113);
  c.translate(512, 512);
  c.fillStyle = '#a77950'; c.fillRect(-512, -512, 1024, 1024);
  // Mottled grey above the cinnamon nape, with little white-tipped black spots.
  for (let j = 0; j < 6200; j++) {
    const a = j * 2.4, r = 135 + 370 * rand(), x = r * Math.cos(a), y = r * Math.sin(a);
    c.fillStyle = ['#4d362b73', '#e7c48c96', '#777580ac', '#f2d6a37a'][j % 4];
    c.beginPath(); c.ellipse(x, y, 3 + rand() * 10, 1 + 3 * rand(), a, 0, tau); c.fill();
    if (rand() > .16) continue;
    c.fillStyle = '#382820';
    c.beginPath(); c.ellipse(x, y, 2, 1.5, a, 0, tau); c.fill();
    c.fillStyle = '#fff6dc';
    c.beginPath(); c.arc(x + 1, y, 1.28, 0, tau); c.fill();
  }
  const rim = (a: number) => {
    const x = Math.cos(a), y = Math.sin(a);
    return [radius * x * (.975 - .17 * y), radius * y * (y < 0 ? .91 - .29 * Math.exp(-14 * x * x) : 1.04 - .38 * Math.abs(x))];
  };
  c.beginPath();
  for (let j = 0; j < 320; j++) {
    const [x, y] = rim(j * tau / 320);
    c.lineTo(x, y);
  }
  c.closePath(); c.strokeStyle = '#75422b'; c.lineWidth = 14; c.stroke();
  c.fillStyle = '#fff8ea'; c.fill();
  for (const s of sides) {
    const x = 44 * s;
    const shade = c.createRadialGradient(x, -3, 18, x, -3, 83);
    shade.addColorStop(0, '#362420'); shade.addColorStop(.19, '#90674f');
    shade.addColorStop(.49, '#e6cba7'); shade.addColorStop(1, '#fffcf100');
    c.fillStyle = shade; c.fillRect(-200, -200, 400, 400);
    for (let j = 0; j < 3600; j++) {
      const a = rand() * tau, r = 21 + rand() * 107, u = Math.cos(a), v = Math.sin(a);
      const len = 7 + 35 * rand();
      if (s * (x + (r + len) * u) < -4) continue;
      c.strokeStyle = j % 3 ? '#fffdf584' : '#6b482832';
      c.lineWidth = .4 + rand();
      c.beginPath(); c.moveTo(x + r * u, r * v);
      c.quadraticCurveTo(x + (r + len * .6) * u, (r + len * .7) * v, x + (r + len) * u, (r + len) * v + 6);
      c.stroke();
    }
    // Narrow dark tear mark, swept out under the lower eyelid.
    for (let j = 0; j < 130; j++) {
      const w = 16 * rand();
      c.strokeStyle = '#472b2333';
      c.beginPath(); c.moveTo(x + s * (w - 7), 9);
      c.quadraticCurveTo(x + s * w, 24, x + s * (w + 15 * rand()), 24 + 24 * rand()); c.stroke();
    }
  }
  for (let j = 0; j < 2600; j++) {
    const [x, y] = rim(j * 2.4), length = .86 + rand() * .13;
    c.strokeStyle = j % 4 ? '#bd784676' : '#fff2ca99';
    c.lineWidth = .8 + rand();
    c.beginPath(); c.moveTo(x * 1.045, y * 1.045); c.lineTo(x * length + 4 * rand(), y * length); c.stroke();
  }
  return mask = new LitMaterial({ map: textureFromCanvas(canvas, true), roughness: .99 });
}

export function owlHead(head: Node) {
  const geo = sphere(1, 96, 88), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = -p.getZ(i), z = p.getY(i);
    const r = Math.acos(z), scale = r / Math.max(.00001, Math.hypot(x, y));
    const u = x * scale / arc, v = y * scale / arc;
    const dx = Math.abs(u) - .238;
    const socket = Math.exp(-24 * dx ** 2 - 33 * (v - .047) ** 2);
    const brow = Math.exp(-16 * dx ** 2 - 62 * (v - .211 - .32 * dx) ** 2);
    const bridge = Math.exp(-148 * u ** 2 - 9 * (v + .19) ** 2);
    const cheek = Math.exp(-10 * (Math.abs(u) - .47) ** 2 - 16 * (v + .25) ** 2);
    const front = Math.max(0, z);
    const relief = -.0145 * socket + .005 * brow + .009 * bridge + .0085 * cheek;
    p.setXYZ(i, .092 * x * (1 + .096 * y), .082 * y - .006 * front,
      .097 * z + relief * front);
    geo.attributes.uv.setXY(i, .5 + u * radius / 1024, .5 + v * radius / 1024);
  }
  geo.computeVertexNormals();
  part(head, geo, face(), 0, 0, 0);
  const eyes = sides.map(s => eye(head, s * .0246, -.0016, .0807, .0134, s * .18, plumage(0x6a4b37), 'owl'));

  // The upper bill hooks down through the soft feathers between the eyes.
  const horn = new LitMaterial({ color: 0xf1d8aa, roughness: .63 });
  const beak = sphere(1, 20, 18), b = beak.attributes.position;
  for (let i = 0; i < b.count; i++) {
    const t = (1 - b.getY(i)) * .5;
    b.setXYZ(i, .009 * b.getX(i) * (1.24 - t), -.011 - .04 * t,
      .094 + .013 * Math.sin(t * 2.7) + b.getZ(i) * .009);
  }
  beak.computeVertexNormals();
  part(head, beak, horn, 0, 0, 0);
  const bill = group(head, 0, -.03, .093);
  part(bill, sphere(1, 16, 12), horn, 0, -.008, .003).scale.set(.005, .012, .006);
  return { eyes, bill };
}

// On each feather the pale shaft splits an ochre web from a grey, speckled one.
// Share the sheet, alternating the length and the markings across the folded wing.
const feathers: LitMaterial[] = [];
function web(kind: number) {
  if (feathers[kind]) return feathers[kind];
  const canvas = canvasOf(256), c = ctx2d(canvas), rand = noise(211 + kind);
  const shade = c.createLinearGradient(0, 0, 0, 256);
  const tones = kind === 0 ? ['#4a3432', '#906644', '#cc9a61', '#ebcc9a', '#704833']
    : kind === 1 ? ['#65524a', '#888684', '#b3977d', '#dfaf76', '#784f3c']
    : ['#553931', '#b98045', '#dda560', '#edc284', '#84522d'];
  tones.forEach((tone, i) => shade.addColorStop(i / 4, tone));
  c.fillStyle = shade; c.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 1200; j++) {
    const x = 255 * rand(), y = 255 * rand();
    c.fillStyle = j % 3 ? '#372a292e' : '#ffedc843';
    c.beginPath(); c.ellipse(x, y, 1 + 4 * rand(), 1 + 7 * rand(), y > 128 ? -.5 : .5, 0, tau); c.fill();
  }
  if (!kind) for (let k = 0; k < 5; k++) {
    const x = k * 43 + 21;
    c.strokeStyle = '#2a1e208c'; c.lineWidth = 10 + rand() * 9;
    c.beginPath(); c.moveTo(x - 5, 0); c.quadraticCurveTo(x + 29, 107, x + 2, 256); c.stroke();
  }
  for (let j = 0; j < 270; j++) {
    c.strokeStyle = j % 3 ? '#462a233f' : '#fff4ce76';
    c.beginPath(); c.moveTo(j - 24, 128); c.lineTo(j + 23 * rand(), j % 2 ? 0 : 256); c.stroke();
  }
  c.fillStyle = '#fff0cf8f'; c.fillRect(0, 126, 245, 4);
  if (kind) for (const x of [149, 208]) {
    const y = 80 + rand() * 96;
    c.fillStyle = '#37272a'; c.beginPath(); c.ellipse(x, y, 9, 25, 0, 0, tau); c.fill();
    c.fillStyle = '#fff7e1'; c.beginPath(); c.ellipse(x + 4, y, 6, 17, 0, 0, tau); c.fill();
  }
  return feathers[kind] = new LitMaterial({ map: textureFromCanvas(canvas, true), side: DoubleSide, roughness: .92 });
}

export function owlWing(body: Node, side: number) {
  const wing = group(body, side * .053, .057, -.012), rand = noise(308);
  if (side === 1) wing.name = 'Near wing';
  wing.scale.x = side;
  part(wing, sphere(1, 24, 18), plumage(0xb48357, 'mantle'), .009, -.047, -.019)
    .scale.set(.032, .076, .054);
  // Sweep overlapping courses round the shoulder, down the wing and back towards the tail.
  for (let row = 5; row >= 0; row--) {
    const flight = row === 5, count = flight ? 11 : 14;
    for (let k = 0; k < count; k++) {
      const a = -.43 + (k + .4 * (row % 2)) * 3.7 / (count - 1);
      const start = .018 * row - .027 + .005 * rand() + .006 * Math.cos(a);
      const length = flight ? .133 - .018 * Math.cos(a) : .048 + .009 * rand() + .003 * row;
      const geo = plane(1, 1, 12, 5), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = p.getX(i) + .5, v = p.getY(i) * 2;
        const width = Math.sin(t * Math.PI) ** .44;
        const phi = a + v * width * (flight ? .281 : .223) + .16 * t;
        const down = start + length * t;
        const taper = Math.sqrt(Math.max(.05, 1 - ((down - .053) / .153) ** 2));
        const lift = .0032 * (1 - v * v) * width + .0023 * (5 - row) + .003 * t
          - (row === 0 ? .026 * (1 - t) ** 3 : 0);
        p.setXYZ(i, .009 + (.035 * taper + lift) * Math.sin(phi) - .02 * Math.max(0, down - .11),
          -down, (.068 * taper + lift) * Math.cos(phi) - .009 - 2.5 * down * down);
      }
      geo.computeVertexNormals();
      part(wing, geo, web(flight ? 0 : rand() < .45 ? 1 : 2), 0, 0, 0);
    }
  }
  keepApart(wing, true);
  return wing;
}
