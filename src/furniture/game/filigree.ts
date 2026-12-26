// The travelling light is a continuous strip. Its curve lives on the model, even
// for a visitor who joins halfway through an action. Only spray and dust drift free.
import { additive } from '../../core/effectGlow';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { Mesh, ring, Vec3, type CanvasTexture, type Node } from '../../engine/api/index.ts';
import { lightStrip } from '../../fx/lightStrip';
import { G } from '../../state';

type Ink = 'surf' | 'ember' | 'ice' | 'iris';
const colours = {
  surf: ['#dbfff8', '#22cfde', '#0757ae'],
  ember: ['#fff6ce', '#ffb238', '#fb4806'],
  ice: ['#f6ffff', '#50e5ff', '#2473ed'],
  iris: ['#fff2fe', '#cf84ff', '#7120ff'],
};
const maps = new Map<string, CanvasTexture>();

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
function threads(key: string, inks: Ink[]) {
  const kept = maps.get(key);
  if (kept) return kept;
  const canvas = canvasOf(128, inks.length * 128), ctx = ctx2d(canvas);
  inks.forEach((ink, j) => ctx.drawImage(thread(ink), 0, (inks.length - 1 - j) * 128));
  const map = textureFromCanvas(canvas);
  maps.set(key, map);
  return map;
}

export const ribbonSteps = 48;
// Filled and consumed synchronously. The posed vertices live in each strip's own attribute.
const path = Array.from({ length: ribbonSteps + 1 }, () => new Vec3());

export function ribbons(owner: Node, restore: (() => void)[], count: number, colour: (index: number) => Ink) {
  const rows = Array.from({ length: count }, (_, j) => colour(j));
  const inks = [...new Set(rows)], key = inks.join('+');
  const strip = lightStrip('Homestead ' + key, path.length, count, key !== 'surf', threads(key, inks));
  const uv = strip.mesh.geometry.getAttribute('uv');
  rows.forEach((ink, j) => {
    const row = inks.indexOf(ink);
    for (let k = 0; k < path.length; k++) {
      const i = (j * path.length + k) * 2, u = k / ribbonSteps;
      uv.setXY(i, u, row / inks.length);
      uv.setXY(i + 1, u, (row + 1) / inks.length);
    }
  });
  G.scene.add(strip.mesh);
  restore.push(strip.dispose);
  return (index: number, width: number, opacity: number, curve: (p: Vec3, u: number, j: number) => void, frame = owner) => {
    if (index === 0) {
      strip.mesh.visible = owner.visible && opacity > .001;
      strip.mat.opacity = opacity;
    }
    if (!strip.mesh.visible) return;
    const world = frame.matrixWorld;
    for (let j = 0; j < path.length; j++) {
      curve(path[j], j / ribbonSteps, j);
      path[j].applyMatrix4(world);
    }
    strip.lay(path, index, width, 0);
  };
}

type Dial = 'hours' | 'compass' | 'corona';
const tau = Math.PI * 2;

// An open centre leaves the hands, map or sun readable through the projection.
function engraving(kind: Dial) {
  const kept = maps.get(kind);
  if (kept) return kept;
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
  const map = textureFromCanvas(canvas);
  maps.set(kind, map);
  return map;
}

export function dial(owner: Node, restore: (() => void)[], kind: Dial, y: number, z: number) {
  const material = additive(0xffffff, 1.65);
  material.map = engraving(kind);
  // The nearest marks are 118 or 142 px from the centre of the 512px
  // painting. Leave 30px for the halo, skip the empty middle and corners.
  const face = new Mesh(ring(kind === 'corona' ? .17 : .215, .5, 48), material);
  face.visible = false;
  face.name = 'Homestead ' + kind;
  owner.localToWorld(face.position.set(0, y, z));
  G.scene.add(face);
  restore.push(() => { G.scene.remove(face); material.dispose(); face.geometry.dispose(); });
  return (diameter: number, turn: number, opacity: number) => {
    face.visible = owner.visible && opacity > .001;
    face.scale.setScalar(diameter);
    if (kind === 'corona') face.quaternion.copy(G.camera.quaternion);
    else {
      owner.getWorldQuaternion(face.quaternion);
      if (kind === 'compass') face.rotateX(-Math.PI / 2);
    }
    face.rotateZ(turn);
    material.opacity = opacity;
  };
}
