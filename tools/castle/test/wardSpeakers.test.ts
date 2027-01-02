import assert from 'node:assert/strict';
import test from 'node:test';
import { shareSpeakers } from '../../../src/game/wardSpeakers.ts';
import { PlaceLife, type LifeMessage } from '../../../src/net/placeLife.ts';

for (const area of ['castle', 'castleKeep', 'castleHigh', 'castleCellars']) {
  test(area + ' shares a speaking turn without sending the reply', () => {
    const games = [new PlaceLife(), new PlaceLife()];
    const queue: [number, LifeMessage][] = [];
    let now = 0, together = false, muted = false;
    const social = games.map((life, i) => {
      life.setLink({
        self: () => ({ id: String(i), slot: i }),
        here: () => together ? [{ id: String(1 - i), slot: 1 - i, shownAt: now - 150 }] : [],
        inside: () => [], now: () => now,
        send: m => {
          if (m.say) {
            assert.equal(m.say[0], 'wardSpeakers');
            if (m.say[1]) assert.deepEqual(Object.keys(m.say[1]).sort(), ['a', 'b', 'voice']);
            if (muted) return;
          }
          queue.push([i, structuredClone(m)]);
        },
      });
      return shareSpeakers(life);
    });
    const a = area + ':guard:west', b = area + ':guard:east';
    const local: [string, string, number][] = [['', '', 0], ['', '', 0]];
    const seen = social.map(() => [] as ReturnType<typeof social[0]>);
    function advance(frames: number) {
      for (let j = 0; j < frames; j++) {
        now += 1000 / 60;
        for (const [from, m] of queue.splice(0)) games[1 - from].heard(m, String(from));
        games.forEach((life, i) => {
          if (!life.place) return;
          life.step(1 / 60, true);
          seen[i] = social[i](...local[i]);
        });
      }
    }
    games[0].enter(area);
    advance(130);
    together = true;
    games[1].enter(area);
    advance(150);
    assert.equal(games[1].lead, '0');
    local[0] = [a, b, 1];
    advance(40);
    assert.equal(seen[1][0]?.b, b);
    local[1] = [b, '', 1];
    advance(40);
    for (const seats of seen) {
      assert.equal(seats.length, 1);
      assert.equal(seats[0].owner, '1');
      assert.equal(seats[0].a, b);
    }
    local[0] = [b, '', 1];
    local[1][2] = 0;
    advance(40);
    const opened = seen[1][0].since;
    const sent = games[1].counts.sent;
    advance(450);
    for (const seats of seen) {
      assert.equal(seats[0]?.owner, '1');
      assert.equal(seats[0]?.voice, 0);
      assert.equal(seats[0]?.since, opened);
    }
    assert.ok(games[1].counts.sent - sent < 16, 'no per-frame messages');
    muted = true;
    advance(200);
    assert.equal(seen[0][0]?.owner, '0');
    assert.equal(seen[1][0]?.owner, '0');
    muted = false;
    local[0] = ['', '', 0];
    advance(120);
    assert.equal(seen[0][0]?.owner, '1');
    local[1] = ['village:wrong', '', 1];
    advance(40);
    assert.ok(seen.every(seats => !seats.length));
    local[1] = [a, '', 0];
    advance(90);
    assert.equal(seen[0][0]?.owner, '1');
    together = false;
    games[1].enter('');
    advance(30);
    assert.deepEqual(seen[0], []);
  });
}
