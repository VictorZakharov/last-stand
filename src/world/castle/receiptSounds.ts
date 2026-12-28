// Rustle the waybill at the transfer of its weight. Use the existing
// recorded paper and acknowledgement clips on the game's effects bus.
import flip from '../../audio/sfx/sfx-wordwatch-flip.mp3?url&no-inline';
import { audioContext, guard, playClip, volumeSettings } from '../../core/audio';
import { Clip } from '../../core/clips';
import { NODS, SHAKES } from '../../core/sounds/emotes';
import { G } from '../../state';
import { receiptCue } from './inspection';

const sheet = new Clip(flip);
const clips = { paper: sheet, nod: NODS[0], shake: SHAKES[0] };
const play = guard((clip: Clip, gain: number) => {
  if (clip.buffer) playClip(clip.buffer, { gain, wet: 0.035, combat: true });
}, 'detail');

/** No cues on a seek, camera redraw or return to a different shipment. */
export function receiptSounds() {
  let last = -Infinity;
  return (time: number, rejected: boolean, clerk: { x: number; z: number }) => {
    const cue = receiptCue(last, time, rejected);
    last = time;
    if (time < 49 || time > 313 || audioContext()?.state !== 'running') return;
    const d = Math.hypot(G.player.pos.x - clerk.x, G.player.pos.z - clerk.z);
    if (d > 8) return;
    const { master, effects } = volumeSettings();
    if (!master || !effects) return;
    const voice = rejected ? clips.shake : clips.nod;
    if (!sheet.buffer) void sheet.want();
    if (!voice.buffer) void voice.want();
    if (!cue) return;
    const level = Math.min(1, (8 - d) / 6);
    play(clips[cue], level * level * (cue === 'nod' ? 0.055 : cue === 'shake' ? 0.16 : 0.21));
  };
}
