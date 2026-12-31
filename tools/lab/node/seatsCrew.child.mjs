// A process of `lab seats` holding some of a room's seats, told what to do by seats.mjs: their sockets, their players'
// turns, and what each counted. One whose fight a player's own game runs has that seat to itself, the fight in it.
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { Play, REPORT_MS } from './seatPlay.mjs';
import { COMBAT_HZ } from '../../../src/net/timeline.ts';
import { Seat } from './seat.mjs';
import { Shown } from './seatShown.mjs';

/** how often the links let through what's due, and the frames of a screen (ms) */
const LINK_MS = 4;
const FRAME_MS = 1000 / 60;
/** a fight's steps a second where a player's game runs it, a page's frames */
const FIGHT_HZ = 60;
const seats = new Map();
const plays = new Map();
const lateness = monitorEventLoopDelay({ resolution: 5 });
let shownAt = 0;

/** The heard words worth telling seats.mjs of: the room's own, and the fight's turns. */
const TOLD = new Set(['hello', 'ctl', undefined]);
const told = ({ ch, d, t, from, ...rest }, id) => {
  const packet = d?.packet ?? d;
  if (ch === 'w') {
    for (const { k } of packet.x) {
      if (['clear', 'over'].includes(k)) process.send({ heard: id, t: k, from });
    }
  } else if (TOLD.has(ch)) process.send({ heard: id, ch, t: t ?? packet?.t, from, ...rest, d: packet });
};

const orders = {
  async open({ list, port, code, link, max }) {
    for (const { id, host, scout, drop } of list) {
      const seat = new Seat({ id, port, code, link, drop });
      if (scout) seat.notice = (message) => told(message, id);
      seat.hear = (message) => seat.notice?.(message);
      const hi = await seat.open({ host, max });
      seats.set(id, seat);
      if (host) seat.notice?.({ t: 'hi', ...hi });
    }
  },
  /** Players' plans, by seat; one `shown` plays his partners and foes out as his screen would. */
  play({ plans }) {
    for (const [id, plan] of Object.entries(plans)) {
      const seat = seats.get(id);
      seat.fresh();
      plays.set(id, new Play(seat, plan));
      if (plan.shown) {
        const shown = new Shown(plan.drawn);
        seat.shown = (text) => shown.hear(text);
        seat.screen = shown;
      }
    }
  },
  /** The fight run by the game of the seat `id`, as a page without the dedicated server runs it (net/session.ts). */
  async lead({ id, start, party }) {
    const { openPeer } = await import('../../../server/fight/dist/fight.js');
    const seat = seats.get(id);
    const { key } = start.versus ?? { key: 'group' };
    seat.fight = openPeer({
      self: id,
      send(ch, d, to) {
        const named = [to ?? party].flat().filter((other) => other !== id);
        if (named.length) seat.send(ch, { expedition: key, packet: d }, named);
        if (ch === 'w' && d.s) {
          seat.worldText = JSON.stringify({ d });
          seat.counts.world();
        }
        if (ch === 'w') {
          if (d.x) seat.events({ ch, d, from: id });
        } else if (!to || [to].flat().includes(id)) seat.hear({ ch, d, from: id });
      },
    });
    seat.fight.hear('ctl', start, id);
    seat.fight.hear('ctl', { t: 'inrun' }, id);
    let last = performance.now();
    setInterval(() => {
      const now = performance.now();
      seat.fight.step(Math.min(0.1, (now - last) / 1000));
      seat.counts.fightMs += performance.now() - now;
      last = now;
    }, 1000 / FIGHT_HZ);
  },
  send({ id, ch, d, to }) { seats.get(id).send(ch, d, to); },
  tell({ id, message }) { seats.get(id).tell(message); },
  pause({ id, on }) { seats.get(id).pause(on); },
  drop({ id }) { seats.get(id).drops(); },
  async back({ id }) { await seats.get(id).open(); },
  stop({ ids }) { for (const id of ids) plays.delete(id); },
  leave({ id }) {
    plays.delete(id);
    seats.get(id).leave();
    seats.delete(id);
  },
  begin() {
    for (const seat of seats.values()) {
      seat.counts.begin();
      seat.screen?.begin();
    }
    lateness.reset();
    lateness.enable();
  },
  read() {
    const read = [...seats.values()].map(({ id, counts, screen, number: sent, turns }) => ({
      id, seconds: (performance.timeOrigin + performance.now() - counts.at) / 1000, up: counts.up, down: counts.down,
      reports: [...counts.reports], toSome: counts.toSome, transit: [...counts.transit],
      worlds: counts.worlds, worldGap: counts.worldGap,
      fightMs: counts.fightMs,
      sent, turns, shown: screen?.read() ?? null,
    }));
    return { seats: read, late: lateness.percentile(99) / 1e6 };
  },
  held() { return Object.fromEntries([...plays].map(([id, { held }]) => [id, held])); },
};

process.on('message', async ({ order, number, ...rest }) => {
  try {
    process.send({ number, answer: (await orders[order](rest)) ?? null });
  } catch (error) {
    process.send({ number, error: error.message });
  }
});

setInterval(() => {
  // (the players' turns spread over their twentieth of a second, as pages' are)
  const now = performance.now();
  const share = (now % REPORT_MS) / REPORT_MS;
  const list = [...plays.values()];
  for (const [place, play] of list.entries()) {
    const due = place / list.length;
    if (play.plan.kind === 'hero' || play.plan.kind === 'fighter') {
      const tick = Math.floor(now * COMBAT_HZ / 1000 - due);
      if (play.lastMove !== tick) play.move();
      play.lastMove = tick;
    }
    const mine = Math.floor(now / REPORT_MS) + (share >= due ? 1 : 0);
    if (play.lastTurn !== mine && play.lastTurn !== undefined) play.report();
    play.lastTurn = mine;
  }
  for (const seat of seats.values()) seat.turn();
  if (now - shownAt >= FRAME_MS) {
    shownAt = now;
    for (const { screen } of seats.values()) screen?.frame();
  }
}, LINK_MS);
