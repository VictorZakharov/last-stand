// ?at=voices starts the experiment at Odo's counter. Keep it on for subsequent conversations.
import { articulate, playVoice } from '../audio/speech';
import { audioContext } from '../core/audio';
import { faceCamera, settleCamera } from '../core/renderer';
import { Vec3 } from '../engine/api/index.ts';
import { enterRoom, roomHere } from '../game/rooms';
import { villageObject } from '../game/village';
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';
import { openTalk, talkVoice } from '../ui/screens/talk/talk';
import { villageVoice } from './villageVoice';

function say(voice: ReturnType<typeof villageVoice>, id: string, words: string): boolean {
  const who = id === 'shopCounter' ? 'odo' : id === 'keeper' ? 'bertram' : id === 'scholar' ? 'scholar' : null;
  const ctx = audioContext();
  if (!who || !ctx || !words.trim()) return false;
  const line = voice.say(who, words);
  if (!line) return false;
  playVoice(who, 'talk', {
    url: 'village-voice:' + who,
    prepared: line.samples.then(pcm => {
      if (!pcm?.length) throw new Error('Voice unavailable or superseded');
      const buffer = ctx.createBuffer(1, pcm.length, line.rate);
      buffer.getChannelData(0).set(pcm);
      return buffer;
    }),
    pose: b => articulate(b, (_, energy) => ({ open: energy, round: 0, smile: 0, brow: 0 })),
  });
  return true;
}

export function startVoicesLink(): void {
  const query = new URLSearchParams(location.search);
  if (query.get('at') !== 'voices' || query.has('room')) return;
  const voice = villageVoice(query.get('model') === 'v3' ? 'v3' : 'v4');
  talkVoice.preview = (id, words) => say(voice, id, words);
  const enter = (): void => {
    if (G.mode !== 'menu' || roomHere() || G.players.length > 1) return;
    if (heroSelectOpen() || G.arena.hallShown) {
      requestAnimationFrame(enter);
      return;
    }
    enterRoom('merchant');
    const until = performance.now() + 30000;
    const visit = (): void => {
      if (G.mode !== 'menu' || G.players.length > 1) return;
      if (!roomHere() && performance.now() < until) {
        requestAnimationFrame(visit);
        return;
      }
      if (roomHere() !== 'merchant') return;
      const counter = villageObject('shopCounter')!;
      const [x, z] = counter.stand;
      const facing = Math.atan2(counter.at[0] - x, counter.at[1] - z);
      G.player.place(new Vec3(x, G.player.pos.y, z), facing);
      faceCamera(facing);
      settleCamera(G.player.pos);
      openTalk('shopCounter');
    };
    requestAnimationFrame(visit);
  };
  void loadingLeft.then(enter);
}
