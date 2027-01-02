import assert from 'node:assert/strict';
import test from 'node:test';
import { WeatherState } from '../../../src/game/weatherState.ts';
import { PlaceLife, type LifeMessage } from '../../../src/net/placeLife.ts';
import { shareSky } from '../../../src/game/sharedWeather.ts';

test('the clock, squalls and local previews share one rain layer without altering the shared sample', () => {
  const sky = new WeatherState();
  const shower = { cloud: 0.82, rain: 0.4, wet: 0.7 };
  sky.step(1, false);
  const calm = sky.sample();
  sky.forecast(shower, false);
  assert.equal(sky.rain, shower.rain);
  assert.equal(sky.wet, shower.wet);
  assert.ok(sky.shelter && !sky.driving);
  assert.deepEqual(sky.sample(), calm);
  sky.restore({ time: 188, wet: 0.92, next: 196 });
  const storm = sky.sample();
  sky.forecast(shower, false);
  assert.ok(sky.driving && sky.shelter && sky.rain > shower.rain);
  sky.forecast({ cloud: 0, rain: 0, wet: 0 }, true);
  assert.equal(sky.wet + sky.rain + sky.flash + sky.cloud, 0);
  assert.ok(!sky.driving && !sky.shelter);
  assert.deepEqual(sky.sample(), storm);
  sky.step(0, false);
  sky.forecast(shower, false);
  assert.ok(sky.driving && sky.shelter && sky.wet === storm.wet);
});

for (const area of ['village', 'wagon', 'castle']) {
  test('late arrivals see the same storm and keep it on handover in ' + area, () => {
    const games = [new PlaceLife(), new PlaceLife()];
    const skies = [new WeatherState(), new WeatherState()];
    const messages: [number, LifeMessage][] = [];
    let now = 0, together = false;
    const sample = games.map((life, i) => {
      life.setLink({
        self: () => ({ id: String(i), slot: i }),
        here: () => together ? [{ id: String(1 - i), slot: 1 - i, shownAt: now - 60 }] : [],
        inside: () => [],
        now: () => now,
        send: m => messages.push([i, structuredClone(m)]),
      });
      return shareSky(life, skies[i]);
    });
    const frame = () => {
      now += 1000 / 60;
      for (const [from, m] of messages.splice(0)) games[1 - from].heard(m, String(from));
      games.forEach((life, i) => {
        if (!life.place) return;
        skies[i].step(1 / 60, false);
        sample[i]();
        life.step(1 / 60, now % 4 > 1);
      });
    };
    games[0].enter(area);
    for (let n = 0; n < 165 * 60; ++n) frame();
    assert.ok(skies[0].shelter && skies[0].rain > 0.5 && !skies[1].shelter);
    together = true;
    games[1].enter(area);
    for (let n = 0; n < 600; ++n) frame();
    const [a, b] = skies;
    assert.equal(games[1].lead, '0');
    assert.ok(b.shelter && b.rain > 0.5);
    assert.ok(Math.abs(a.time - b.time) < 0.15, 'clock skew ' + (a.time - b.time));
    assert.ok(Math.abs(a.wet - b.wet) < 0.015, 'the cobbles should already be wet');
    assert.ok(games[0].counts.sent < 24, 'no weather updates per frame');
    together = false;
    games[0].enter('');
    const joined = b.time;
    for (let n = 0; n < 180; ++n) frame();
    assert.ok(games[1].leads && b.shelter);
    assert.ok(Math.abs(b.time - joined - 3) < 0.1);
    for (let n = 0; n < 150 * 60; ++n) frame();
    assert.ok(!b.shelter && !b.rain && b.wet > 0);
  });
}
