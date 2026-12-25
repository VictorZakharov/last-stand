// The village's life the same on every game of a party: its folk and its animals, in the place this game's hero stands
// in (a house, or the village outdoors). From Kenneth: "ensure everything in synced for all people in party".
// - **One game leads a place**: one whose hero stands in it, the first there; as he leaves, the lowest slot of those
//   still there takes it over. Nothing is asked of a host standing elsewhere, and a hero alone in a shop is served with
//   no link's delay.
// - **What lives there runs on every game**, from the same seeds on the same clock (`time`, s), so what goes over the
//   link is only what the lead decides from the heroes about (a cue: a customer called him, a hero in his way) and,
//   each time one of them starts something new (a beat), a word to check the others by. A finch on a perch, who heeds
//   no one, is a function of `time` and sends nothing.
// - **A follower plays the lead's life as it plays the lead's hero**: at the moment his reports are shown at
//   (`shownAt`, net/timeline.ts's clock), so a cue is there before its time comes, and he and the villager he stands by
//   are seen as he saw them.
// - **One who comes in later** is told each one's last beat and the cues since, and lives them through undrawn.
// A module that imports nothing at run time, for Node's tests (placeLife.test.ts); net/session.ts sets the link (`setLifeLink`).
import type { Player } from '../entities/player';

/** A partner in the same place as this game's hero. */
export interface LifePartner {
  id: string;
  slot: number;
  /** his hero here (none in a test of this module) */
  player?: Player | null;
  /** the moment of his game's clock shown here now (ms), NaN before his reports have come */
  shownAt: number;
}

/** What a place's life asks of the party. */
export interface LifeLink {
  /** this game's id and slot in the room ('' alone) */
  self(): { id: string; slot: number };
  /** the partners in the place this game's hero stands in now */
  here(): readonly LifePartner[];
  /** the partners in `place`, wherever this game's hero stands: whom to ask as he holds its door */
  inside(place: string): readonly string[];
  /** this game's clock (ms), the one its reports are stamped with */
  now(): number;
  send(message: LifeMessage, to: readonly string[]): void;
}

/** What lives in a place, as the place asks it to. `whole` and cues are plain data: they go over the link. */
export interface LivingThing {
  /** him as he stands now, at a beat: enough for another game to go on from it as he does */
  whole(): unknown;
  /** him put as `whole` said, whatever he was doing */
  take(whole: unknown): void;
  /** `dt` s lived with nothing drawn (one who came in later catching up) */
  live(dt: number): void;
  /** what the lead decided, at its time */
  cue(what: unknown): void;
  /** he has been put where the lead has him (`take`, lived on): his pose brought to it before he's drawn */
  settle?(): void;
  /** a partner's word for the lead alone (`tell`), or this game's own */
  said?(who: string, what: unknown): void;
  /** whether a beat of his here and the lead's are one: the same thing begun from the same place */
  agrees?(mine: unknown, theirs: unknown): boolean;
  /** the hero has come into his place: his day set going as this game alone would have it (`PlaceLife.skip` for what
   *  of it is lived through at once) */
  arrive?(): void;
}

/** How far one is behind the lead's own (`by`, s; ahead: less than 0), how much he has made up in all (`made`), and each
 *  mark of his passed since his beat, itself the first: when, and what he had made up by then; and when the lead's own
 *  passed each (`theirs`), kept till he comes to it. */
interface Late { by: number; made: number; marks: { at: number; made: number }[]; theirs: number[] }

/** One thing's last beat (`at`, `whole`) and the cues since. */
interface Told { at: number; whole: unknown; since: [number, unknown][] }

export interface LifeMessage extends Record<string, unknown> {
  t: 'life';
  /** the place */
  p: string;
  /** how many leads it has had since it stood empty, and the lead's slot: the later lead is right, then the lower slot */
  e?: number;
  s?: number;
  /** the place's time, and the lead's clock then (ms) */
  l?: number;
  at?: number;
  /** everything of it */
  w?: Record<string, Told>;
  /** a cue, a beat: who, and what; a mark passed: who, and how many since his beat */
  c?: [string, unknown];
  b?: [string, unknown];
  k?: [string, number];
  /** a word for the lead: who it's to, and what */
  say?: [string, unknown];
  /** asks for everything */
  ask?: 1;
  /** handed to this partner, who leads from now on */
  hand?: string;
}

/** how long one who comes in waits for the lead's word before he leads himself, and as much again a slot between those
 *  waiting (s): a round trip at 300 ms and a report's wait */
const WAIT = 0.9, WAIT_A_SLOT = 0.4;
/** how long one who asked at the door is told what goes on (s), and what he was told is kept for (s) */
const AT_THE_DOOR = 12;
/** the clock eased onto the lead's: the most it runs fast or slow, how far off it is let be (s), and how far off it is
 *  asked for everything again (s) */
const EASE = { most: 0.12, over: 1.2, steady: 0.03, lost: 4 };
/** the lead's clock and its place's time apart by this since they were last told: told again (s) */
const DRIFT = 0.06;
/** how long after its time a beat of the lead's is held against this game's own (s) */
const CHECKED_AFTER = 0.6;
/** a step of living undrawn (s): a frame, for each wait of his runs over by up to a step (at 1/20, one who came in later
 *  had Odo 0.8 s behind through the rest of his task) */
const CATCH_UP = 1 / 60;

const ALONE: LifeLink = { self: () => ({ id: '', slot: 0 }), here: () => [], inside: () => [], now: () => 0, send: () => {} };

/** The life of the place this game's hero stands in. */
export class PlaceLife {
  /** the place's name ('' none yet), and its time (s) */
  place = '';
  time = 0;
  /** how much of it went by in the step under way (s): what an updater of one who lives here goes on by */
  lived = 0;
  /** who leads it ('' not known yet); this game alone, or its own hero's place: itself */
  lead = '';
  /** for a harness and the co-op overlay: messages and bytes sent, beats held against the lead's and found apart */
  readonly counts = { sent: 0, bytes: 0, checked: 0, apart: 0, wholes: 0 };
  private link: LifeLink = ALONE;
  /** how far each is behind the lead's own: each thing he does begins on a frame, so a game of slower frames has him later
   *  at each */
  private late = new Map<string, Late>();
  /** what lives in every place whose folk are here, by place, and in this one */
  private readonly all = new Map<string, Map<string, LivingThing>>();
  private things = new Map<string, LivingThing>();
  private beats = new Map<string, Told>();
  /** each place left as it stood: its life stops with nobody of this game's in it, and goes on from there */
  private readonly stood = new Map<string, { time: number; beats: Map<string, Told> }>();
  private queue: { at: number; id: string; what: unknown }[] = [];
  private checks: { at: number; id: string; whole: unknown }[] = [];
  private era = 0;
  /** the lead's slot, as it says */
  private leadSlot = 0;
  /** how long there has been no lead (s), and how many there were to wait for */
  private leadless = 0;
  /** the lead's word of its time and its clock */
  private toldTime = 0;
  private toldAt = NaN;
  /** partners told everything (they're here, or at the door till the time given) */
  private knows = new Set<string>();
  private door = new Map<string, number>();
  /** what was heard at a door, till he is in */
  private ahead: { place: string; from: string; till: number; messages: LifeMessage[] } | null = null;
  private asked = -Infinity;
  /** one is being brought to where the lead has him (`takeUp`), not living a step of this game's */
  catchingUp = false;
  /** he takes no part in it for now: a scene of his own */
  private apart = false;

  setLink(link: LifeLink): void { this.link = link; }

  /** Whether this game decides what goes on here: alone, always. */
  get leads(): boolean { return this.lead === this.link.self().id; }

  /** Whether this game has how things stand here: it leads, or the lead has told it. */
  get known(): boolean { return this.leads || !Number.isNaN(this.toldAt); }

  /** Whether anyone else is here, and who. */
  get shared(): boolean { return this.link.here().length > 0; }
  get partners(): readonly LifePartner[] { return this.link.here(); }
  /** this game's own id in the party ('' alone) */
  get me(): string { return this.link.self().id; }

  // --- what lives here ---

  /** `thing` lives in `place`, by the name every game knows it by. */
  lives(place: string, id: string, thing: LivingThing): void {
    this.of(place).set(id, thing);
    if (place !== this.place) return;
    // (seated with the hero in his house already)
    thing.arrive?.();
    if (!this.beats.has(id)) this.mark(id);
    if (!this.leads) this.ask(true);
  }

  private of(place: string): Map<string, LivingThing> {
    let there = this.all.get(place);
    if (!there) this.all.set(place, there = new Map());
    return there;
  }

  /** `dt` s of the place's time gone by at once, as one who lives here is set going (`arrive`). */
  skip(dt: number): void { this.time += dt; }

  /** Something new begun by `id` (its `whole` is as it begins it): every game says so of its own, the lead to the rest. */
  beat(id: string): void {
    const thing = this.things.get(id);
    if (!thing) return;
    const whole = this.mark(id);
    if (this.leads) this.tellAll({ b: [id, whole] });
  }

  /** `id` has come to a place in his beat every game comes to (he sets off, he's there): where one of them is behind the
   *  lead's or ahead of it, he makes it up from here, not only from his next beat. */
  pass(id: string): void {
    const late = this.lateOf(id);
    late.marks.push({ at: this.time, made: late.made });
    this.hold(late, late.marks.length - 1);
    if (this.leads) this.tellAll({ k: [id, late.marks.length - 1] });
  }

  private lateOf(id: string): Late {
    let late = this.late.get(id);
    if (!late) this.late.set(id, late = { by: 0, made: 0, marks: [], theirs: [] });
    return late;
  }

  /** Mark `n` held against the lead's own, once both have passed it, whoever came to it first: held only as the lead's
   *  word came, one more than its wait behind hadn't passed it yet, and stayed as far behind for the rest of his beat. */
  private hold(late: Late, n: number): void {
    const mine = late.marks[n], at = late.theirs[n];
    if (this.leads || !mine || at === undefined) return;
    // (not of one beat: one of the two has begun his next, mostly the lead, whose word is here before his moment is)
    const began = late.marks[0].at - late.theirs[0];
    if (began < -CHECKED_AFTER || began > EASE.lost) return;
    late.by = mine.at - at - (late.made - mine.made);
  }

  /** The lead's own passed mark `n` at `at` (its beat: 0). */
  private theirs(id: string, n: number, at: number): void {
    const late = this.lateOf(id);
    if (!n) late.theirs = [];
    late.theirs[n] = at;
    this.hold(late, n);
  }

  /** What the lead decided for `id`, told to the others at this moment of the place's time (already done here). */
  cue(id: string, what: unknown): void {
    if (!this.leads) return;
    this.beats.get(id)?.since.push([this.time, what]);
    this.tellAll({ c: [id, what] });
  }

  /** A word of this game's hero to `id`, who may be led elsewhere (he talks to him, he calls the bird). */
  tell(id: string, what: unknown): void {
    if (this.leads) this.things.get(id)?.said?.(this.link.self().id, what);
    else if (this.lead) this.send({ say: [id, what] }, [this.lead]);
  }

  /** How much of the step `id` lives through (s): the place's own, and a little more or less while he makes up what he
   *  is behind the lead's. */
  livedBy(id: string): number {
    const late = this.late.get(id);
    return late ? this.lived + this.makesUp(late) : this.lived;
  }
  private makesUp(late: { by: number }): number {
    const share = Math.max(-EASE.most, Math.min(EASE.most, late.by / EASE.over));
    return Math.abs(late.by) < 1e-3 ? 0 : share * this.lived;
  }

  private mark(id: string): unknown {
    const late = this.lateOf(id);
    late.marks = [{ at: this.time, made: late.made }];
    this.hold(late, 0);
    const whole = this.things.get(id)!.whole();
    this.beats.set(id, { at: this.time, whole, since: [] });
    return whole;
  }

  // --- coming and going ---

  /** Asks those in `place` how it stands, as he holds its door: heard by the time he's in. */
  askAhead(place: string): void {
    const now = this.link.now();
    if (place === this.place || now - this.asked < 1000) return;
    const inside = this.link.inside(place);
    if (!inside.length) return;
    this.asked = now;
    this.ahead = { place, from: '', till: now + AT_THE_DOOR * 1000, messages: [] };
    this.send({ ask: 1 }, inside, place);
  }

  /** The hero stands in `place` now. With no one else there it's his to lead at once; else what he heard at its door
   *  is taken up, or everything asked for. */
  enter(place: string): void {
    if (place === this.place) return;
    if (this.place) this.stood.set(this.place, { time: this.time, beats: this.beats });
    this.place = place;
    this.things = this.of(place);
    // (not from nothing the first time: what goes by the time alone would be the same every visit)
    const stood = this.stood.get(place) ?? { time: Math.round(Math.random() * 4e6) / 1000, beats: new Map() };
    this.time = stood.time;
    this.beats = stood.beats;
    this.queue = [];
    this.checks = [];
    this.late.clear();
    this.knows.clear();
    this.door.clear();
    this.apart = false;
    this.era = 0;
    this.leadless = 0;
    this.lead = '';
    this.toldAt = NaN;
    for (const [id, thing] of this.things) {
      thing.arrive?.();
      if (!this.beats.has(id)) this.mark(id);
    }
    const { ahead } = this;
    this.ahead = null;
    if (!this.shared) { this.takeOver(1); return; }
    if (ahead?.place === place && this.link.now() < ahead.till) for (const message of ahead.messages) this.heard(message, ahead.from);
    if (!this.lead) this.ask(true);
  }

  /** He sees to a scene of his own with one who lives here (Hollis gives him his circlet): his game leads no one
   *  meanwhile, and takes up how things stand after. */
  aside(on: boolean): void {
    if (on === this.apart) return;
    this.apart = on;
    if (on) { this.handOver(); return; }
    if (this.leads) return;
    // (as one who has just come in: the lead's word waited for)
    this.era = 0;
    this.leadless = 0;
    this.ask(true);
  }

  /** The next in line leads from this moment on. */
  private handOver(): void {
    if (!this.leads) return;
    const here = this.link.here(), next = this.nextLead(here);
    if (!next) return;
    this.lead = '';
    this.send({ hand: next.id, e: this.era + 1 }, here.map((one) => one.id));
  }

  private nextLead(among: readonly LifePartner[]): LifePartner | undefined {
    return [...among].sort((a, b) => a.slot - b.slot || (a.id < b.id ? -1 : 1))[0];
  }

  /** This game leads it from now on, lead number `era` since it stood empty. */
  private takeOver(era: number): void {
    this.lead = this.link.self().id;
    this.late.clear();
    this.era = era;
    this.leadless = 0;
    this.knows.clear();
    this.noteClock();
  }

  // --- each step ---

  /** `dt` s on (every step of the game), what was decided for its things till then cued: how much of it they live
   *  through (`lived`, s). Each lives it as he's drawn, or, in a step not drawn, here. */
  step(dt: number, drawn = true): void {
    for (const late of this.late.values()) {
      const made = this.makesUp(late);
      late.by -= made;
      late.made += made;
    }
    this.lived = this.place ? this.moveOn(dt) : dt;
    if (!drawn) for (const [id, thing] of this.things) thing.live(this.livedBy(id));
  }

  private moveOn(dt: number): number {
    this.findLead(dt);
    const lived = this.leads ? dt : dt * this.rate();
    this.time += lived;
    while (this.queue.length && this.queue[0].at <= this.time) this.play(this.queue.shift()!);
    if (this.checks.length) {
      const due = this.checks.filter((one) => this.due(one));
      this.checks = this.checks.filter((one) => !due.includes(one));
      for (const one of due) this.check(one);
    }
    if (this.leads) this.greet();
    return lived;
  }

  /** Whether a beat of the lead's is to be held against this game's own: once he has begun it here too, or should have
   *  long ago (one a second behind was still at his last, and was put right by a jump for nothing). */
  private due({ at, id }: { at: number; id: string }): boolean {
    const mine = this.beats.get(id);
    return this.time >= at + (mine && mine.at < at - CHECKED_AFTER ? EASE.lost : CHECKED_AFTER);
  }

  private play(cue: { at: number; id: string; what: unknown }): void {
    this.beats.get(cue.id)?.since.push([cue.at, cue.what]);
    this.things.get(cue.id)?.cue(cue.what);
  }

  private findLead(dt: number): void {
    const self = this.link.self();
    const here = this.link.here();
    if (this.leads) {
      if (this.apart && here.length) this.handOver();
      return;
    }
    if (!here.length) {
      this.takeOver(this.era + 1);
      return;
    }
    if (this.lead && here.some((one) => one.id === this.lead)) { this.leadless = 0; return; }
    if (this.apart) return;
    // (the lead gone: whoever is next in line by slot, each waiting on those before him in case they've gone too; one
    // who has just come in, longer, for the lead's own word)
    const known = !!this.lead || this.era > 0;
    this.leadless += dt;
    const before = here.filter((one) => one.slot < self.slot || (one.slot === self.slot && one.id < self.id)).length;
    if (this.leadless < (known ? 0 : WAIT) + before * WAIT_A_SLOT) return;
    this.takeOver(this.era + 1);
  }

  /** Everyone here who doesn't know yet told everything, those who left forgotten, and the clock told if it slipped. */
  private greet(): void {
    const here = this.link.here(), now = this.link.now();
    if (!here.length && !this.door.size) { if (this.knows.size) this.knows.clear(); return; }
    for (const id of this.knows) if (!here.some((one) => one.id === id) && !this.door.has(id)) this.knows.delete(id);
    for (const [id, till] of this.door) if (till < now) this.door.delete(id);
    const fresh = here.filter((one) => !this.knows.has(one.id)).map((one) => one.id);
    if (fresh.length) this.tellWhole(fresh);
    if (Math.abs(this.time - this.toldTime - (now - this.toldAt) / 1000) > DRIFT) {
      this.noteClock();
      this.tellAll({});
    }
  }

  /** How fast this game's time runs onto the lead's as it's shown here. */
  private rate(): number {
    const wanted = this.leadsTime();
    if (Number.isNaN(wanted)) return 1;
    const off = wanted - this.time;
    if (Math.abs(off) > EASE.lost) { this.ask(); return 1; }
    if (Math.abs(off) < EASE.steady) return 1;
    return 1 + Math.max(-EASE.most, Math.min(EASE.most, off / EASE.over));
  }

  /** the lead's time as its hero is shown here (s), NaN before both are known */
  private leadsTime(): number {
    const lead = this.link.here().find((one) => one.id === this.lead);
    return lead && !Number.isNaN(this.toldAt) ? this.toldTime + (lead.shownAt - this.toldAt) / 1000 : NaN;
  }

  /** Whether this game went the way the lead did since its beat: if not, he's put right from there. */
  private check(lead: { at: number; id: string; whole: unknown }): void {
    const thing = this.things.get(lead.id), mine = this.beats.get(lead.id);
    if (!thing) return;
    this.counts.checked++;
    if (mine && Math.abs(mine.at - lead.at) < EASE.lost && (thing.agrees?.(mine.whole, lead.whole) ?? same(mine.whole, lead.whole))) return;
    this.counts.apart++;
    const since = (mine?.since ?? []).filter(([at]) => at >= lead.at);
    this.takeUp(lead.id, { at: lead.at, whole: lead.whole, since }, this.time);
  }

  /** `id` put as he stood at `told.at`, and lived on to `till` with the cues he was given. */
  private takeUp(id: string, told: Told, till: number): void {
    const thing = this.things.get(id);
    if (!thing) return;
    const now = this.time;
    this.late.delete(id);
    this.lateOf(id).theirs = [told.at];
    this.time = told.at;
    this.catchingUp = true;
    thing.take(told.whole);
    this.beats.set(id, { at: told.at, whole: told.whole, since: [] });
    for (const [at, what] of [...told.since, [till, null] as [number, unknown]]) {
      while (at - this.time > 1e-6) {
        const dt = Math.min(CATCH_UP, at - this.time);
        this.time += dt;
        thing.live(dt);
      }
      if (what === null) continue;
      this.beats.get(id)?.since.push([at, what]);
      thing.cue(what);
    }
    this.time = now;
    this.catchingUp = false;
    thing.settle?.();
  }

  // --- the link ---

  /** A `life` message from partner `from`. */
  heard(m: LifeMessage, from: string): void {
    if (m.ask) { this.answer(m.p, from); return; }
    if (m.p !== this.place) {
      if (this.ahead?.place === m.p && !m.say) {
        if (m.w) { this.ahead.from = from; this.ahead.messages = [m]; } else if (this.ahead.from === from) this.ahead.messages.push(m);
      }
      return;
    }
    if (m.say) {
      if (this.leads) this.things.get(m.say[0])?.said?.(from, m.say[1]);
      return;
    }
    if (m.hand !== undefined) { this.handed(m, from); return; }
    if (typeof m.l !== 'number' || typeof m.at !== 'number' || !this.follows(m, from)) return;
    this.toldTime = m.l;
    this.toldAt = m.at;
    if (m.w) this.takeWhole(m, m.w);
    else if (m.c) this.queue.push({ at: m.l, id: m.c[0], what: m.c[1] });
    else if (m.k) this.theirs(m.k[0], m.k[1], m.l);
    else if (m.b) {
      this.theirs(m.b[0], 0, m.l);
      this.checks.push({ at: m.l, id: m.b[0], whole: m.b[1] });
    }
  }

  /** Whether `from`, who says he leads, does. */
  private follows(m: LifeMessage, from: string): boolean {
    const e = m.e ?? 0, s = m.s ?? 0, self = this.link.self();
    if (from === this.lead) {
      if (e < this.era) return false;
      this.era = e;
      return true;
    }
    const later = e > this.era || (e === this.era && (!this.lead || s < (this.leads ? self.slot : this.leadSlot)));
    if (!later) {
      // (he took this game for one with no lead: he's told who has it)
      if (this.leads) this.tellWhole([from]);
      return false;
    }
    // (only one who told everything can be gone on from)
    if (!m.w) { this.ask(); return false; }
    this.lead = from;
    this.leadSlot = s;
    this.era = e;
    this.leadless = 0;
    this.knows.clear();
    return true;
  }

  /** The lead has handed the place on. */
  private handed(m: LifeMessage, from: string): void {
    if (from !== this.lead || typeof m.e !== 'number' || m.e <= this.era) return;
    if (m.hand === this.link.self().id) { this.takeOver(m.e); return; }
    // (its clock is the new lead's to tell)
    this.lead = m.hand!;
    this.era = m.e;
    this.toldAt = NaN;
  }

  private takeWhole(m: LifeMessage, told: Record<string, Told>): void {
    this.counts.wholes++;
    this.queue = [];
    this.checks = [];
    const shown = this.leadsTime();
    // (each already going the lead's way, handed on from one lead to the next, goes on as he is)
    const time = Number.isNaN(shown) ? m.l! : Math.min(m.l!, shown);
    const goesOn = Math.abs(time - this.time) < 1;
    if (!goesOn) this.time = time;
    for (const [id, one] of Object.entries(told)) {
      const thing = this.things.get(id), mine = this.beats.get(id);
      const past = one.since.filter(([at]) => at <= this.time), ahead = one.since.filter(([at]) => at > this.time);
      for (const [at, what] of ahead) this.queue.push({ at, id, what });
      if (!thing) continue;
      if (one.at > this.time) { this.checks.push({ at: one.at, id, whole: one.whole }); if (goesOn) continue; }
      const alike = goesOn && mine && Math.abs(mine.at - one.at) < CHECKED_AFTER * 2 && mine.since.length === past.length
        && (thing.agrees?.(mine.whole, one.whole) ?? same(mine.whole, one.whole));
      if (!alike) this.takeUp(id, { ...one, since: past }, this.time);
    }
    this.queue.sort((a, b) => a.at - b.at);
    this.checks.sort((a, b) => a.at - b.at);
  }

  private answer(place: string, from: string): void {
    if (place !== this.place || !this.leads) return;
    if (!this.link.here().some((one) => one.id === from)) this.door.set(from, this.link.now() + AT_THE_DOOR * 1000);
    this.tellWhole([from]);
  }

  /** Everything asked of those here, at most once a second (`now`: at once). */
  private ask(now = false): void {
    const at = this.link.now(), here = this.link.here();
    if (!here.length || (!now && at - this.asked < 1000)) return;
    this.asked = at;
    this.send({ ask: 1 }, here.map((one) => one.id));
  }

  private everything(): Record<string, Told> {
    return Object.fromEntries([...this.beats].map(([id, one]) => [id, { ...one, at: round(one.at), since: one.since.map(([at, what]) => [round(at), what] as [number, unknown]) }]));
  }

  private noteClock(): void {
    this.toldTime = this.time;
    this.toldAt = this.link.now();
  }

  private tellWhole(to: readonly string[]): void {
    for (const id of to) this.knows.add(id);
    this.send({ ...this.stamp(), w: this.everything() }, to);
  }

  private tellAll(what: Partial<LifeMessage>): void {
    const to = this.listeners();
    if (to.length) this.send({ ...this.stamp(), ...what }, to);
  }

  private stamp(): Partial<LifeMessage> {
    return { e: this.era, s: this.link.self().slot, l: round(this.time), at: Math.round(this.link.now()) };
  }

  private listeners(): string[] {
    const here = this.link.here().map((one) => one.id).filter((id) => this.knows.has(id));
    for (const id of this.door.keys()) if (!here.includes(id)) here.push(id);
    return here;
  }

  private send(what: Partial<LifeMessage>, to: readonly string[], place = this.place): void {
    const message: LifeMessage = { t: 'life', p: place, ...what };
    this.counts.sent += to.length;
    this.counts.bytes += JSON.stringify(message).length * to.length;
    this.link.send(message, to);
  }
}

const round = (v: number): number => Math.round(v * 1000) / 1000;

/** Whether two plain values are the same, numbers within a hair. */
export function same(a: unknown, b: unknown, within = 0.02): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= within;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i], within));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
    return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => same(x[k], y[k], within));
  }
  return (a ?? null) === (b ?? null);
}

/** The place this game's hero stands in. */
export const placeLife = new PlaceLife();
