import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { lineName } from '../../../src/audio/castle/line.ts';
import { LINES } from '../../../src/data/castleLines.ts';
import { driverReplies } from '../../../src/data/driverTalk.ts';
import { dilemmas, lostButton } from '../../../src/data/neighbourDilemmas.ts';
import { greetings } from '../../../src/data/neighbourGreetings.ts';
import { postAnswers } from '../../../src/data/neighbourJobs.ts';
import { news } from '../../../src/data/neighbourNews.ts';
import { streetStories } from '../../../src/data/streetStories.ts';
import { main } from '../cli.ts';
import { fromGame } from '../cast.ts';
import { recordingScript } from '../lines.ts';
import { folderOf, scriptOf } from '../script.ts';

const { rows, speakers } = await recordingScript();
const has = (id: string, text: string) => rows.some(row => row.id === id && row.text === text);

test('the recording list preserves identities and has one reading per actor and caption', () => {
  assert.equal(new Set(rows.map(row => row.id + '\n' + row.text)).size, rows.length);
  assert.equal(speakers.reduce((total, actor) => total + actor.lines, 0), rows.length);
  assert.ok(rows.every(row => row.id && row.role && row.text && !/[{}]/.test(row.text)));
  assert.ok(rows.some(row => row.role === 'archer'));
  assert.ok(rows.some(row => row.id === 'village:alys' && row.female));
  assert.ok(rows.some(row => row.id === 'castle:smith:0' && row.female));
  assert.ok(rows.some(row => row.id === 'castleCellars:porter:1'));
  assert.ok(rows.some(row => row.id === 'castleHigh:guard:1'));
});

test('the immediate return, later concern and special driver answers reach the right people', () => {
  assert.ok(has('village:west', greetings['village:west'][3]));
  assert.ok(has('village:east', lostButton.answers[1].recall));
  assert.ok(has('wagon:elder', dilemmas.woodcutter.ask));
  const iron = driverReplies['castle:rowan:athol'].work[0];
  assert.ok(has('castle:rowan:athol', iron));
  assert.ok(!has('castle:rowan:rowan', iron));
});

test('shared exchanges include replies, tails and follow-ups and exclude the player prompt', () => {
  const cuttings = streetStories.find(story => story.id === 'cuttings')!;
  const first = 'village:alys';
  const second = 'village:edwin';
  assert.ok(has(first, cuttings.ask));
  assert.ok(!has(second, cuttings.ask));
  for (const [answer, tail] of cuttings.answers) {
    assert.ok(has(second, answer));
    if (tail) assert.ok(has(first, tail));
  }
  assert.ok(has(first, cuttings.follow[1]));
  assert.ok(has(second, cuttings.follow[2]));
  assert.ok(!rows.some(row => row.text === cuttings.follow[0]));
  assert.ok(has('village:west', news['village:west'].options[0].ask));
});

test('castle cards include new advice and omit matching recordings', () => {
  for (const [role, { first, again, asked }] of Object.entries(LINES)) {
    for (const text of [first, again, ...asked.map(([, answer]) => answer)]) {
      const recorded = existsSync(join(folderOf('castle'), lineName(role, text) + '.mp3'));
      assert.equal(has(role, text), !recorded);
    }
    assert.ok(has(role, dilemmas[role].ask));
  }
});

test('Odo has distinct curio, furniture and imminent delivery lines and one wagon invitation', () => {
  const counter = rows.filter(row => row.id === 'shopCounter');
  assert.equal(counter.filter(row => row.kind === 'order').length, 5);
  assert.equal(counter.filter(row => row.kind === 'wagon').length, 1);
  const offer = counter.find(row => row.kind === 'wagon')!;
  const timed = scriptOf('odo').find(line => line.id === 'wagon');
  assert.equal(timed?.path, join(folderOf('odo'), '../street', lineName('odo', offer.text) + '.webm'));
  assert.ok(counter.every(row => row.role === 'odo'));
});

test('every guard can play all four topics, both handovers and their next-visit replies', async () => {
  const { streetClip } = await fromGame<typeof import('../../../src/audio/streetClip.ts')>('audio/streetClip');
  const { ask, answers } = dilemmas.guard;
  const guards = new Map(rows.filter(r => r.role === 'guard').map(r => [r.id, r.female]));
  assert.ok(guards.size >= 28);
  for (const [id, female] of guards) {
    const { work, advice, reply, thanks } = postAnswers(id, 'guard');
    const lines = [...work, ...advice, ...reply, ...thanks, ask, ...answers.flatMap(a => [a.reply, a.recall])];
    assert.equal(new Set(lines).size, 25);
    assert.equal(work.some(s => s.includes('bridge')), id === 'castle:guard:bridge');
    assert.equal(work.some(s => s.includes('hinges')), id === 'castleKeep:guard:hall');
    for (const text of lines) {
      assert.ok(has(id, text), id + ' missing from script: ' + text);
      const clip = streetClip(id, female, text);
      assert.ok(clip, id + ' missing recording: ' + text);
      const stem = lineName('guard', text);
      assert.ok(clip.url.includes(stem + '.webm'), id + ' wrong voice: ' + text);
      assert.ok(clip.fallback.includes(stem + '.mp3'), id + ' wrong fallback: ' + text);
    }
  }
});

test('every actor has recorded dialogue and every packaged take has a matching caption', async () => {
  const { streetClip } = await fromGame<typeof import('../../../src/audio/streetClip.ts')>('audio/streetClip');
  const actors = new Set(speakers.map(actor => actor.id));
  const folder = new URL('../../../src/audio/street/', import.meta.url);
  const unused = new Set(readdirSync(folder).filter(file => /\.(mp3|webm)$/.test(file)));
  for (const row of rows) {
    const clip = streetClip(row.id, row.female, row.text);
    if (!clip) continue;
    actors.delete(row.id);
    for (const url of [clip.url, clip.fallback]) unused.delete(url.split('?')[0].split('/').pop()!);
  }
  assert.deepEqual([...actors], []);
  assert.deepEqual([...unused], []);
  assert.equal(streetClip('shopCounter', false, 'No such caption.'), undefined);
});

test('the CLI rejects extra output paths before writing', async () => {
  await assert.rejects(main(['script', 'one', 'two']), /lips script/);
});
