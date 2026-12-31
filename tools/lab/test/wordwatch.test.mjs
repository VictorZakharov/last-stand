// The table's pure rules, including what reaches each player before and after a reveal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAMILIES } from '../../../src/data/wordwatch.ts';
import { WORDS } from '../../../src/data/wordwatchWords.ts';
import { actor, complete, deal, play, view, winningSide } from '../../../src/ui/screens/wordwatch/rules.ts';

const game = n => deal(['Ash', 'Brook', 'Clay', 'Dawn'].slice(0, n).map(name => ({ id: name, name })));
const clue = { kind: 'clue', word: 'Sunward', count: 1 };
test('thousands of distinct, legible words for the hearth table', () => {
  // Keep a large pool after removing specialist and uncommon vocabulary.
  assert.ok(WORDS.length >= 2300);
  for (const w of ['yelp', 'atoll', 'aspen', 'gong', 'curd', 'gallows', 'gollows', 'foothill', 'stablehand']) {
    assert.ok(!WORDS.includes(w) && !FAMILIES.flat().includes(w));
  }
  assert.equal(new Set(WORDS).size, WORDS.length);
  assert.ok(WORDS.every(w => /^[a-z]{2,11}$/.test(w)));
  for (const w of ['car', 'truck', 'train', 'radio', 'phone', 'laser', 'computer', 'airplane'])
    assert.ok(!WORDS.includes(w));
  for (let n = 1; n <= 4; n++) assert.equal(new Set(game(n).cards.map(c => c.word)).size, 25);
});
const pick = (d, seal) => ({ kind: 'pick', index: d.cards.findIndex(c => !c.shown && c.seal === seal) });

test('four to eight players cover every role, share clues by turn and keep private cards', () => {
  const seats = Array.from({ length: 8 }, (_, i) => ({ id: String(i), name: 'Seat' + i, role: i % 4 }));
  assert.equal(complete([...seats.slice(0, 6), { ...seats[6], role: 1 }]), false);
  assert.equal(complete(seats.slice(0, 5).map(s => ({ ...s, role: s.role || 1 }))), false);
  assert.throws(() => deal([...seats, seats[0]]));
  for (let n = 4; n <= 8; n++) {
    const group = seats.slice(0, n).sort((a, b) => a.role - b.role);
    assert.ok(complete(group));
    const d = deal(group);
    for (const s of group) assert.equal(view(d, s.id).cards.filter(c => c.seal).length, s.role % 2 ? 0 : 25);
    for (let i = 0; i < 8; i++) {
      const who = group[actor(d)];
      assert.equal(who.id, String(i % 4 + (i >= 4 && i < n ? 4 : 0)));
      act(d, i % 2 ? pick(d, d.turn) : clue);
      if (i % 2) act(d, { kind: 'pass' });
    }
  }
});
function act(d, action) {
  assert.ok(play(d, d.seats[actor(d)].id, d.revision, action));
}

test('the key only reaches the two keepers and does not ride on a face-down card', () => {
  const d = game(4);
  assert.throws(() => view(d, 'outside'));
  for (const seat of [0, 2]) assert.equal(view(d, d.seats[seat].id).cards.filter(c => c.seal).length, 25);
  act(d, clue);
  act(d, pick(d, 'moon'));
  for (const seat of [1, 3]) {
    const sent = view(d, d.seats[seat].id);
    assert.equal(sent.cards.filter(c => 'seal' in c).length, 1);
    assert.ok(sent.cards.filter(c => !c.shown).every(c => Object.keys(c).sort().join() === 'shown,word'));
    assert.equal('pairs' in sent, false);
  }
  assert.equal(actor(d), 2);
});

test('wrong player, stale, duplicate and invalid moves do not change the deal', () => {
  const d = game(3), prior = structuredClone(d);
  assert.equal(play(d, 'Brook', 0, clue), false);
  for (const word of [d.cards[0].word, 'two words', '']) assert.equal(play(d, 'Ash', 0, { ...clue, word }), false);
  assert.deepEqual(d, prior);
  act(d, { ...clue, count: 3 });
  const first = pick(d, 'sun');
  act(d, first);
  assert.equal(play(d, 'Brook', 2, first), false);
  assert.equal(play(d, 'Brook', 1, pick(d, 'sun')), false);
  act(d, { kind: 'pass' });
  act(d, clue);
  assert.equal(actor(d), 2);
});

test('a Keeper can link up to six words and the Reader can still pick a seventh', () => {
  const d = game(4);
  for (const count of [0, 5.5, 7, '6']) assert.equal(play(d, 'Ash', 0, { ...clue, count }), false);
  act(d, { ...clue, count: 6 });
  for (let i = 0; i < 7; i++) act(d, pick(d, 'sun'));
  assert.equal(actor(d), 1);
  assert.equal(view(d, 'Brook').count, 6);
  act(d, pick(d, 'sun'));
  assert.equal(d.result, 'Sun wins');
});

test('two is a hint, and only the active Reader can end the turn', () => {
  const d = game(4);
  act(d, { ...clue, count: 2 });
  for (let i = 0; i < 4; i++) {
    act(d, pick(d, 'sun'));
    assert.equal(actor(d), 1);
    assert.equal(d.count, 2);
    assert.equal(d.calls, 1);
    assert.equal(view(d, 'Brook').left, 7 - i);
  }
  assert.equal(play(d, 'Ash', d.revision, { kind: 'pass' }), false);
  act(d, { kind: 'pass' });
  assert.equal(actor(d), 2);
  act(d, clue);
  act(d, pick(d, 'fog'));
  assert.equal(actor(d), 0);
  act(d, clue);
  act(d, { kind: 'pass' });
  assert.equal(actor(d), 2);
});

test('team deals include two useful pairs per side among the shuffled words', () => {
  for (const n of [2, 3, 4]) {
    const d = game(n);
    assert.equal(new Set(d.cards.map(c => c.word)).size, 25);
    assert.equal(d.cards.filter(c => c.seal === 'crow').length, 1);
    assert.equal(d.cards.filter(c => c.seal === 'fog').length, n === 4 ? 8 : 16);
    for (const seal of n === 4 ? ['sun', 'moon'] : ['sun']) {
      const team = d.cards.filter(c => c.seal === seal);
      assert.equal(team.length, 8);
      const pairs = FAMILIES.filter(([key, ...words]) => !d.cards.some(c => c.word === key.toLowerCase())
        && team.filter(c => words.includes(c.word)).length >= 2);
      assert.ok(pairs.length >= 2);
    }
    assert.deepEqual(d.pairs, []);
  }
});

test('all eight seats agree when the rival Reader gives away the last seal or hits a Crow', () => {
  for (const finish of ['sun', 'crow']) {
    const d = deal(Array.from({ length: 8 }, (_, i) => ({ id: String(i), name: 'Seat' + i, role: i % 4 })));
    act(d, clue);
    for (let i = 0; i < 7; i++) act(d, pick(d, 'sun'));
    assert.equal(winningSide(d), undefined);
    act(d, { kind: 'pass' });
    act(d, clue);
    act(d, pick(d, finish));
    assert.equal(d.turn, 'moon');
    for (const seat of d.seats) assert.equal(winningSide(view(d, seat.id)), 'sun');
  }
});

test('one Crow ends the game for the side that finds it, including solo', () => {
  for (const n of [1, 2, 3, 4]) {
    const d = game(n);
    assert.equal(d.cards.filter(c => c.seal === 'crow').length, 1);
    if (n > 1) act(d, clue);
    act(d, pick(d, 'crow'));
    assert.match(d.result, n === 4 ? /Moon wins/ : /Watch lost/);
    assert.equal(winningSide(d), n === 4 ? 'moon' : undefined);
    assert.equal(play(d, d.seats[actor(d)].id, d.revision, pick(d, 'sun')), false);
  }
});

test('the watch ends at dawn or on finding the eighth Sun, and the Wisp can finish', () => {
  const d = game(2);
  for (let i = 0; i < 6; i++) {
    act(d, clue);
    act(d, pick(d, 'fog'));
  }
  assert.match(d.result, /Dawn/);
  assert.equal(winningSide(d), undefined);
  const solo = game(1);
  // Picking unrelated Suns can leave single words for later clues and run out the clock.
  for (let i = 0; i < 4; i++) {
    const family = FAMILIES.find(([name]) => name === solo.clue);
    const answers = solo.cards.flatMap((c, index) => !c.shown && family.includes(c.word) ? [index] : []);
    assert.equal(answers.length, 2);
    for (const index of answers) act(solo, { kind: 'pick', index });
    if (!solo.result) act(solo, { kind: 'pass' });
  }
  assert.equal(solo.calls, 4);
  assert.equal(solo.result, 'Sun wins');
});
