import assert from 'node:assert/strict';
import test from 'node:test';
import { NeighbourMemory, memories, type Topic } from '../../../src/game/neighbourMemory.ts';
import { jobs } from '../../../src/data/neighbourJobs.ts';
import { driverReplies } from '../../../src/data/driverTalk.ts';
import { MERCHANTS } from '../../../src/world/castle/freightOrigins.ts';
import { dilemmas } from '../../../src/data/neighbourDilemmas.ts';
import { news } from '../../../src/data/neighbourNews.ts';
import { roadReports } from '../../../src/data/roadTalk.ts';
import { streetStories } from '../../../src/data/streetStories.ts';
import { greetingDelay } from '../../../src/game/social.ts';

const noon = { hour: 12, wet: false, showers: false, delivered: false, rescued: false, hunted: false, room: 'castle' };
const roles = Object.keys(jobs);

test('a second dilemma survives reload and cannot rewrite the news about the first', () => {
  const later = new Set<string>();
  for (const id of ['village:west', 'village:east', 'wagon:elder']) {
    const who = { id, role: id === 'wagon:elder' ? 'elder' : 'villager' };
    const profile = {}, book = new NeighbourMemory(profile);
    const first = book.concern(who)!;
    book.prepare(id, b => b.suggest(id, first, 1, 1)).finish();
    assert.equal(book.concern(who), undefined);
    book.prepare(id, b => b.greet(id, noon, 50, false, first)).finish();
    const second = book.concern(who)!;
    later.add(second.ask);
    assert.notEqual(first.ask, second.ask);
    const choice = book.prepare(id, b => b.suggest(id, second, 2, 55));
    assert.equal(book.concern(who), second);
    choice.finish();
    const back = new NeighbourMemory(profile);
    assert.equal(back.knows(id).suggestion, 1);
    assert.equal(back.knows(id).shared, false);
    assert.equal(back.concern(who), undefined);
    const recall = back.prepare(id, b => b.greet(id, noon, 123, false, first));
    assert.equal(recall.words, second.answers[1].recall);
    recall.finish();
    assert.notEqual(new NeighbourMemory(profile).greet(id, noon, 180, false, first), recall.words);
  }
  assert.equal(later.size, 3);
});

test('the four drivers have separate conversations at the receiving bay', () => {
  const book = new NeighbourMemory();
  const lines = new Set<string>(), issues = new Set<string>();
  for (const { name } of MERCHANTS) {
    const id = 'castle:rowan:' + name.toLowerCase();
    assert.match(book.greet(id, noon, 0, false, undefined, 'rowan'), new RegExp(name));
    issues.add((dilemmas[id] ?? dilemmas.rowan).ask);
    for (const topic of ['work', 'advice', 'reply', 'thanks'] as const) {
      const replies = (driverReplies[id] ?? jobs.rowan)[topic];
      assert.equal(replies.length, 5);
      for (let i = 0; i < 5; i++) {
        const line = book.answer(id, topic, replies, 12 + i);
        assert.ok(line.length <= 115 && !lines.has(line));
        lines.add(line);
      }
    }
  }
  assert.equal(lines.size, 80);
  assert.equal(issues.size, 4);
});

test('players can tell each neighbour the road news once, and only after it happened', () => {
  const book = new NeighbourMemory();
  const bridge = { id: 'castle:guard:bridge', role: 'guard' };
  const archer = { id: 'castle:archer:4', role: 'archer' };
  const carter = { id: 'wagon:traveller', role: 'traveller' };
  assert.equal(book.roadNews(bridge, false), undefined);
  book.rescued = true;
  assert.equal(book.roadNews(carter, false), undefined, 'do not tell the carter of his own rescue');
  const interrupted = book.roadNews(bridge, false)!;
  assert.match(interrupted.words, /bound his arm/);
  book.hunted = true;
  const again = book.roadNews(bridge, true)!;
  assert.equal(again.words, interrupted.words);
  again.finish();
  const wolf = book.roadNews(bridge, true)!;
  assert.equal(wolf.label, 'Grey wolf');
  assert.notEqual(wolf.words, book.roadNews(carter, false)?.words);
  wolf.finish();
  assert.equal(book.roadNews(bridge, false), undefined);
  const cart = book.roadNews(bridge, true)!;
  assert.equal(cart.label, 'Rowan’s cart');
  cart.finish();
  assert.equal(book.roadNews(bridge, true), undefined);
  assert.equal(book.roadNews(archer, false)?.label, interrupted.label);
  for (const item of Object.values(roadReports)) {
    const words = Object.values(item.replies);
    assert.equal(new Set(words).size, words.length);
    assert.ok(words.every(x => x.length <= 115));
  }
});

test('a busy worker can still tell you what became of your advice', () => {
  const book = new NeighbourMemory(), id = 'castle:guard:bridge';
  book.suggest(id, dilemmas.guard, 1, 0);
  assert.equal(book.greet(id, noon, 47, true, dilemmas.guard), dilemmas.guard.answers[0].recall);
  assert.equal(book.knows(id).recalled, true);
});

test('the people at the square and four guard stations greet a visitor in their own words', () => {
  const ids = ['village:east', 'village:west', 'village:alys', 'village:edwin',
    'castle:guard:bridge', 'castle:guard:receiving', 'castleKeep:guard:hall', 'castleKeep:guard:armoury'];
  for (const busy of [false, true]) {
    const book = new NeighbourMemory();
    const greetings = ids.map(id => book.greet(id, { ...noon, room: id.split(':')[0] }, 0, busy));
    assert.equal(new Set(greetings).size, ids.length);
    for (const [i, id] of ids.entries()) {
      assert.notEqual(book.greet(id, noon, 1, busy), greetings[i]);
      assert.notEqual(book.greet(id, noon, 80, busy), greetings[i]);
    }
  }
});

test('the two minutes for a follow-up start when the last word is heard', () => {
  const book = new NeighbourMemory();
  const a = { id: 'village:west', role: 'villager' }, b = { id: 'village:east', role: 'villager' };
  const scene = book.exchange(a, b, noon, 10)!;
  assert.equal(book.follow(a.id, 15), undefined);
  scene.finish(22);
  assert.ok(book.follow(a.id, 141));
  assert.ok(book.follow(b.id, 141));
  assert.equal(book.follow(a.id, 142), undefined);
  assert.equal(book.follow(b.id, 142), undefined);
});

test('a neighbour can pass advice on to a friend once, never before finishing the whole exchange', () => {
  for (const [key, item] of Object.entries(news)) {
    const id = key.includes(':') ? key : 'castle:' + key + ':1';
    for (const choice of [1, 2] as const) {
      const journal = {}, book = memories(journal);
      const role = key === 'village:alys' ? 'planter' : key === 'village:edwin' ? 'hallKeeper' :
        key.startsWith('village:') ? 'villager' : key.startsWith('castle:') ? key.split(':')[1] : key;
      const who = { id, role };
      const question = dilemmas[key] ?? dilemmas[role];
      const to = item.to[0], listener = { id: to.includes(':') ? to : 'castle:' + to + ':2',
        role: to.startsWith('castle:') ? to.split(':')[1] : to };
      const send = () => book.prepare(id, n => n.suggest(id, question, choice, 1));
      send();
      const story = item.options[choice - 1];
      assert.notEqual(book.exchange(who, listener, noon)?.topic, story.id);
      send().finish();
      assert.notEqual(book.exchange(who, { id: 'new', role: 'cook' }, noon)?.topic, story.id);
      const cutShort = book.exchange(listener, who, noon, 10)!;
      assert.equal(cutShort.topic, story.id);
      assert.equal(cutShort.lines[0].who, who.id);
      assert.equal(cutShort.lines[1].who, listener.id);
      assert.equal(book.follow(listener.id, 12), undefined);
      const saved = JSON.parse(JSON.stringify(journal)), back = memories(saved);
      const secondTry = back.exchange(who, listener, noon, 24)!;
      assert.equal(secondTry.topic, story.id);
      assert.equal(secondTry.finish(), true);
      assert.ok(!secondTry.finish());
      assert.equal(back.follow(who.id, 27)?.words, story.follow[1]);
      assert.equal(back.follow(listener.id, 27)?.words, story.follow[2]);
      const again = memories(JSON.parse(JSON.stringify(saved)));
      assert.notEqual(again.exchange(who, listener, noon, 50)?.topic, story.id);
      assert.equal(again.greet(id, noon, 60, false, question), question.answers[choice - 1].recall);
    }
  }
});

test('every job and both fountain speakers offer distinct and readable options', () => {
  const drivers = Object.keys(driverReplies);
  const personal = ['castle:recruit:1', 'village:east', 'village:west'];
  assert.deepEqual(Object.keys(dilemmas).sort(), [...roles, ...drivers, ...personal].sort());
  const seen = new Set<string>();
  for (const problem of Object.values(dilemmas)) {
    assert.equal(problem.answers.length, 2);
    for (const option of problem.answers) {
      assert.ok(option.label.length <= 21 && option.label.trim());
      assert.ok(option.reply !== option.recall && option.reply.length <= 115 && option.recall.length <= 115);
      assert.ok(!seen.has(option.reply) && !seen.has(option.recall));
      seen.add(option.reply);
      seen.add(option.recall);
    }
    assert.notEqual(problem.answers[0].label, problem.answers[1].label);
  }
});

test('only a finished answer is remembered and the speaker recalls the suggestion once on a later visit', () => {
  for (const [id, problem] of Object.entries(dilemmas)) {
    for (const choice of [1, 2] as const) {
      const saved = {}, page = memories(saved), line = problem.answers[choice - 1];
      const offer = () => page.prepare(id, book => book.suggest(id, problem, choice, 8));
      const left = offer();
      assert.equal(left.words, line.reply);
      assert.equal(page.knows(id).suggestion, undefined);
      assert.deepEqual(saved, {});
      offer().finish();
      left.finish();
      assert.equal(page.knows(id).suggestion, choice);
      assert.notEqual(page.greet(id, noon, 11, false, problem), line.recall);
      const back = memories(JSON.parse(JSON.stringify(saved)));
      const recall = () => back.prepare(id, b => b.greet(id, noon, 52, false, problem));
      assert.equal(recall().words, line.recall);
      assert.equal(back.knows(id).recalled, false);
      assert.equal(back.knows(id + '-other').suggestion, undefined);
      recall().finish();
      assert.equal(back.knows(id).recalled, true);
      assert.notEqual(back.greet(id, noon, 120, false, problem), line.recall);
    }
  }
});

test('a speaker turns before answering someone behind, with no extra wait across the angle wrap', () => {
  const ahead = greetingDelay(0, 0, 1), behind = greetingDelay(0, 0, -1);
  assert.equal(greetingDelay(-Math.PI + 0.05, 0.05, -1), ahead);
  assert.ok(ahead < 0.2 && behind > 0.7 && behind < 0.9);
  assert.equal(greetingDelay(0, 1, 0), greetingDelay(0, -1, 0));
});

test('only heard replies survive a reload and an interrupted reply is offered again', () => {
  const profile = { talk: { keeper: { visits: 2, heard: ['hello'] } } };
  const book = memories(profile), id = 'castle:archer:1';
  const speak = (m: NeighbourMemory) => m.prepare(id, page => page.answer(id, 'advice', jobs.archer.advice, 1));
  const cutOff = speak(book);
  assert.equal(book.knows(id).asked.advice, undefined);
  const finished = speak(book);
  assert.equal(cutOff.words, finished.words);
  finished.finish();
  finished.finish();
  const back = memories(JSON.parse(JSON.stringify(profile)));
  assert.equal(back.knows(id).asked.advice, 1);
  assert.equal(back.knows(id).lastQuestion, 'advice');
  assert.notEqual(speak(back).words, finished.words);
  assert.deepEqual(profile.talk.keeper, { visits: 2, heard: ['hello'] });
});

test('thank someone without losing their voice on later visits, including across reload', () => {
  const pairs = [
    ['castle:guard:bridge', 'guard'], ['castle:rowan:rowan', 'rowan'],
    ['castle:guard:receiving', 'guard'], ['castle:archer:west', 'archer'],
    ['village:west', 'villager'], ['village:alys', 'planter'], ['wagon:elder', 'elder'],
  ];
  const local = new Set<string>();
  for (const [id, role] of pairs) {
    let profile = {};
    const start = new NeighbourMemory(profile);
    start.prepare(id, b => b.greet(id, noon, 0, false, undefined, role)).finish();
    start.prepare(id, b => b.answer(id, 'thanks', jobs[role].thanks, 4)).finish();
    const seen = new Set<string>();
    for (let i = 1; i <= 5; i++) {
      const book = new NeighbourMemory(profile);
      const line = () => book.prepare(id, b => b.greet(id, noon, i * 90, false, undefined, role));
      const visit = line();
      assert.equal(line().words, visit.words, 'a missed line advances nothing');
      visit.finish();
      if (i === 1 || i === 3) local.add(visit.words);
      seen.add(visit.words);
      profile = JSON.parse(JSON.stringify(profile));
    }
    assert.equal(seen.size, 5, id);
  }
  assert.equal(local.size, pairs.length * 2);
});

test('neighbours answer the question asked, recall it on a return and keep heroes separate', () => {
  const save = {}, book = memories(save);
  for (const role of roles) {
    const next = memories(save);
    assert.equal(book, next);
    for (const topic of ['work', 'advice', 'reply', 'thanks'] as Topic[]) {
      const ans = jobs[role][topic];
      const lines = new Set(ans.map((_, i) => book.answer(role, topic, ans, i)));
      assert.deepEqual(lines, new Set(ans));
    }
    assert.equal(book.knows(role).gratitude, 1);
    assert.match(book.greet(role, noon, 90, false), /friendly/);
    assert.equal(memories({}).knows(role).visits, 0);
  }
});

test('pairs remember three topics in either order, match roles and wait for the reply', () => {
  const known = new Set<string>();
  const topics = new Set<string>();
  for (const role of roles) for (const other of roles) {
    const a = { role, id: 'actor:' + role }, b = { role: other, id: 'other:' + other };
    const recent: string[] = [];
    const book = new NeighbourMemory();
    assert.equal(book.exchange(a, a, noon), undefined);
    for (let n = 0; n < 28; n++) {
      const place = { ...noon, room: n % 2 ? 'village' : 'castle', hour: n % 24, wet: n % 3 === 0,
        showers: n % 7 === 0, delivered: n > 12, rescued: n > 9, hunted: n > 15 };
      const turn = (n % 2 ? book.exchange(a, b, place) : book.exchange(b, a, place))!;
      const topic = streetStories.find(s => s.id === turn.topic)!;
      const [first, second] = turn.lines[0].who === a.id ? [a, b] : [b, a];
      assert.equal(turn.lines[1].who, second.id);
      assert.ok(!topic.speaker || topic.speaker.includes(first.role));
      assert.ok(!topic.listener || topic.listener.includes(second.role));
      assert.ok(!topic.when || topic.when(place));
      assert.ok(!recent.slice(-3).includes(topic.id));
      recent.push(topic.id);
      topics.add(topic.id);
      known.add(turn.lines.map(l => l.words).join(' ') + '/' + first.role + '/' + second.role);
      turn.finish();
      turn.finish();
    }
  }
  const kit = { id: 'castle:recruit:0', role: 'recruit' }, rafe = { id: 'castle:recruit:1', role: 'recruit' };
  const rowan = { id: 'castle:rowan:rowan', role: 'rowan' };
  const clerk = { id: 'castle:inspector:scale', role: 'inspector' };
  const book = new NeighbourMemory();
  for (let i = 0; i < 60; i++) {
    const drill = book.exchange(rafe, kit, noon)!;
    topics.add(drill.topic);
    if (drill.topic === 'wager') assert.equal(drill.lines[0].who, kit.id);
    assert.ok(!['watch', 'view', 'boots'].includes(drill.topic));
    drill.finish();
    const report = book.exchange(clerk, rowan, { ...noon, delivered: true })!;
    assert.notEqual(report.topic, 'rowan');
    report.finish();
  }
  assert.deepEqual(topics, new Set(streetStories.map(s => s.id)));
  assert.ok(known.size > 1000);
});

test('an interrupted conversation leaves no false memory', () => {
  const book = new NeighbourMemory();
  const west = { role: 'villager', id: 'west' }, east = { ...west, id: 'east' };
  const previous = book.exchange(west, east, noon)!;
  assert.deepEqual(book.exchange(west, east, noon)!.lines, previous.lines);
  previous.finish();
  assert.notEqual(book.exchange(west, east, noon)!.topic, previous.topic);
});

test('a finished exchange unlocks both sides of the story, only briefly and only for its participants', () => {
  const a = { id: 'edwin', role: 'hallKeeper' }, b = { id: 'alys', role: 'planter' };
  const book = new NeighbourMemory();
  const scene = book.exchange(a, b, noon, 30)!;
  assert.equal(book.follow(a.id, 35), undefined);
  scene.finish();
  const first = book.follow(scene.lines[0].who, 44)!;
  const second = book.follow(scene.lines[1].who, 44)!;
  assert.deepEqual([first.label, first.words, second.words], streetStories.find(s => s.id === scene.topic)!.follow);
  assert.equal(second.label, first.label);
  assert.notEqual(first.words, second.words);
  assert.equal(book.follow('piers', 44), undefined);
  assert.equal(book.follow(scene.lines[0].who, 58)?.words, first.words);
  first.finish();
  assert.equal(book.follow(scene.lines[0].who, 59), undefined);
  assert.equal(book.follow(scene.lines[1].who, 149)?.words, second.words);
  assert.equal(book.follow(scene.lines[1].who, 150), undefined);
  const next = book.exchange(a, b, noon, 154)!;
  next.finish();
  second.finish();
  assert.ok(book.follow(scene.lines[1].who, 156));
});
