// Normal-speed tavern review clips. A fixed camera keeps the resting arm and the bench in view
// while the keeper turns. Sample game time, independent of how long each WebGPU read takes.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { PLACES } from '../../../src/data/tavern';
import { G } from '../../../src/state';
import { MUG_AT } from './keeperCarry';
import { withHeroAtBar } from './keeperWipe';
import { START } from './keeperHops';
import { framesUntil } from './keeperKit';

const RATE = 60, EVERY = 2;
interface Film extends Report { frames: string[]; fps: number }

/** Record the keeper at normal speed from a fixed tavern camera. */
export async function keeperFilm(
  lab: Lab,
  tv: TavernKeeper,
  keeper: Keeper,
  action: 'barWipe' | 'carry' | 'turn'
): Promise<Film> {
  const frames: string[] = [],
    fps = RATE / EVERY;
  const room = keeper.root.parent!,
    wipe = action === 'barWipe';
  const at = room.localToWorld(
    wipe ? new Vec3(PLACES.tap.x - 0.24, 1.24, PLACES.tap.z) : new Vec3(MUG_AT.x + 0.78, 0.85, MUG_AT.z + 0.08)
  );
  const result = (problem?: string): Film => ({
    text: `${action}: ${frames.length} frames at ${fps} fps (${(frames.length / fps).toFixed(2)} s)`,
    problems: problem ? [problem] : [], frames, fps,
  });
  function record() {
    const facing = G.player.facing, visible = lab.model.root.visible;
    try {
      lab.model.root.visible = false;
      const turn = action === 'turn';
      G.player.facing = turn ? 0.48 : PLACES.tap.facing + (wipe ? -0.6 : 0.13);
      if (turn) keeper.root.getWorldPosition(at).setY(0.97);
      const [shot] = lab.drawn([turn ? 'right' : wipe ? 'leftHigh' : 'rightHigh'], {
        at,
        distance: turn ? 4.3 : wipe ? 1.78 : 2.32,
      });
      frames.push(shot.canvas.toDataURL('image/jpeg', 0.94).split(',')[1]);
    } finally {
      G.player.facing = facing;
      lab.model.root.visible = visible;
    }
  }

  if (action === 'turn') {
    // Keep both ends of the walk clear of the small table in the foreground.
    const start = { ...START, z: START.z + 0.8 };
    tv.hop(start);
    if (!await framesUntil(lab, () => tv.doing().step === 'hop wait')) return result('Did not reach the open floor');
    const film = async (n: number) => {
      for (let f = 0; f < n; f += EVERY) {
        await lab.step(EVERY);
        record();
      }
    };
    await film(30);
    for (const spot of [{ ...start, facing: -Math.PI }, { ...start, z: start.z - 1.2, facing: -Math.PI / 2 }]) {
      tv.hop(spot);
      for (let f = 0; f < RATE * 4 && tv.doing().step !== 'hop wait'; f += EVERY) await film(EVERY);
      if (tv.doing().step !== 'hop wait') return result('Did not complete the turn');
      await film(30);
    }
    return result();
  }

  if (wipe) return withHeroAtBar(keeper, async () => {
    // Wait for a real pause, then follow a complete spell from rest back to rest.
    let resting = false, begun = false, full = 0, tail = 0, filmed = 0;
    for (let f = 0; f < RATE * 50; f++) {
      await lab.step(1);
      const { step, wiping } = tv.doing();
      if (step === 'attend') {
        if (wiping === 0) resting = true;
        if (resting && wiping > 0) begun = true;
        if (begun && wiping === 1) full++;
        if (begun) tail = wiping === 0 ? tail + 1 : 0;
      }
      if (!begun) continue;
      if (filmed++ % EVERY === 0) record();
      if (tail >= RATE / 2 && full >= 3 * RATE) return result();
      if (filmed >= 10 * RATE) break;
    }
    return result('No complete stationary wipe from rest back to rest');
  });

  const id = tv.mugs.mugs.find((m) => m.place.at === 'shelf')?.id;
  if (id === undefined) return result('No shelf mug for the pickup');
  tv.mugs.move(id, { at: 'table', ...MUG_AT }, { full: 0.03, dirty: true });
  let collecting = false, took = false, walking = 0, filmed = 0;
  for (let f = 0; f < RATE * 50; f++) {
    await lab.step(1);
    const state = tv.doing();
    if (state.step === 'collect') collecting = true;
    if (!collecting && Math.hypot(keeper.root.position.x - MUG_AT.x, keeper.root.position.z - MUG_AT.z) > 1.55)
      continue;
    if (filmed++ % EVERY === 0) record();
    if (collecting && tv.mugs.get(id).place.at === 'keeper') {
      took = true;
      if (state.walking && state.speed > 0.3 && ++walking >= RATE / 2) return result();
    }
    if (filmed >= 9 * RATE) break;
  }
  return result(took ? 'No walk away with the mug' : 'No pickup of the long-table mug');
}
