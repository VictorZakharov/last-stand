// A place's life on every game of a party (placeLife.ts): a villager who walks from spot to spot, drawn by lot, and
// waits while a hero stands in his way, over links of their own delay and games of their own frame rate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry, seedOfBeat } from '../util.ts';
import { PlaceLife, type LifeMessage, type LivingThing } from './placeLife.ts';

const SPEED = 0.6;

/** each game's own day, till the lead's is told */
const LOT = mulberry(5);

/** A villager on a line: each beat a spot drawn by lot, walked to at his pace, and a rest there. */
class Walker implements LivingThing {
  x = 0; seed = 7; n = 0; goal = 0; rest = 0; blocked = false;
  jump = 0;
  private readonly life: PlaceLife;
  constructor(life: PlaceLife) { this.life = life; }
  arrive(): void { this.seed = Math.floor(LOT() * 1e6); this.begin(); }
  begin(): void {
    this.life.beat('him');
    const draw = mulberry(seedOfBeat(this.seed, ++this.n));
    this.goal = draw() * 6;
    this.rest = 1 + draw() * 4;
  }
  whole(): unknown { return { x: this.x, seed: this.seed, n: this.n, b: this.blocked }; }
  take(from: unknown): void {
    const w = from as { x: number; seed: number; n: number; b: boolean };
    this.x = w.x; this.seed = w.seed; this.n = w.n; this.blocked = w.b;
    this.begin();
  }
  cue(what: unknown): void { this.blocked = what as boolean; }
  live(dt: number): void {
    if (this.blocked) return;
    const left = this.goal - this.x;
    if (Math.abs(left) > 1e-9) { this.x += Math.sign(left) * Math.min(Math.abs(left), SPEED * dt); if (this.x === this.goal) this.life.pass('him'); return; }
    this.rest -= dt;
    if (this.rest <= 0) this.begin();
  }
}

/** One game: its clock (its own offset), its frames, its place's life and its villager. */
interface Game { id: string; slot: number; in: boolean; offset: number; frame: number; due: number; life: PlaceLife; him: Walker; was: number; most: number; seenAt: Map<string, number> }

/** A party's games over a relay that takes `delay` ms and up to `jitter` more, in order. */
class Party {
  now = 0;
  games: Game[] = [];
  readonly mail: { at: number; to: Game; from: Game; m: LifeMessage }[] = [];
  private readonly lastTo = new Map<string, number>();
  private readonly lot = mulberry(99);
  private readonly delay: number;
  private readonly jitter: number;
  constructor(delay: number, jitter: number) { this.delay = delay; this.jitter = jitter; }

  add(slot: number, frame: number): Game {
    const life = new PlaceLife(), id = `g${slot}`;
    const game: Game = { id, slot, in: false, offset: slot * 1e5, frame, due: 0, life, him: new Walker(life), was: 0, most: 0, seenAt: new Map() };
    // (a hero come in is known to the others a report later)
    const knows = (other: Game) => other !== game && other.in && this.now >= (game.seenAt.get(other.id) ?? Infinity);
    life.setLink({
      self: () => ({ id, slot }),
      here: () => (game.in ? this.games.filter(knows).map((one) => ({ id: one.id, slot: one.slot, shownAt: this.now + one.offset - this.delay - this.jitter - 65 })) : []),
      inside: () => this.games.filter(knows).map((one) => one.id),
      now: () => this.now + game.offset,
      send: (m, to) => {
        const wire = JSON.parse(JSON.stringify(m)) as LifeMessage;
        for (const one of this.games) {
          if (!to.includes(one.id)) continue;
          const key = game.id + one.id;
          const at = Math.max(this.lastTo.get(key) ?? 0, this.now + this.delay + this.lot() * this.jitter);
          this.lastTo.set(key, at);
          this.mail.push({ at, to: one, from: game, m: wire });
        }
      },
    });
    life.lives('shop', 'him', game.him);
    this.games.push(game);
    return game;
  }
  come(game: Game): void {
    game.in = true;
    for (const one of this.games) {
      one.seenAt.set(game.id, this.now + this.delay + this.jitter + 50);
      if (one.in) game.seenAt.set(one.id, this.now);
    }
    game.was = NaN;
  }
  go(game: Game): void { game.in = false; }
  run(ms: number, each: () => void = () => {}): void {
    for (const end = this.now + ms; this.now < end; this.now++) {
      for (let i = 0; i < this.mail.length;) {
        if (this.mail[i].at > this.now) { i++; continue; }
        const [one] = this.mail.splice(i, 1);
        one.to.life.heard(one.m, one.from.id);
      }
      for (const game of this.games) {
        if (this.now < game.due) continue;
        game.due = this.now + game.frame;
        game.life.enter(game.in ? 'shop' : 'village');
        game.life.step(game.frame / 1000, false);
        if (game.in) game.most = Math.max(game.most, Number.isNaN(game.was) ? 0 : Math.abs(game.him.x - game.was));
        game.was = game.him.x;
      }
      each();
    }
  }
  /** the furthest apart any two of those in the shop see him (m) */
  apart(): number {
    const xs = this.games.filter((game) => game.in).map((game) => game.him.x);
    return Math.max(...xs) - Math.min(...xs);
  }
}

for (const [delay, jitter] of [[30, 10], [150, 60]]) {
  test(`four games see him in the same place, a link of ${delay} to ${delay + jitter} ms`, () => {
    const party = new Party(delay, jitter);
    const games = [party.add(0, 16), party.add(1, 7), party.add(2, 33), party.add(3, 21)];
    party.come(games[2]);
    party.run(7000);
    assert.ok(games[2].life.leads, 'the first in leads');
    for (const one of [games[0], games[1], games[3]]) { party.come(one); party.run(300); }
    party.run(3000);
    let worst = 0;
    for (const one of games) one.most = 0;
    party.run(60_000, () => { worst = Math.max(worst, party.apart()); });
    // (no more than he walks in the time the lead's hero is shown behind, a frame, and how far off its clock is let be)
    assert.ok(worst <= SPEED * (delay + jitter + 65 + 90) / 1000, `apart by ${worst.toFixed(3)} m`);
    assert.ok(games.every((one) => one.him.n === games[2].him.n || Math.abs(one.him.n - games[2].him.n) === 1));
    for (const one of games) assert.ok(one.most <= SPEED * 0.05, `${one.id} saw him jump ${one.most.toFixed(3)} m`);
    assert.equal(games.filter((one) => one.life.leads).length, 1);
    assert.ok(games.every((one) => one.life.counts.apart === 0), games.map((one) => `${one.life.counts.apart} of ${one.life.counts.checked}`).join(', '));
  });
}

test('a hero in his way holds him on every screen, and he goes on alike', () => {
  const party = new Party(120, 40);
  const games = [party.add(0, 16), party.add(1, 9), party.add(2, 25)];
  for (const one of games) { party.come(one); party.run(400); }
  party.run(2000);
  const lead = games.find((one) => one.life.leads)!;
  for (let i = 0; i < 6; i++) {
    party.run(1700);
    for (const on of [true, false]) {
      lead.him.cue(on);
      lead.life.cue('him', on);
      party.run(1300);
      if (on) assert.ok(party.apart() < 0.05, `held ${party.apart().toFixed(3)} m apart`);
    }
  }
  party.run(4000);
  assert.ok(party.apart() < 0.2);
  assert.ok(games.every((one) => one.life.counts.apart === 0));
});

test('one well behind makes it up before his beat is over, with no jump', () => {
  const party = new Party(60, 20);
  const games = [party.add(0, 16), party.add(1, 16), party.add(2, 16)];
  for (const one of games) { party.come(one); party.run(400); }
  party.run(6000);
  for (const lost of [1, 1.8]) {
    // (a wait of his run over, as a game of few frames has it)
    games[2].him.rest += lost;
    party.run(4000 + lost * 14_000);
    for (const one of games) one.most = 0;
    let worst = 0;
    party.run(15_000, () => { worst = Math.max(worst, party.apart()); });
    assert.ok(worst < 0.15, `apart by ${worst.toFixed(3)} m, ${lost} s lost`);
    for (const one of games) assert.ok(one.most <= SPEED * 0.05, `${one.id} saw him jump ${one.most.toFixed(3)} m`);
    if (lost === 1) assert.equal(games[2].life.counts.apart, 0);
  }
});

test('the lead leaves: another takes it over, and nobody sees him jump', () => {
  const party = new Party(120, 40);
  const games = [party.add(0, 16), party.add(1, 9), party.add(2, 25), party.add(3, 16)];
  for (const one of [games[3], games[2], games[1], games[0]]) { party.come(one); party.run(1500); }
  for (const gone of [games[3], games[0], games[1]]) {
    party.run(5000);
    assert.ok(gone.life.leads, `${gone.id} leads`);
    for (const one of games) one.most = 0;
    party.go(gone);
    let worst = 0;
    party.run(12_000, () => { worst = Math.max(worst, party.apart()); });
    const left = games.filter((one) => one.in);
    assert.equal(left.filter((one) => one.life.leads).length, 1);
    for (const one of left) assert.ok(one.most <= SPEED * 0.05, `${one.id} saw him jump ${one.most.toFixed(3)} m as ${gone.id} left`);
    assert.ok(worst < 0.4, `apart by ${worst.toFixed(3)} m`);
  }
});

test('two who come in at once settle on one lead', () => {
  const party = new Party(150, 50);
  const games = [party.add(0, 16), party.add(1, 16), party.add(2, 16)];
  for (const one of games) party.come(one);
  for (const one of games) for (const other of games) one.seenAt.set(other.id, party.now + 250);
  party.run(4000);
  assert.deepEqual(games.map((one) => one.life.leads), [true, false, false]);
  party.run(8000);
  assert.ok(party.apart() < 0.2);
});

test('a scene of the lead\'s own hands the place on, and he takes it up again after', () => {
  const party = new Party(80, 20);
  const games = [party.add(0, 16), party.add(1, 16), party.add(2, 16)];
  for (const one of games) { party.come(one); party.run(1500); }
  games[0].life.aside(true);
  party.run(3000);
  assert.deepEqual(games.map((one) => one.life.leads), [false, true, false]);
  games[0].life.aside(false);
  party.run(3000);
  assert.deepEqual(games.map((one) => one.life.leads), [false, true, false]);
  assert.ok(party.apart() < 0.2);
});

test('what it costs: next to nothing, and nothing alone', () => {
  const party = new Party(60, 20);
  const games = [party.add(0, 16), party.add(1, 16), party.add(2, 16), party.add(3, 16)];
  party.come(games[0]);
  party.run(30_000);
  assert.equal(games[0].life.counts.sent, 0);
  for (const one of games.slice(1)) party.come(one);
  party.run(60_000);
  const bytes = games.reduce((sum, one) => sum + one.life.counts.bytes, 0);
  assert.ok(bytes / 60 < 150, `${(bytes / 60).toFixed(0)} bytes a second for a party of four`);
});
