// lab talk --voices and --greetings: compare levels at work or record a whole rotation of chess invitations.
import { Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { PLAYERS, type Villager } from '../../../src/chess/villagers';
import { addressing, hush, playVoice, speaking, speechPose } from '../../../src/audio/speech';
import { recording as odo } from '../../../src/audio/odo/poses';
import { recording as bertram } from '../../../src/audio/bertram/poses';
import { recording as hollis } from '../../../src/audio/hollis';
import { effectsOutput } from '../../../src/core/audio';
import { faceCamera, render } from '../../../src/core/renderer';
import { enterRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { requestGame, finishVisit } from '../../../src/ui/screens/chess/visit';
import { visiting } from '../../../src/world/chessVisit';
import { chessSpot } from '../../../src/world/chessTable';
import { stand } from './houses';
import { builtRoom } from './roomFrame';
import { realWait, type Lab, type Report } from './lab';
import { toVillage } from './village';
import { recordWalk } from './walkClip';

/** Compare voice levels or record the selected villager’s greetings. */
export async function voiceClips(
  lab: Lab,
  { id, greetings }: { id: Villager; greetings: boolean }
): Promise<Report & { clips: Record<string, string> }> {
  await toVillage(lab);
  await lab.useView('third');
  const { home, speaker } = PLAYERS[id];
  enterRoom(home);
  await lab.until(() => G.arena.room === home, 600, home + ' never opened');
  hush();
  const room = builtRoom(home);
  const actor = id === 'odo' ? room.odo!()! : id === 'bertram' ? room.keeper!()! : room.folk!()!;
  const who = id === 'hollis' ? 'scholar' : id;
  const head = 'joints' in actor ? actor.joints.head : actor.head;
  const here = () => actor.root.getWorldPosition(new Vec3());
  const range = () => {
    const p = here();
    return Math.hypot(p.x - G.player.pos.x, p.z - G.player.pos.z);
  };
  const clips: Record<string, string> = {}, lines: string[] = [], problems: string[] = [];
  const door = villageObject(home + 'Out')!;
  const far: [number, number] = id === 'hollis' ? [2, 2.1] : id === 'bertram' ? [-1.8, 1.2] : [0, door.at[1] - 1.65];
  await stand(lab, far, Math.PI);
  if (id === 'odo') {
    const life = room.odo!()!.life;
    life.force('write');
    await lab.until(() => life.doing.quill && life.walker.arrived, 1800, 'Odo never started his ledger');
  } else if (id === 'bertram') {
    const bar = room.tavern!();
    bar.setTask('wipeBar');
    await lab.until(() => bar.doing().step === 'wipe bar', 1800, 'Bertram never wiped the bar');
  } else {
    room.rounds!()!.hold = true;
  }
  const recording = { odo, bertram, hollis }[id];
  const line = recording('leave3');
  const clock = window.__labClock;
  const aim = new Vec3(), lens = new Vec3();
  let distance = 0;

  async function take(kind: 'far' | 'near' | 'board'): Promise<string> {
    const walking = kind === 'board';
    const result = await recordWalk(lab, effectsOutput(), async () => {
      await lab.useView(walking ? 'third' : 'first');
      if (kind === 'near') {
        const at = villageObject(speaker)!.stand, p = here();
        await stand(lab, at, Math.atan2(p.x - at[0], p.z - at[1]));
      }
      if (walking) {
        await stand(lab, villageObject(id === 'bertram' ? 'chessTable' : home + 'Chess')!.stand, 0);
        hush();
        requestGame(id);
        const seat = chessSpot('b')!;
        await lab.until(() => {
          if (!visiting() || visiting()?.returning) throw new Error(id + ' missed the invitation');
          const p = here();
          return Math.hypot(p.x - seat.fx, p.z - seat.fz) < 3.65;
        }, 2400, id + ' never approached the board');
      }
      const p = here();
      if (walking) {
        const way = G.player.pos.clone().sub(p).setY(0).normalize();
        lens.copy(p).addScaledVector(way, 4.3).add(new Vec3(way.z * 1.55, 1.65, -way.x * 1.55));
      } else {
        // Show the distance the listener actually hears. Frame the speaker on opposite
        // sides of the first-person view so a centred mono mix is easy to spot.
        const delta = p.sub(G.player.pos);
        faceCamera(Math.atan2(delta.x, delta.z) + (kind === 'far' ? -0.4 : 0.4));
        await lab.step(2);
      }
      if (walking) aim.copy(p).y += 1.36;
      lab.drawing = false;
    }, async () => {
      const start = clock.realNow(), elapsed = () => (clock.realNow() - start) / 1000;
      let previous = start, began = -1, ended = -1, asked = false, mouth = 0, moved = 0;
      const origin = new Vec3();
      while (ended < 0 || elapsed() < ended + (greetings ? 0.48 : 0.95)) {
        if (elapsed() > 13) throw new Error(id + ' ' + kind + ' missed voice, visit ' + visiting()?.elapsed);
        const now = clock.realNow();
        clock.frame = Math.min(50, Math.max(1, now - previous));
        previous = now;
        if (!walking && !asked && elapsed() >= 0.95) {
          playVoice(who, 'farewell', line);
          asked = true;
        }
        await lab.step(1);
        if (addressing(who) && (!walking || speaking('approach'))) {
          if (began < 0) {
            began = elapsed();
            origin.copy(here());
            if (walking) {
              const seat = chessSpot('b')!;
              const remaining = Math.hypot(origin.x - seat.fx, origin.z - seat.fz);
              if (remaining > 2.5 || visiting()?.seated) problems.push(id + ': spoke outside final approach');
              lines.push('chair entry ' + remaining.toFixed(2) + ' m away');
            }
            if (kind === 'far') distance = range();
            if (kind === 'near' && range() > distance - 1) problems.push(id + ': range did not change');
            lines.push(kind + ' at ' + range().toFixed(2) + ' m, voice at ' + began.toFixed(2) + ' s');
          }
          mouth = Math.max(mouth, speechPose(who).open);
          moved = Math.max(moved, here().distanceTo(origin));
        } else if (began >= 0 && ended < 0) ended = elapsed();
        if (walking) {
          const at = head.getWorldPosition(new Vec3());
          // Hollis passes close to the lens. Keep his eyes in frame through longer greetings.
          const close = Math.max(0, Math.min(1, 2.1 - lens.distanceTo(at)));
          aim.lerp(at.setY(at.y - (0.25 - close * 0.18)), 0.13);
          const cam = G.camera;
          cam.position.copy(lens);
          cam.fov = 42 + 16 * close;
          cam.near = 0.05;
          cam.updateProjectionMatrix();
          cam.lookAt(aim);
          cam.updateMatrixWorld();
          room.cutAway(lens);
        }
        lab.drawing = true;
        render();
        lab.drawing = false;
        await realWait(Math.max(1, 1000 / 30 - (clock.realNow() - now)));
      }
      if (mouth < 0.1 || (walking && moved < 0.1)) problems.push(id + ': missing speech or walk during ' + kind);
      lines.push(kind + ' ended ' + ended.toFixed(2) + ' s, moved ' + moved.toFixed(2) + ' m, jaw ' + mouth.toFixed(2));
      return { text: '', problems: [] };
    });
    return result.clip;
  }

  if (!greetings) {
    clips[id + '-far'] = await take('far');
    clips[id + '-near'] = await take('near');
    clips[id + '-board'] = await take('board');
    finishVisit();
  } else {
    // Observe the game's real draws. Never choose a line or replace the voice on the recording.
    const names = ['arrive1', 'arrive2', 'arrive3'] as const;
    const byUrl = new Map(names.map(name => [recording(name).url, name]));
    const fetch = window.fetch;
    const heard: string[] = [];
    window.fetch = (url, init) => {
      const name = byUrl.get(String(url));
      if (name) heard.push(name);
      return fetch(url, init);
    };
    try {
      for (let i = 0; i < names.length; i++) {
        if (i) await lab.until(() => !visiting() && !G.player.sitting.under, 2400, id + ' never returned to work');
        const clip = await take('board');
        finishVisit();
        if (heard.length !== i + 1 || new Set(heard).size !== heard.length) {
          throw new Error(id + ': expected one distinct greeting per approach, got ' + heard.join(', '));
        }
        lines.push('invitation ' + (i + 1) + ': ' + heard[i]);
        clips[id + '-' + heard[i]] = clip;
      }
    } finally {
      window.fetch = fetch;
    }
  }
  return { clips, text: lines.join('\n'), problems };
}
