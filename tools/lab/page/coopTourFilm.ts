import { faceCamera, setZoom, settleCamera } from '../../../src/core/renderer';
import { spawnEnemy } from '../../../src/entities/spawner';
import { G } from '../../../src/state';
import { openCoop } from '../../../src/ui/coop';
import type { Lab } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { Vec3 } from './sceneApi';

/** Track whether the tour attack is active or being filmed. */
export const tourAttack = { active: false, filming: false };
let jpeg = '';

// A WebGPU frame has to be read in the same task as its draw.
export function takePartyFrame(): void {
  // Frame the full arc of the attacks once. Leave the wave badge and hotbar outside the picture.
  const area = G.mode === 'run'
    ? { left: innerWidth * 0.27, top: innerHeight * 0.15, width: innerWidth * 4 / 7, height: innerHeight * 4 / 7 }
    : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const picture = canvasOf(readOpaque(area));
  jpeg = picture.toDataURL('image/jpeg', 0.98).split(',')[1];
}

/** Only draw the host. Both players use their equipped skills, simulation and network. */
export function coopTourFilm(lab: Lab,
  { action }: { action: 'party' | 'close' | 'frame' | 'host' | 'guest' | 'attack' | 'record' }) {
  if (action === 'party' || action === 'close') {
    lab.drawing = action === 'party';
    tourAttack.filming = lab.drawing;
    openCoop(lab.drawing);
  } else if (action === 'frame') {
    if (G.players.length !== 2) throw new Error('Lost partner while filming');
    if (jpeg.length < 10000) throw new Error('Missing party picture');
    return jpeg;
  } else if (action === 'record') {
    lab.drawing = tourAttack.filming = true;
  } else if (action === 'attack') {
    tourAttack.active = true;
    tourAttack.filming = lab.drawing;
    const hero = G.player;
    const spell = hero.skillAt('1');
    if (!spell || !hero.tryCast(spell, '1', new Vec3(1, 0, -1.9))) {
      throw new Error(hero.cls.id + ' could not start the party attack: ' + hero.refused);
    }
  } else {
    const host = action === 'host';
    G.player.place(host ? new Vec3(-1, 0, 1.6) : new Vec3(1, 0, -0.4), Math.PI);
    if (!host) return;
    faceCamera(Math.PI);
    setZoom(0.45);
    settleCamera(G.player.pos);
    for (let i = 0; i < 9; i++) {
      spawnEnemy('husk', new Vec3((i % 5 - 2) * 1.5, 0, -4 - (i % 3) * 0.5 - Math.floor(i / 5) * 2), { wave: 1 });
    }
    // The next rank is still approaching when the first falls. Keep the banking prompt out of the shot.
    for (const x of [-3, 0, 3]) spawnEnemy('husk', new Vec3(x, 0, -14), { wave: 1 });
  }
}
