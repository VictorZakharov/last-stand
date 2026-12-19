// What the traces service answers (traces.mjs `list`, `summary`; reports.mjs `list`, `whole`; readers.mjs).

/** A trace's line in the list. */
export interface Trace {
  code: string;
  at: string;
  bytes: number;
  commit: string;
  pr: number | null;
  bundle: string;
  scene: string;
  why: string;
  frames: number;
  gpu: string;
  ua: string;
  quality: string;
}

/** A page of the list, newest first, and how many match in all. */
export interface TraceList {
  traces: Trace[];
  total: number;
}

/** What's kept, in sum. */
export interface Summary {
  count: number;
  bytes: number;
  diskBytes: number;
  oldest: string | null;
  newest: string | null;
  builds: number;
  prs: number;
  scenes: Record<string, number>;
  whys: Record<string, number>;
  keepDays: number;
  diskMax: number;
  diskFull: number;
}

/** The co-op rooms' events the games count (stats.mjs ROOM_EVENTS; src/stats/roomEvents.ts says what each is). */
export const ROOM_EVENTS = [
  'self', 'asked', 'taken', 'off', 'busy', 'unanswered', 'retaken', 'lost', 'second-taken', 'second-refused',
  'run-server', 'run-self', 'group-server', 'group-self', 'took-over', 'group-took-over', 'left', 'handed-on',
] as const;
export type RoomEvent = (typeof ROOM_EVENTS)[number];
/** A day's count of each room event (an event the service doesn't know yet missing). */
export type RoomSums = Partial<Record<RoomEvent, number>>;

/** A day's player sums for one kind of site (stats.mjs): production's (`live`) or the test builds'. */
export interface KindSums {
  players: number;
  minutes: number;
  fight: number;
  coop: number;
  sessions: number;
  newPlayers: number;
  /** how many were online in each 5-minute slot of the day (UTC) */
  online: number[];
  /** the day's co-op room events (missing from a service before them) */
  rooms?: RoomSums;
}

/** A day's sums (`day` as 2026-11-20, UTC). */
export interface DaySums {
  day: string;
  live: KindSums;
  test: KindSums;
}

/** Active players over a day, a week and a month. */
export interface Active {
  day: number;
  week: number;
  month: number;
}

/** The players' sums (GET /traces/stats). */
export interface Stats {
  now: string;
  slotMinutes: number;
  online: { live: number; test: number };
  active: { live: Active; test: Active };
  days: DaySums[];
}

/** A bug report's line in its list: what happened cut to 200 characters. */
export interface ReportLine {
  code: string;
  at: string;
  kind: string;
  text: string;
  picture: boolean;
  bytes: number;
}

/** A page of the reports, newest first, how many in all and their disk's use. */
export interface ReportList {
  reports: ReportLine[];
  total: number;
  diskBytes: number;
  diskMax: number;
  keepDays: number;
}

/** A report whole. */
export interface Report {
  code: string;
  at: string;
  kind: string;
  text: string;
  expected: string;
  facts: string[];
  picture: boolean;
  pictureBytes: number;
}

/** A collaborator who reads with a token of their own: never the token, which is shown once, as it's made. */
export interface Reader {
  name: string;
  made: string;
  lastRead: string | null;
}

/** Every reader, by name. */
export interface ReaderList {
  readers: Reader[];
}

/** A reader just made, with their token. */
export interface MadeReader {
  name: string;
  token: string;
}

/** How many a trusted address sent over the last 24 hours, 7 days and 30 days, of traces and of bug reports. */
export interface TrustedSends {
  trace: [number, number, number];
  report: [number, number, number];
}

/** A trusted address of Dokci's setting (LS_TRACES_TRUSTED): when it last sent, and how much. */
export interface SettingAddress {
  address: string;
  lastSeen: string | null;
  sends: TrustedSends;
}

/** An address never held to the daily limits, added in the dashboard. */
export interface TrustedAddress extends SettingAddress {
  note: string;
  added: string;
}

/** The dashboard's trusted addresses, Dokci's (LS_TRACES_TRUSTED), and the address the page is read from. */
export interface TrustedList {
  addresses: TrustedAddress[];
  fromSetting: SettingAddress[];
  yours: string;
}
