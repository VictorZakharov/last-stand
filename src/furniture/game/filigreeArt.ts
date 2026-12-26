// Painted with the piece by the furniture worker. The page uses the same recipes
// if a piece was built locally or used before the worker's answer arrived.
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import type { Texture } from '../../engine/api/index.ts';
import type { Mechanism } from '../data/joinery';

export type Dial = 'hours' | 'compass' | 'corona';
export const strands = {
  surf: ['surf', 'surf', 'surf', 'surf', 'surf', 'surf'],
  orbits: ['ice', 'ember', 'ice', 'ember', 'ice'],
  course: ['ember'],
  petals: ['iris', 'iris', 'iris', 'iris', 'iris', 'iris', 'ice', 'ice', 'ice', 'ice', 'ice', 'ice'],
} as const;
export type Trail = keyof typeof strands;
export type Pattern = Dial | Trail;
export const patterns: Record<Mechanism, Pattern[]> = {
  beacon: ['petals'],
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

type Ink = 'surf' | 'ember' | 'ice' | 'iris';
const colours = {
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
