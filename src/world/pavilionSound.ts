import { type ClipPlaying } from '../core/audio';
import { doveCalls, DOVE_CLIPS, DOVE_CUES } from '../core/sounds/dove';
import { birds, cycles, songTimes, type Bird } from '../core/sounds/birds';
import { Vec3, type Node } from '../engine/api/index.ts';
import { on } from '../events';
import { G } from '../state';
import { DOVE_CYCLE } from './joineryDove';

export function pavilionSound(owner: Node, id: Bird | 'aviary') {
  const point = new Vec3();
  let playing: ClipPlaying | null = null;
  let ready = false;
  function hush() {
    playing?.end(.08);
    playing = null;
  }
  on('roomShown', room => { if (room !== 'home' && room !== 'records') hush(); });
  const cues = Object.keys(DOVE_CUES) as (keyof typeof DOVE_CUES)[];
  return (age: number, dt: number) => {
    if (!owner.visible || G.mode !== 'menu') return hush();
    owner.getWorldPosition(point);
    const p = G.player.pos;
    const near = Math.min(1, (7 - Math.hypot(point.x - p.x, point.z - p.z, point.y - p.y)) / 5);
    if (near <= 0) return hush();
    if (id !== 'aviary') {
      const phase = age % cycles[id];
      if (phase >= songTimes[id] && phase - dt < songTimes[id]) playing = birds[id](near * near);
      return;
    }
    if (!ready) {
      ready = true;
      for (const clip of Object.values(DOVE_CLIPS)) void clip.want();
    }
    const phase = age % DOVE_CYCLE;
    for (const cue of cues) {
      if (phase >= DOVE_CUES[cue] && phase - dt < DOVE_CUES[cue]) {
        playing = doveCalls[cue](near * near);
      }
    }
  };
}
