// A room of `lab seats`: its players' sockets, held by processes of their own (seatsCrew.child.mjs), on the real relay
// with the real fight service beside it (seatsServers.mjs), and the words its host's game says to run it.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Servers } from './seatsServers.mjs';

const CREW = fileURLToPath(new URL('./seatsCrew.child.mjs', import.meta.url));
/** how many seats one process holds: the host has one to itself, as his game may run the fight */
const CREW_SEATS = 8;
/** how long an order, or a word waited for, is given (ms) */
const ANSWER_MS = 30_000;

/** A player's id, as long as the game's own (12 letters). */
export const seatId = (place) => `seat${String(place).padStart(8, '0')}`;

/** A process holding some of the room's seats: orders sent and answered by number. */
class Crew {
  constructor(heard) {
    this.asked = new Map();
    this.child = fork(CREW, { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    this.child.on('exit', (code) => {
      const ended = new Error(`lab seats: a process of players ended (${code})`);
      for (const { reject } of this.asked.values()) reject(ended);
    });
    this.child.on('message', (message) => {
      if (message.heard) {
        heard(message);
        return;
      }
      const { resolve, reject, timer } = this.asked.get(message.number);
      this.asked.delete(message.number);
      clearTimeout(timer);
      if (message.error) reject(new Error(message.error));
      else resolve(message.answer);
    });
  }

  order(order, rest = {}) {
    this.numbered = (this.numbered ?? 0) + 1;
    const number = this.numbered;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`lab seats: "${order}" was never answered`)), ANSWER_MS);
      this.asked.set(number, { resolve, reject, timer });
      this.child.send({ order, number, ...rest });
    });
  }
}

/** Coordinate the simulated seats and collect their reports. */
export class SeatsRoom {
  crews = [];
  /** the crew each seat is in */
  crewOf = new Map();
  /** every word told by a scout, in order, and those waiting for one */
  words = [];
  waiting = new Set();

  /** `size` players in a room opened for `max`, each `link` from the relay; the seat `dropping` loses some of what
   *  it hears. */
  static async open({ size, max = size, link, scouts, dropping = null }) {
    const room = new SeatsRoom();
    room.servers = new Servers();
    room.link = link;
    await room.servers.open();
    const ids = Array.from({ length: size }, (_, place) => seatId(place));
    room.ids = ids;
    await room.seat([ids[0]], { host: true, max, scouts, dropping });
    const rest = ids.slice(1);
    const crews = [];
    while (rest.length) crews.push(rest.splice(0, CREW_SEATS));
    await Promise.all(crews.map((list) => room.seat(list, { scouts, dropping })));
    return room;
  }

  /** Players let into the room, in a process of their own. */
  async seat(list, { host = false, max = 0, scouts = [], dropping = null } = {}) {
    const crew = new Crew((word) => this.hear(word));
    this.crews.push(crew);
    for (const id of list) this.crewOf.set(id, crew);
    await crew.order('open', {
      port: this.servers.port, code: 'LOAD64', link: this.link, max,
      list: list.map((id) => ({ id, host, scout: scouts.includes(id), drop: id === dropping ? 0.02 : 0 })),
    });
  }

  hear(word) {
    const told = { ...word, at: performance.now() };
    this.words.push(told);
    for (const wait of this.waiting) wait(told);
  }

  /** The first word `test` holds of, among those told since `since` (none: from now on). */
  word(what, test, { since = this.words.length, within = ANSWER_MS } = {}) {
    const already = this.words.slice(since).find(test);
    if (already) return Promise.resolve(already);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(wait);
        reject(new Error(`lab seats: ${what} never came`));
      }, within);
      const wait = (word) => {
        if (!test(word)) return;
        clearTimeout(timer);
        this.waiting.delete(wait);
        resolve(word);
      };
      this.waiting.add(wait);
    });
  }

  /** An order to the process holding seat `id`. */
  to(id, order, rest) { return this.crewOf.get(id).order(order, { id, ...rest }); }

  /** The same order to every process; `split` gives each its own part by its seats. */
  all(order, split = () => ({})) {
    return Promise.all(this.crews.map((crew) => {
      const mine = [...this.crewOf].filter(([, held]) => held === crew).map(([id]) => id);
      return crew.order(order, split(mine));
    }));
  }

  /** Players' plans handed to the processes holding them. */
  play(plans) {
    const planned = (mine) => mine.filter((id) => plans[id]).map((id) => [id, plans[id]]);
    return this.all('play', (mine) => ({ plans: Object.fromEntries(planned(mine)) }));
  }

  /** The room's host `id` asks for its `n`th fight server: its peer id. */
  async askServer(id, n = 0) {
    const since = this.words.length;
    await this.to(id, 'tell', { message: { t: 'fight?', ...(n ? { n } : {}) } });
    const isAnswer = (word) => word.heard === id && word.t === 'fight' && !word.ch;
    const answer = await this.word('the service\'s answer', isAnswer, { since });
    if (!answer.ok) throw new Error(`lab seats: no fight server (${answer.why})`);
    const isHello = (word) => word.heard === id && word.ch === 'hello';
    const hello = await this.word('the server\'s hello', isHello, { since });
    return hello.from;
  }

  /** What every seat counted, and how late the processes ran (ms). */
  async read() {
    const read = await this.all('read');
    return { seats: read.flatMap(({ seats }) => seats), late: Math.max(...read.map(({ late }) => late)) };
  }

  close() {
    for (const { child } of this.crews) child.kill();
    this.servers.close();
  }
}
