import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WagonCues } from '../page/wagonTrack.ts';

test('the wagon film drops skipped sounds and keeps simultaneous triggers on the captured frame', () => {
  const cues = new WagonCues(), heard = [];
  for (const [at, name] of [[220, 'forest'], [880, 'bird'], [984, 'clop'], [1000, 'wash']]) {
    cues.hear(at, name, () => heard.push(name));
  }
  cues.frame(1000, 0);
  cues.frame(1033, 1);
  cues.hear(1050, 'reward', () => heard.push('reward'));
  cues.frame(1100, 2);
  assert.deepEqual([...cues.shots.keys()], [0, 2]);
  for (const sounds of cues.shots.values()) for (const cue of sounds) cue.play();
  assert.deepEqual(heard, ['clop', 'wash', 'reward']);
});
