import { stageCamera } from '../../../src/core/renderer';
import { portalPlace } from '../../../src/data/village';
import { VILLAGE_ARCH } from '../../../src/data/villageGrown';
import { Vec3 } from '../../../src/engine/api';
import { heldHour, holdHour } from '../../../src/game/clock';
import { showUi } from '../../../src/game/trialRise';
import { G } from '../../../src/state';
import type { Lab, Pictured, Report } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { toVillage } from './village';
import { standAt } from './decorStand';
import { untilInRealTime } from './villageWaits';
import { villageObject } from '../../../src/game/village';

/** North is -z. Project the places the game uses into the same frame as the roofs. */
export async function wagonPortals(lab: Lab): Promise<Report> {
  const previous = heldHour(), drawing = lab.drawing;
  const forest = portalPlace('forest'), crypt = portalPlace('crypt');
  const moments: Pictured[] = [], notes: string[] = [];
  try {
    holdHour(13);
    await toVillage(lab);
    // Let the normal approach stream in the road so the gate opens onto the actual landscape.
    const gate = villageObject('castleArch');
    if (!gate) throw Error('No gate in the village');
    lab.drawing = false;
    await standAt(lab, ...gate.stand, VILLAGE_ARCH.facing);
    if (!await untilInRealTime(lab, () => !!G.arena.rooms.wagon?.group.visible, 900)) {
      throw Error('Highwarden road missing beyond the east gate');
    }
    showUi(false);
    lab.drawing = true;
    const half = Math.max(54, 54 * innerHeight / innerWidth);
    const fov = 2 * Math.atan(half / 52) * 180 / Math.PI;
    stageCamera({ pos: new Vec3(0, 52, 0.01), look: new Vec3(), glide: Infinity, fov }, true);
    await lab.step(8);
    const canvas = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
    const { width, height } = canvas;
    const save = (label: string) => moments.push({ label, notes: [],
      tiles: [{ view: 'screen', width, height, png: canvas.toDataURL('image/png') }] });
    save('Village aerial');
    const c = canvas.getContext('2d')!;
    const unit = Math.min(width, height) / 1200;
    c.scale(unit, unit);
    const w = width / unit, h = height / unit;
    c.lineJoin = 'round';
    c.font = 'bold 24px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    function mark(label: string, place: { x: number; z: number }, color: string, dx: number, dy: number) {
      const p = new Vec3(place.x, 0, place.z).project(G.camera);
      if (!(Math.abs(p.x) < 0.94 && Math.abs(p.y) < 0.94)) throw Error(label + ' outside the village view');
      const x = w * (1 + p.x) / 2, y = h * (1 - p.y) / 2;
      const a = c.measureText(label).width / 2 + 20, angle = Math.atan2(dy, dx);
      const tx = Math.max(a + 12, Math.min(w - a - 12, x + dx)), ty = y + dy;
      c.beginPath();
      c.arc(x, y, 30, 0, 2 * Math.PI);
      c.moveTo(x + 30 * Math.cos(angle), y + 30 * Math.sin(angle));
      c.lineTo(tx, ty);
      c.lineWidth = 8;
      c.strokeStyle = '#100f0de6';
      c.stroke();
      c.strokeStyle = color;
      c.lineWidth = 4;
      c.stroke();
      c.beginPath();
      c.roundRect(tx - a, ty - 24, 2 * a, 48, 7);
      c.fillStyle = '#100f0df5';
      c.fill();
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = color;
      c.fillText(label, tx, ty + 1);
      notes.push(label + ' (' + place.x.toFixed(1) + ', ' + place.z.toFixed(1) + ')');
    }
    mark('Thornwood portal', forest, '#94ffbc', -62, -105);
    mark('Crypt portal', crypt, '#edb6ff', 184, 41);
    mark('Highwarden road', VILLAGE_ARCH, '#ffda8c', 93, -104);
    save('Wardenhollow portals');
    return { text: notes.join('\n'), problems: [], moments };
  } finally {
    stageCamera(null, true);
    showUi(true);
    holdHour(previous);
    lab.drawing = drawing;
  }
}
