// The page of `lab chessset`: the set its address names (`?set=odo`) stood in it, a view a number key, turned by
// dragging and brought nearer by the wheel; or, with `?driven`, left for the command to stand and draw.
import { Vec3 } from '../sceneApi';
import { SETS, type SetName, shotOf, stage, VIEWS } from './stage';

const asked = new URLSearchParams(location.search);
const container = document.querySelector<HTMLElement>('#stage')!;
if (asked.has('driven'))
  Object.assign(window, { __stageChess: (set: SetName, fen?: string) => stage(container, set, fen) });
else void look();

async function look(): Promise<void> {
  const set = asked.get('set') ?? 'tavern';
  if (!(set in SETS)) throw new Error(`no set ${set}: ${Object.keys(SETS).join(', ')}`);
  const { draw } = await stage(container, set as SetName, asked.get('fen') ?? undefined);
  let shot = shotOf('seat'), stale = true;
  addEventListener('keydown', ({ key }) => {
    const view = VIEWS[Number(key) - 1];
    if (view) {
      shot = shotOf(view);
      stale = true;
    }
  });
  addEventListener('pointermove', (event) => {
    if (!event.buttons) return;
    const off = shot.pos.clone().sub(shot.look), far = off.length();
    const yaw = Math.atan2(off.z, off.x) + event.movementX * 0.006;
    const pitch = Math.max(0.03, Math.min(1.55, Math.asin(off.y / far) + event.movementY * 0.006));
    off.copy(new Vec3(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)));
    shot = { ...shot, pos: off.multiplyScalar(far).add(shot.look) };
    stale = true;
  });
  addEventListener('wheel', ({ deltaY }) => {
    shot = { ...shot, fov: Math.max(4, Math.min(80, shot.fov * Math.exp(deltaY * 0.001))) };
    stale = true;
  }, { passive: true });
  addEventListener('resize', () => { stale = true; });
  for (;;) {
    if (stale) {
      stale = false;
      await draw(shot);
    } else await new Promise(requestAnimationFrame);
  }
}
