// Bertram introduces himself and the three brews. The cutaways show the actual serving models.
// His rounds continue even when another player has called him away from the bar.
import { stageCamera, type Shot } from '../../../core/renderer';
import { bertramVoice } from '../../../audio/bertramVoice';
import { WELCOME_PART } from '../../../audio/bertramSpeech';
import { createKit } from '../../../core/materials';
import { buildMug, MUG, setMugBrew, setMugFill } from '../../../entities/models/flask';
import { eyesOf } from '../../../entities/models/readPose';
import { disposeGeometries } from '../../../entities/models/rig';
import { BAR, BREW_IDS, KEEPER_HEAD_SIZE, KEEPER_SPOT, KEEPER_WELCOME } from '../../../data/tavern';
import { Vec3 } from '../../../engine/api/index.ts';
import { G } from '../../../state';
import { clamp, smooth } from '../../../util';
import { holdToSkip } from '../../holdToSkip';

/** the narrowest screen (width over height) his greeting is framed for as it stands: on a narrower one, a phone held
 *  upright, the lens widens so his whole head keeps its room to the sides (a third of it was off a phone's) */
export const GREETING_WIDE = { least: 0.92 };

const { lines, end } = KEEPER_WELCOME;
const ease = (t: number, from: number, to: number): number => smooth(clamp((t - from) / (to - from), 0, 1));

/** Start only inside the built tavern. The caller owns the talk and can end the shot on any way out. */
export function welcomeKeeper(caption: HTMLElement) {
  const room = G.arena.rooms?.tavern;
  const keeper = room?.keeper?.();
  if (!room || !keeper || G.arena.room !== 'tavern') return null;
  const hero = G.player, idle = hero.idle, shown = hero.obj.visible;
  // The guest stays planted through the shot. Take their eyeline before hiding the model.
  const eyes = hero.model.joints ? eyesOf(hero.model.joints.head) : [];
  const guest = new Vec3();
  for (const eye of eyes) guest.add(eye.getWorldPosition(new Vec3()));
  if (eyes.length) guest.divideScalar(eyes.length);
  else guest.copy(hero.pos).setY(hero.pos.y + hero.model.height * 0.9);
  hero.show(false);
  hero.idle = true;
  hero.vel.set(0, 0, 0);
  hero.walkTo = null;
  const gaze = { at: guest.clone(), nod: 0 };
  const speech = keeper.beginWelcome(gaze);
  const voice = bertramVoice();
  const started = G.time;
  const skip = holdToSkip();
  let lastHold = started;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const world = (x: number, y: number, z: number): Vec3 => room.group.localToWorld(new Vec3(x, y, z));
  const atBar = world(KEEPER_SPOT.x, 0, KEEPER_SPOT.z);
  // Only on screen for the insert. These never join the ledger or take a customer's order.
  const kit = createKit(0xffc27a);
  const samples = BREW_IDS.map((brew, index) => {
    const mug = buildMug(kit);
    setMugBrew(mug, brew);
    setMugFill(mug, 1);
    mug.position.set(BAR.x - 0.24, BAR.top + MUG.foot, -1.2 + index * 0.2);
    mug.visible = false;
    room.group.add(mug);
    return mug;
  });
  const counter = world(BAR.x, BAR.top, -1);
  const brews = samples.map(mug => room.group.localToWorld(mug.position.clone()));
  const slide = new Vec3();
  const lens = new Vec3(-0.48, 0.21, 0.042);
  // Keep the lens beside the guest, clear of the line between their faces even on the push in.
  const side = hero.pos.z > atBar.z ? -1 : 1;
  const wide = world(2.54, 1.53, KEEPER_SPOT.z + side * 0.86);
  const close = world(3.46, 1.65, KEEPER_SPOT.z + side * 0.46);
  const across = world(3.04, 1.58, KEEPER_SPOT.z + side * 0.78);
  const middle = world(0, 1.85, 0.7);
  const here = new Vec3();
  const shot: Shot = { pos: new Vec3(), look: new Vec3(), fov: 42 };
  let line = -1, insert = false;

  return {
    skip,
    done(): boolean {
      const t = voice.time(G.time - started);
      const dt = Math.min(0.1, Math.max(0, G.time - lastHold));
      lastHold = G.time;
      if (t >= end || skip.update(dt)) return true;
      const first = line < 0;
      while (line + 1 < lines.length && t >= lines[line + 1].at) caption.textContent = lines[++line].words;
      speech.pose(WELCOME_PART.pose(t), WELCOME_PART.mood(t));

      keeper.root.getWorldPosition(here);
      const near = 1 - ease(here.distanceTo(atBar), 0.15, 2.3);
      const drinks = t >= 8.35 && t < 14.84;
      const cut = drinks !== insert;
      if (cut) for (const mug of samples) mug.visible = drinks;
      insert = drinks;
      shot.glide = drinks ? 9 : 3;
      if (drinks) {
        // Move along the three samples in order. A wider still shows all three with reduced motion.
        slide.lerpVectors(brews[0], brews[1], still ? 1 : ease(t, 9.84, 10.86));
        if (!still) slide.lerp(brews[2], ease(t, 11.82, 12.88));
        shot.look.copy(slide);
        shot.look.y -= 0.024;
        shot.pos.copy(slide).add(lens);
        const aspect = innerWidth / innerHeight;
        shot.fov = still ? Math.max(45, 360 / Math.PI * Math.atan(0.55 / aspect)) : Math.max(29, 16 / aspect);
      } else {
        const last = t >= 14.84;
        const push = still ? 0.55 : last ? ease(t, 15.75, 19.88) : ease(t, 0.1, 5.9);
        shot.pos.lerpVectors(last ? across : wide, close, push);
        shot.pos.lerp(middle, 1 - near);
        shot.look.copy(here);
        shot.look.y += (last ? 1.5 : 1.4) + push * ((last ? 0.075 : 0.175) + KEEPER_HEAD_SIZE.higher);
        const lens = 42 - near * (last ? 7 + push * 5 : push * 10);
        // (as much wider as his head is larger once the lens is close, so it keeps its room to the edges)
        const wider = Math.max(1, GREETING_WIDE.least * innerHeight / innerWidth)
          * (1 + (KEEPER_HEAD_SIZE.times - 1) * push);
        shot.fov = 360 / Math.PI * Math.atan(Math.tan(lens * Math.PI / 360) * wider);
      }
      if (first || cut) stageCamera(shot, true);

      // Meet the viewer on the greeting and the last line. Return to the guest between
      // phrases so his eyes don't track the camera throughout the push in.
      const contact = ease(t, 0.22, 0.57) - ease(t, 1.72, 2.13)
        + ease(t, 2.35, 2.78) - ease(t, 3.95, 4.46)
        + ease(t, 17.94, 18.45) - ease(t, 20.46, 21.05);
      const down = 1 - ease(t, 0.03, 0.54) + ease(t, 7.27, 8.2) - ease(t, 15.22, 15.87)
        + 0.6 * (ease(t, 16.45, 17.27) - ease(t, 17.46, 18.03));
      gaze.at.lerpVectors(guest, G.camera.position, contact).lerp(counter, down);
      // Lift his chin out of the working posture as he meets the viewer.
      gaze.nod = -0.13 * contact + 0.11 * (ease(t, 1.02, 1.34) - ease(t, 1.34, 1.85))
        + 0.09 * (ease(t, 19.38, 19.72) - ease(t, 19.72, 20.39));
      return false;
    },
    end(): void {
      skip.close();
      voice.stop();
      speech.stop();
      for (const mug of samples) {
        room.group.remove(mug);
        disposeGeometries(mug);
      }
      kit.dispose();
      stageCamera(null, true);
      hero.show(shown);
      hero.idle = idle;
    },
  };
}
