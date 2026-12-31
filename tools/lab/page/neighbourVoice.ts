// Live takes for lab neighbours. Capture the renderer and the game's effects on one clock.
import { dialogueReader } from '../../../src/audio/dialogueReader';
import { deliveryLine, orderPlaced } from '../../../src/audio/odo';
import { hush, speechPose } from '../../../src/audio/speech';
import { streetClip } from '../../../src/audio/streetClip';
import { effectsOutput } from '../../../src/core/audio';
import { stageCamera } from '../../../src/core/renderer';
import type { Neighbour } from '../../../src/game/social';
import { villageObject } from '../../../src/game/village';
import { goInto, standAt } from './decorStand';
import { realWait, type Lab } from './lab';
import { builtRoom } from './roomFrame';
import { Vec3 } from './sceneApi';
import { undrawn } from './unposed';
import { toVillage } from './village';
import { recordWalk } from './walkClip';

interface Answer {
  channel: 'shop' | 'street';
  id: string;
  female: boolean;
  ask(): Promise<void>;
  caption(): string;
  jaw(): number;
}

async function take(lab: Lab, answer: Answer, canary: boolean) {
  const { channel, id, female } = answer;
  const requests = new Set<string>();
  const fetch = window.fetch;
  window.fetch = (url, init) => {
    requests.add(String(url));
    return fetch(url, init);
  };
  try {
    return await recordWalk(lab, effectsOutput(), async () => {
      lab.drawing = true;
      await lab.step(8);
    }, async () => {
      const clock = window.__labClock;
      const start = clock.realNow();
      let previous = start, asked = false, ended = 0, jaw = 0, heard = 0, text = '';
      while (!ended || clock.realNow() - ended < 720) {
        const now = clock.realNow();
        if (now - start > 12000) throw Error(id + ' did not finish ' + answer.caption());
        clock.frame = Math.min(50, Math.max(1, now - previous));
        previous = now;
        if (!asked && now - start >= 550) {
          asked = true;
          await answer.ask();
        }
        await lab.step(1);
        if (asked && dialogueReader.active(channel)) {
          text = answer.caption();
          heard = Math.max(heard, dialogueReader.progress(channel, 0));
          jaw = Math.max(jaw, answer.jaw());
          if (canary && heard > 0.25) dialogueReader.stop(channel);
        } else if (asked && !ended && (text || now - start > 2500)) ended = now;
        await realWait(Math.max(1, 1000 / 30 - (clock.realNow() - now)));
      }
      const problems: string[] = [];
      const clip = streetClip(id, female, text);
      const url = clip && [clip.url, clip.fallback].find(path => requests.has(path));
      if (!url) problems.push('Missing recording for ' + (text || answer.caption()));
      if (heard < 0.9 || jaw < 0.06) problems.push('Interrupted or silent answer');
      return { text: id + ' — ' + text + ' (' + url?.split('/').pop() + ')', problems };
    });
  } finally {
    window.fetch = fetch;
  }
}

/** Record a reply to the actual question after the greeting ends. */
export async function workVoice(lab: Lab, actor: Neighbour, canary: boolean) {
  const work = document.querySelector<HTMLButtonElement>('#neighbour-work')!;
  const clock = window.__labClock;
  const start = clock.realNow();
  // Leave the browser free to finish the greeting. Drawing the whole castle
  // here can take longer than the watchdog before even the first reply.
  await undrawn(async () => {
    while (work.disabled && actor.cue?.prompted && clock.realNow() - start < 15000) {
      await lab.step(6);
      await realWait(60);
    }
  });
  if (!actor.cue?.prompted) throw Error('Lost conversation with ' + actor.id);
  if (work.disabled) throw Error('Greeting never finished for ' + actor.id + ' after ' + actor.cue.elapsed + ' s');
  return take(lab, {
    channel: 'street', id: actor.id, female: !!actor.female,
    ask: () => lab.clickOn(work),
    caption: () => document.querySelector('#neighbour-choices span')!.textContent!.split(' — ').slice(1).join(' — '),
    jaw: () => actor.cue?.open ?? 0,
  }, canary);
}

/** Review the in-world greeting for a furniture purchase with a pending order. */
export async function orderVoice(lab: Lab, canary: boolean) {
  await toVillage(lab);
  await goInto(lab, 'merchant');
  hush();
  const [x, z] = villageObject('shopCounter')!.stand;
  await standAt(lab, x, z, Math.PI, 'third');
  const odo = builtRoom('merchant').odo!()!;
  // A furniture purchase takes longer than walking up to the counter. Give Odo
  // time to put his work down, face the customer and finish his welcome.
  await undrawn(() => lab.step(300));
  await lab.step(2);
  const look = odo.joints.head.getWorldPosition(new Vec3());
  look.y -= 0.28;
  const pos = look.clone().add(new Vec3(0.97, 0.33, 1.82));
  stageCamera({ pos, look, fov: 42, glide: Infinity }, true);
  try {
    return await take(lab, {
      channel: 'shop', id: 'shopCounter', female: false,
      ask: async () => orderPlaced(true, () => true),
      caption: () => deliveryLine(true),
      jaw: () => speechPose('odo').open,
    }, canary);
  } finally {
    stageCamera(null, true);
  }
}
