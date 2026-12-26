// The five winding actions. Read the placed joints after Use and after settling back.
// Film on the same clock as the checks with the camera just past the hero's shoulder.
import { showOverlays, showPanels, stageCamera } from '../../../../src/core/renderer';
import { type Mechanism, mechanismIds } from '../../../../src/furniture/data/joinery';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { writeHome } from '../../../../src/game/rooms';
import { goUse, villageObject } from '../../../../src/game/village';
import { standAt } from '../decorStand';
import { isShown } from '../geometry';
import type { Lab } from '../lab';
import { canvasOf, readOpaque } from '../pixels';
import { Mesh, Vec3, type Node } from '../sceneApi';
import type { Steps } from '../uiKit';
import { furnitureState, inHome, pictures, pieceHidden } from './uiFurnitureKit';

const joints: Record<Mechanism, string[]> = {
  beacon: ['Vesper crystal', 'Vesper ring 0'],
  clock: ['Hour hand', 'Minute hand', 'Pendulum', 'Great wheel', 'Pinion'],
  orrery: ['Meridian', 'Sun gear', ...Array.from({ length: 5 }, (_, i) => 'Planet ' + i)],
  tideGlobe: ['Charted seas'],
  voyager: ['Keel'],
};

const spot = { x: .05, z: 6.75, turn: 0 };
const at = (x: number, y: number, z: number) => new Vec3(spot.x + x, y, spot.z + z);

function track(piece: Node, name: string) {
  const joint = piece.getObjectByName(name);
  if (!joint) throw new Error('Missing joint ' + name);
  let visible = false;
  joint.traverse(node => {
    if (node instanceof Mesh && isShown(node)) visible = true;
  });
  if (!visible) throw new Error('No geometry follows ' + name);
  const rest = joint.quaternion.clone();
  const start = joint.position.clone();
  const distance = () => 1 - Math.abs(rest.dot(joint.quaternion)) + start.distanceTo(joint.position);
  let greatest = 0;
  return {
    read() { greatest = Math.max(greatest, distance()); },
    check() {
      if (greatest < .0005 || distance() > .00001) throw new Error(name + ' failed to move or return');
    },
  };
}

function frame(id: Mechanism, index: number) {
  const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const canvas = canvasOf(readOpaque(area));
  const png = canvas.toDataURL('image/jpeg', .95);
  const label = 'wind-' + id + '-' + String(index).padStart(3, '0');
  pictures.push({ label, tiles: [{ view: 'screen', png, width: canvas.width, height: canvas.height }], notes: [] });
}

async function play(lab: Lab, id: Mechanism, film: boolean) {
  stageCamera(null, true);
  writeHome({ [id]: spot });
  const object = villageObject(id)!;
  if (object.away?.()) throw new Error('Unavailable ' + id);
  await standAt(lab, spot.x - 1.12, spot.z + .71, Math.PI - 1.01, 'top');
  const piece = furnitureNode(id);
  if (!isShown(piece) || piece.userData.stored) throw new Error('hidden mechanism ' + id);
  const parts = joints[id].map(name => track(piece, name));
  const height = { clock: 1.29, beacon: .97, tideGlobe: .76, orrery: .93, voyager: 1 }[id];
  const distance = { clock: 4.03, beacon: 3.26, tideGlobe: 2.27, orrery: 2.94, voyager: 3.41 }[id];
  for (let i = 0; i < 135; i++) {
    const progress = .5 - .5 * Math.cos(Math.PI * i / 134);
    const yaw = .78 - .6 * progress;
    const range = distance * (1 - .086 * Math.sin(Math.PI * progress));
    const pos = at(range * Math.sin(yaw), height + .64 + .29 * progress, range * Math.cos(yaw));
    stageCamera({ pos, look: at(0, height, 0), fov: 39 }, true);
    if (i === 12 || i === 53) goUse(object);
    await lab.step(2);
    for (const part of parts) part.read();
    if (film || [5, 52, 90, 134].includes(i)) frame(id, i);
  }
  for (const part of parts) part.check();
  writeHome({});
  if (!object.away?.()) throw new Error('Stored piece still takes Use ' + id);
}

/** Check all five designs or film a selection at 30 fps with Use at 0.4 seconds. */
export function mechanismsState({ order, screen, film }: { order: number; screen: string; film?: Mechanism[] }): Steps {
  return furnitureState({
    order,
    screen,
    run: (lab, found) => inHome(lab, async () => {
      const drawing = lab.drawing;
      try {
        showOverlays(false);
        showPanels(false);
        lab.drawing = true;
        for (const id of film ?? mechanismIds) {
          await play(lab, id, !!film);
          found.lines.push(id + ' moved, settled and stored');
        }
      } finally {
        lab.drawing = drawing;
        showPanels(true);
        showOverlays(true);
      }
    }),
    canary: pieceHidden('hidden mechanism', film?.[0] ?? 'beacon'),
  });
}
