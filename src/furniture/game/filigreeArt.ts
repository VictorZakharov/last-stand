// Painted with the piece by the furniture worker. The page uses the same recipes
// if a piece was built locally or used before the worker's answer arrived.
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import type { Texture } from '../../engine/api/index.ts';
import type { Mechanism } from '../data/joinery';

export type Dial = 'hours' | 'compass' | 'corona' | 'whale';
export const strands = {
  shoots: ['leaf', 'leaf', 'leaf', 'leaf', 'leaf', 'leaf', 'leaf', 'leaf', 'leaf', 'ember', 'ember', 'ember'],
  strings: ['rose', 'ember', 'rose', 'ember', 'rose', 'ember', 'rose'],
  flight: ['ember', 'surf', 'ember'],
  rays: ['ice', 'iris', 'ice'],
  silk: ['ember', 'rose', 'ember', 'ember', 'rose', 'ember'],
  surf: ['surf', 'surf', 'surf', 'surf', 'surf', 'surf'],
  orbits: ['ice', 'ember', 'ice', 'ember', 'ice'],
  course: ['ember'],
  petals: ['iris', 'iris', 'iris', 'iris', 'iris', 'iris', 'ice', 'ice', 'ice', 'ice', 'ice', 'ice'],
} as const;
export type Trail = keyof typeof strands;
export type Pattern = Dial | Trail;
export const patterns: Record<Mechanism, Pattern[]> = {
  apothecary: ['shoots'],
  beacon: ['petals'],
  harp: ['strings'],
  music: ['flight'],
  telescope: ['rays', 'whale'],
  wheel: ['silk'],
  clock: ['hours'],
  orrery: ['orbits', 'corona'],
  tideGlobe: ['course', 'compass'],
  voyager: ['surf'],
};

export function isTrail(key: Pattern): key is Trail {
  return Object.hasOwn(strands, key);
}

export const artwork = new Map<Pattern, Texture>();
export function artFor(key: Pattern): Texture {
  const kept = artwork.get(key);
  if (kept) return kept;
  const map = isTrail(key) ? threads([...new Set(strands[key])]) : engraving(key);
  artwork.set(key, map);
  return map;
}

type Ink = 'surf' | 'ember' | 'ice' | 'iris' | 'leaf' | 'rose';
const colours = {
  leaf: ['#f6ffc4', '#7bff65', '#00cb75'],
  rose: ['#ffecdf', '#ff6589', '#cc135f'],
  surf: ['#dbfff8', '#22cfde', '#0757ae'],
  ember: ['#fff6ce', '#ffb238', '#fb4806'],
  ice: ['#f6ffff', '#50e5ff', '#2473ed'],
  iris: ['#fff2fe', '#cf84ff', '#7120ff'],
};

function thread(ink: Ink) {
  const canvas = canvasOf(128), ctx = ctx2d(canvas);
  const [core, body, edge] = colours[ink];
  const gradient = ctx.createLinearGradient(0, 0, 0, 128);
  for (const [d, c] of [[0, core], [.055, body], [.21, body + '98'], [.52, edge + '52'], [1, edge + '00']] as const) {
    gradient.addColorStop(.5 - d / 2, c);
    gradient.addColorStop(.5 + d / 2, c);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  if (ink === 'surf') {
    // The strip wraps around the hull, losing its foam at bow and stern.
    const ends = ctx.createLinearGradient(0, 0, 128, 0);
    ends.addColorStop(0, '#ffffff00');
    ends.addColorStop(.14, '#fff');
    ends.addColorStop(.86, '#fff');
    ends.addColorStop(1, '#ffffff00');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = ends;
    ctx.fillRect(0, 0, 128, 128);
  } else {
    const tail = ctx.createLinearGradient(0, 0, 128, 0);
    tail.addColorStop(0, '#fff');
    tail.addColorStop(1, '#ffffff00');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = tail;
    ctx.fillRect(0, 0, 128, 128);
  }
  return canvas;
}

// Stack the original 128px gradients without resampling. Each strip fades to
// transparent on both edges. Canvas textures have their v origin at the bottom.
function threads(inks: Ink[]) {
  const canvas = canvasOf(128, inks.length * 128), ctx = ctx2d(canvas);
  inks.forEach((ink, j) => ctx.drawImage(thread(ink), 0, (inks.length - 1 - j) * 128));
  return textureFromCanvas(canvas);
}

const tau = Math.PI * 2;

// An open centre leaves the hands, map or sun readable through the projection.
function engraving(kind: Dial) {
  const canvas = canvasOf(512), ctx = ctx2d(canvas);
  ctx.translate(256, 256);
  if (kind === 'whale') {
    // A cetacean mapped as a constellation. Thin contours between the stars
    // leave the room visible through its fins, flukes and pleated throat.
    ctx.shadowColor = '#428bff';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#70bcff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-212, -21);
    ctx.bezierCurveTo(-210, -99, -83, -104, 12, -38);
    ctx.bezierCurveTo(69, 1, 115, 29, 156, -49);
    ctx.bezierCurveTo(127, -51, 119, -84, 111, -118);
    ctx.quadraticCurveTo(155, -109, 168, -79);
    ctx.quadraticCurveTo(192, -108, 227, -93);
    ctx.quadraticCurveTo(203, -51, 177, -46);
    ctx.bezierCurveTo(161, 30, 97, 76, 1, 64);
    ctx.quadraticCurveTo(18, 92, 63, 119);
    ctx.quadraticCurveTo(-17, 123, -67, 72);
    ctx.quadraticCurveTo(-202, 63, -212, -21);
    ctx.fillStyle = '#3831ae61';
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      ctx.moveTo(-207 + i * 4, -12 + i * 9);
      ctx.quadraticCurveTo(-177, 18 + i * 11, -78, 26 + i * 10);
    }
    ctx.moveTo(-67, 72);
    ctx.lineTo(-84, 43);
    ctx.lineTo(-25, 33);
    ctx.lineTo(1, 64);
    ctx.stroke();
    const stars = [[-204,-43], [-129,-79], [-114,9], [-31,-58], [-25,33], [55,1],
      [92,49], [156,-49], [168,-79], [112,-117]];
    ctx.beginPath();
    for (const [x, y] of stars) ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#fffbdc';
    for (const [x, y] of [...stars, [-120,-143], [11,-109], [155,94], [-64,113], [215,-89]]) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? 3.6 : 13;
        ctx.lineTo(x + r * Math.cos(i * tau / 8), y + 1.37 * r * Math.sin(i * tau / 8));
      }
      ctx.fill();
    }
    return textureFromCanvas(canvas);
  }
  const compass = kind === 'compass', corona = kind === 'corona';
  const steps = compass ? 64 : 60;
  ctx.strokeStyle = compass ? '#75eaff' : '#ffa347';
  ctx.fillStyle = '#ffda80';
  ctx.shadowColor = compass ? '#29c9ff' : '#ff6f00';
  ctx.shadowBlur = 6;
  for (const r of corona ? [121] : [151, 165, 189]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, tau);
    ctx.lineWidth = r === 165 ? 4 : 2;
    ctx.stroke();
  }
  ctx.lineWidth = 2.6;
  for (let i = 0; i < steps; i++) {
    const major = i % (compass ? 8 : 5) === 0;
    const tip = compass && i % 16 ? 213 : 247;
    ctx.beginPath();
    if (corona) {
      ctx.moveTo(0, -118);
      ctx.lineTo(0, -154 - 27 * Math.sin(i * 7) - (major ? 63 : 0));
    } else if (major) {
      ctx.moveTo(0, -142);
      ctx.lineTo(-11, -190);
      ctx.lineTo(0, -tip);
      ctx.fill();
      ctx.lineTo(11, -190);
      ctx.closePath();
    } else {
      ctx.moveTo(0, -171);
      ctx.lineTo(0, -182);
    }
    ctx.stroke();
    ctx.rotate(tau / steps);
  }
  return textureFromCanvas(canvas);
}
