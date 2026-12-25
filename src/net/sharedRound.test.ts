// A round shared by a party (sharedRound.ts), played by games on links that lag and stutter: each shows what the leader
// showed, step for step, whoever comes, goes or stands in the way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SharedRound, STEP, type Party, type RoundSaid } from './sharedRound.ts';

interface Stands { laps: number; odd: number }
/** steps of a lap, before what holds it up */
const LAP = 2400;

/** A round whose every step hangs on all that befell it, and when. */
class Toy {
  laps = 0;
  odd = 1;
  held = 0;
  gone = 0;
  /** what it was at each step */
  readonly was = new Map<number, number>();
  puts = 0;
  readonly shared = new SharedRound<Stands>({
    tick: () => {
      if (this.held > 0) this.held--; else this.gone++;
      this.odd = (Math.imul(this.odd, 48271) + this.gone) >>> 0;
      this.was.set(this.shared.n, this.odd);
      if (this.gone < LAP) return;
      this.gone = 0;
      this.laps++;
      this.shared.laps({ laps: this.laps, odd: this.odd });
    },
    hears: (_what, [by]) => { this.held += by; this.odd ^= by; },
    put: ({ laps, odd }) => { Object.assign(this, { laps, odd, held: 0, gone: 0 }); this.puts++; this.was.clear(); },
  });
}

/** Games in one village, `lag` s apart, each word up to `jitter` s later still, in order. */
class Village {
  now = 0;
  host!: string;
  bytes = 0;
  readonly games = new Map<string, Toy>();
  private readonly mail: { at: number; to: string; from: string; said: RoundSaid<Stands> | null }[] = [];
  private seed = 7;
  private readonly lag!: number;
  private readonly jitter!: number;
  constructor(host: string, lag = 0.08, jitter = 0.1) { Object.assign(this, { host, lag, jitter }); }
  private rand(): number { this.seed = Math.imul(this.seed, 48271) >>> 0; return this.seed / 2 ** 32; }
  private send(from: string, to: string, said: RoundSaid<Stands> | null): void {
    const before = this.mail.filter((m) => m.from === from && m.to === to).at(-1)?.at ?? 0;
    this.mail.push({ at: Math.max(before, this.now + this.lag + this.rand() * this.jitter), from, to, said: said && structuredClone(said) });
    this.bytes += JSON.stringify(said).length;
  }
  party(self: string): Party<Stands> {
    return { self, host: this.host, others: [...this.games.keys()].filter((id) => id !== self),
      say: (said, to) => { for (const id of to) this.send(self, id, said); }, ask: (of) => { for (const id of of) this.send(self, id, null); } };
  }
  comes(id: string, among = true): Toy {
    const toy = new Toy();
    toy.shared.begin({ laps: 0, odd: id.length * 97 + this.games.size }, among);
    this.games.set(id, toy);
    return toy;
  }
  run(secs: number, each?: (now: number) => void, still: readonly string[] = []): void {
    for (const end = this.now + secs; this.now < end;) {
      const dt = 1 / 60 + (this.rand() - 0.5) * 0.004;
      this.now += dt;
      for (const m of this.mail.filter(({ at }) => at <= this.now)) {
        this.mail.splice(this.mail.indexOf(m), 1);
        const game = this.games.get(m.to);
        if (!game || !this.games.has(m.from)) continue;
        if (m.said) game.shared.hear(m.said, m.from, this.party(m.to)); else game.shared.asks(m.from, this.party(m.to));
      }
      for (const [id, game] of this.games) if (!still.includes(id)) game.shared.frame(dt, this.party(id), () => 0);
      each?.(this.now);
    }
  }
  /** Every game's round, at each step two of them have shown, the same; and none far from the others. */
  alike(apart = 1): void {
    const all = [...this.games.values()], [first] = all;
    for (const game of all) {
      let shared = 0;
      for (const [n, odd] of game.was) if (first.was.has(n)) { shared++; assert.equal(first.was.get(n), odd, `step ${n}`); }
      assert.ok(shared > 100, 'they were never at the same step');
      assert.ok(Math.abs(game.shared.n - first.shared.n) * STEP < apart, `${(game.shared.n - first.shared.n) * STEP} s apart`);
    }
  }
}
const blocks = (v: Village, every = 1.7) => { let next = v.now; return (now: number): void => { if (now < next) return; next = now + every; for (const g of v.games.values()) g.shared.befalls('blocked', 30 + Math.floor(now * 10) % 200); }; };

test('alone it keeps its own time', () => {
  const v = new Village('a'), a = v.comes('a', false);
  v.run(20);
  assert.ok(Math.abs(a.shared.n * STEP - 20) < 0.05);
  assert.equal(v.bytes, 0);
});

test('four games show one round, and say little of it', () => {
  const v = new Village('b');
  v.comes('b', false);
  for (const id of ['a', 'c', 'd']) v.comes(id);
  v.run(60, blocks(v));
  v.alike();
  assert.equal([...v.games.values()].filter((g) => g.shared.leads).length, 1);
  assert.ok(v.games.get('b')!.shared.leads, 'the host leads');
  assert.ok(v.bytes / 60 / 3 < 600, `${v.bytes / 60 / 3} bytes a second to each`);
  for (const id of ['a', 'c', 'd']) assert.equal(v.games.get(id)!.puts, 2, 'put once in step, never again');
});

test('whoever comes halfway sees it where it is', () => {
  const v = new Village('a');
  v.comes('a', false);
  v.run(37, blocks(v));
  const b = v.comes('b');
  v.run(4, blocks(v));
  v.alike();
  assert.ok(b.shared.n * STEP > 38);
});

test('the host gone, it goes on with no jump and no stop', () => {
  const v = new Village('a');
  v.comes('a', false);
  for (const id of ['b', 'c', 'd']) v.comes(id);
  v.run(20, blocks(v));
  v.games.delete('a');
  v.host = 'c';
  const left = [...v.games.values()], puts = left.map((g) => g.puts), from = left.map((g) => g.shared.n);
  let most = 0;
  let was = from.slice(), since = 0;
  v.run(10, (now) => { blocks(v)(now); left.forEach((g, i) => { if (g.shared.n - was[i] > 12) most++; if (!i) since = g.shared.n === was[i] ? since + 1 : 0; was[i] = g.shared.n; assert.ok(since < 20, 'it stood still'); }); });
  v.alike();
  assert.equal(most, 0, 'a jump');
  assert.deepEqual(left.map((g) => g.puts), puts);
  left.forEach((g, i) => assert.ok(Math.abs((g.shared.n - from[i]) * STEP - 10) < 0.8));
});

test('the host back from a fight takes up what the others have', () => {
  const v = new Village('a');
  v.comes('a', false);
  v.comes('b');
  v.comes('c');
  v.run(12, blocks(v));
  v.games.delete('a');
  v.run(15, blocks(v));
  const b = v.games.get('b')!, was = b.shared.n;
  v.comes('a');
  v.run(8, blocks(v));
  v.alike();
  assert.ok(v.games.get('a')!.shared.leads);
  assert.ok(b.shared.n > was + 6 / STEP);
});

test('a leader whose page stands still is gone on without, and comes back in step', () => {
  const v = new Village('a');
  v.comes('a', false);
  v.comes('b');
  v.comes('c');
  v.run(10, blocks(v));
  const b = v.games.get('b')!, was = b.shared.n;
  v.run(20, blocks(v), ['a']);
  assert.ok((b.shared.n - was) * STEP > 14, 'it stood still with him');
  v.run(8, blocks(v));
  v.alike();
});

test('all back at once, one round is made of theirs', () => {
  const v = new Village('b');
  for (const id of ['a', 'b', 'c', 'd']) { v.comes(id); v.run(0.4); }
  v.run(12, blocks(v));
  v.alike();
  assert.ok(v.games.get('b')!.shared.leads);
});

test('one of many laps begun apart is mended at the next', () => {
  const v = new Village('a');
  v.comes('a', false);
  const b = v.comes('b');
  v.run(6);
  b.odd ^= 1;
  v.run(14);
  b.was.clear();
  v.run(5);
  v.alike();
});
