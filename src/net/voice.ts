// Party voice is opt-in for the people present when the mic opens. A newcomer to the room or a hidden page ends it, as
// does losing the room; a partner who leaves takes only their own call along. What it's doing now, why it stopped and
// who of the room is in voice are read by the party frames (`ui/voiceControls.ts`): the words are `voiceWords.ts`'s.
// Before changing it read "Party voice's calls" in docs/agents/ui-coop.md.
import { onMessages } from './messages';
import { chatNote } from './chat';
import type { Link } from './transport';

declare const __DEV_TOOLS__: boolean;

type Call = { pc: RTCPeerConnection; source?: MediaStreamAudioSourceNode; level?: AnalyserNode; playback?: HTMLAudioElement };
type Members = ReadonlyMap<string, { tag: string }>;
/** Why voice isn't on: the browser refused the microphone, none was found, another program holds it, the server gave no
 *  voice relay, the browser can't, the connection was lost, the game was hidden, someone new came, its time ran out. */
export type VoiceTrouble =
  'blocked' | 'nomic' | 'busy' | 'relay' | 'unsupported' | 'lost' | 'hidden' | 'party' | 'ended';
/** Off, reaching the server, waiting on the browser's question, or on. */
export type VoicePhase = 'off' | 'connecting' | 'asking' | 'live';
/** How a partner stands: not in voice, on their way, heard here, or cut off. */
export type PartnerVoice = 'out' | 'connecting' | 'on' | 'lost';
export interface VoicePartner {
  id: string; tag: string; state: PartnerVoice;
  /** silenced here by the player, and nobody else's doing; and by themselves, for everyone */
  muted: boolean; quiet: boolean;
  talking: boolean;
}
export interface VoiceState {
  phase: VoicePhase; trouble: VoiceTrouble | null;
  /** the microphone is open and sending */
  open: boolean; talking: boolean;
  partners: VoicePartner[];
}
interface Voice {
  link: Link;
  names: Map<string, string>;
  calls: Map<string, Call>;
  muted: Set<string>;
  /** the partners whose call failed, till they're heard from again */
  lost: Set<string>;
  mic?: MediaStream;
  audio: AudioContext;
  level?: AnalyserNode;
  server?: RTCIceServer;
  expiry?: ReturnType<typeof setTimeout>;
}

let active: Voice | undefined;
let trouble: VoiceTrouble | null = null;
/** who of the room said they're in voice, and who of those muted themselves: kept while this player isn't in it too */
const inVoice = new Set<string>(), quiet = new Set<string>();
const samples = new Float32Array(256);
/** how loud a sample counts as talking, and how long after the last one (ms): a word's own gaps don't flicker */
const LOUD = 0.05, HOLD_MS = 350;
const loudAt = new WeakMap<AnalyserNode, number>();
/** The lab's: the link voice goes over in place of the room's own, whose local relay has no voice (`lab coop
 *  --scenarios voice`). */
export const VOICE_LINK: { stand: Link | null } = { stand: null };

function meter(source: MediaStreamAudioSourceNode): AnalyserNode {
  const level = source.context.createAnalyser();
  level.fftSize = samples.length;
  source.connect(level);
  return level;
}

function speaking(level?: AnalyserNode): boolean {
  if (!level) return false;
  level.getFloatTimeDomainData(samples);
  if (samples.some((v) => Math.abs(v) > LOUD)) loudAt.set(level, performance.now());
  return performance.now() - (loudAt.get(level) ?? -Infinity) < HOLD_MS;
}

function partnerOf(room: Voice | undefined, id: string, tag: string): VoicePartner {
  const call = room?.calls.get(id);
  const muted = !!room?.muted.has(id);
  const connected = call?.pc.connectionState === 'connected';
  const state = connected ? 'on' : room?.lost.has(id) ? 'lost' : !inVoice.has(id) ? 'out' : room?.mic ? 'connecting' : 'on';
  return { id, tag, state, muted, quiet: quiet.has(id), talking: connected && !muted && speaking(call?.level) };
}

/** Voice as it stands with the room's `members`. The levels are read here alone, never sent. A partner is told apart
 *  by id, as two may share a name. */
export function voiceState(members: Members): VoiceState {
  const room = active;
  const open = !!room?.mic?.getAudioTracks()[0]?.enabled;
  const phase = !room ? 'off' : room.mic ? 'live' : room.server ? 'asking' : 'connecting';
  return {
    phase, trouble: room ? null : trouble, open, talking: open && speaking(room?.level),
    partners: [...members].map(([id, { tag }]) => partnerOf(room, id, tag)),
  };
}

/** Whether voice can be joined over `link`: a server that says it has it, and always where the game is tried out. */
export const voiceOffered = (link: Link | null): boolean =>
  !!(VOICE_LINK.stand ?? link) && (!!(VOICE_LINK.stand ?? link)?.voiceReady?.() || TRIED_OUT);
/** a dev build or a PR's preview, whose server may have no voice relay: the controls show and say so */
const TRIED_OUT = !!import.meta.env?.DEV || (typeof __DEV_TOOLS__ !== 'undefined' && __DEV_TOOLS__);

/** The reason voice stopped has been read. */
export function clearVoiceTrouble(): void { trouble = null; }

export function muteVoice(muted: boolean, id?: string): void {
  const room = active;
  if (!room?.mic) return;
  if (id === undefined) {
    room.mic.getAudioTracks()[0].enabled = !muted;
    for (const to of room.names.keys()) if (inVoice.has(to)) sayMic(room, to);
    return;
  }
  if (!room.names.has(id)) return;
  if (muted) room.muted.add(id);
  else room.muted.delete(id);
  const call = room.calls.get(id);
  if (call) listen(room, id, call);
}

/** `id` told whether this player's mic is open: a silent partner is then seen to have muted themselves. */
function sayMic(room: Voice, id: string): void {
  room.link.send('ctl', { t: 'voice', kind: 'mic', on: !!room.mic?.getAudioTracks()[0]?.enabled }, id);
}

function drop(room: Voice, id: string): void {
  const call = room.calls.get(id);
  if (!call) return;
  room.calls.delete(id);
  call.source?.disconnect();
  if (call.playback) {
    call.playback.pause();
    call.playback.srcObject = null;
  }
  call.pc.close();
}

/** The microphone and every call closed, `why` kept for the player to read (none: they left themselves). Pending
 *  permission and signalling work is invalidated before the tracks close. */
export function stopVoice(why: VoiceTrouble | null = null): void {
  const room = active;
  if (!room) return;
  trouble = why;
  active = undefined;
  room.link.onVoiceLost = undefined;
  clearTimeout(room.expiry);
  room.mic?.getTracks().forEach((track) => track.stop());
  for (const id of room.names.keys()) {
    drop(room, id);
    if (room.mic) room.link.send('ctl', { t: 'voice', kind: 'off' }, id);
  }
  void room.audio.close().catch(() => {});
  document.removeEventListener('visibilitychange', onHidden);
  window.removeEventListener('pagehide', onGone);
}

function onHidden(): void {
  if (document.hidden) stopVoice('hidden');
}
const onGone = (): void => stopVoice('hidden');

/** Someone new came to the room: they were not there as this player opened their mic, so it closes. */
export function voicePeerCame(): void {
  stopVoice('party');
}

/** `id` left the room: their call ends, and voice goes on with whoever is still there. */
export function voicePeerLeft(id: string): void {
  inVoice.delete(id);
  quiet.delete(id);
  const room = active;
  if (!room?.names.has(id)) return;
  drop(room, id);
  room.names.delete(id);
  room.muted.delete(id);
  room.lost.delete(id);
  if (!room.names.size) stopVoice();
}

/** The room left: nothing of its voice is kept. */
export function voiceRoomLeft(): void {
  stopVoice();
  trouble = null;
  inVoice.clear();
  quiet.clear();
}

function listen(room: Voice, id: string, call: Call): void {
  const source = call.source;
  if (!source) return;
  source.disconnect();
  if (room.muted.has(id)) return;
  source.connect(room.audio.destination);
  if (call.level) source.connect(call.level);
}

// One offerer, ordered by peer id. Send one complete description including TURN candidates.
async function describe(room: Voice, id: string, call: Call): Promise<void> {
  const pc = call.pc;
  await pc.setLocalDescription();
  if (pc.iceGatheringState !== 'complete') {
    await new Promise<void>((done) => {
      const timer = setTimeout(done, 8000);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') { clearTimeout(timer); done(); }
      };
    });
  }
  if (active !== room || room.calls.get(id) !== call) return;
  const desc = pc.localDescription;
  if (!desc?.sdp.includes(' typ relay')) throw new Error('No voice relay');
  room.link.send('ctl', { t: 'voice', kind: desc.type, sdp: desc.sdp }, id);
}

async function signal(room: Voice, id: string, msg: Record<string, unknown>): Promise<void> {
  if (!room.mic || !room.server || !room.names.has(id) || msg.kind === 'mic') return;
  const offerer = room.link.self < id;
  const old = room.calls.get(id);
  if (msg.kind === 'off') { drop(room, id); room.lost.delete(id); return; }
  if (!old && !room.mic.getAudioTracks()[0].enabled) sayMic(room, id);
  if (msg.kind === 'hello' && !offerer && !old) {
    room.link.send('ctl', { t: 'voice', kind: 'ready' }, id);
    return;
  }
  const sdp = typeof msg.sdp === 'string' && msg.sdp.length <= 16384 ? msg.sdp : '';
  if (old) {
    if (msg.kind === 'answer' && sdp && offerer && old.pc.signalingState === 'have-local-offer') {
      await old.pc.setRemoteDescription({ type: 'answer', sdp });
    }
    return;
  }
  if (offerer ? msg.kind !== 'hello' && msg.kind !== 'ready' : msg.kind !== 'offer' || !sdp) return;
  const pc = new RTCPeerConnection({ iceServers: [room.server], iceTransportPolicy: 'relay' });
  const call: Call = { pc };
  room.lost.delete(id);
  room.calls.set(id, call);
  const current = () => active === room && room.calls.get(id) === call;
  pc.onconnectionstatechange = () => {
    if (current() && pc.connectionState === 'failed') {
      cutOff(room, id);
    }
  };
  pc.ontrack = ({ track }) => {
    if (!current() || track.kind !== 'audio' || call.source) return;
    const stream = new MediaStream([track]);
    // Chromium can connect both peers and still feed silence to Web Audio until a media element
    // pulls the remote track. Keep that element muted so only listen() routes sound to the player.
    const playback = new Audio();
    call.playback = playback;
    playback.muted = true;
    playback.srcObject = stream;
    void playback.play().catch(() => {
      if (current()) chatNote('Your browser blocked the voice sound. Leave voice and join again.');
    });
    call.source = room.audio.createMediaStreamSource(stream);
    call.level = meter(call.source);
    listen(room, id, call);
  };
  pc.addTrack(room.mic.getAudioTracks()[0], room.mic);
  if (!offerer) await pc.setRemoteDescription({ type: 'offer', sdp });
  if (current()) await describe(room, id, call);
}

/** The call with `id` failed: the partner shown cut off, and the mic closed once nobody is left on the line. */
function cutOff(room: Voice, id: string): void {
  drop(room, id);
  room.lost.add(id);
  if (!room.calls.size) stopVoice('lost');
}

/** What `msg` says of its sender, kept whether or not this player is in voice. */
function heardOf(id: string, msg: Record<string, unknown>): void {
  if (msg.kind === 'off') { inVoice.delete(id); quiet.delete(id); return; }
  inVoice.add(id);
  if (msg.kind === 'hello') quiet.delete(id);
  if (msg.kind !== 'mic') return;
  if (msg.on === false) quiet.add(id);
  else quiet.delete(id);
}

onMessages(['voice'], (msg, id) => {
  heardOf(id, msg);
  const room = active;
  if (!room || !room.names.has(id)) return;
  void signal(room, id, msg).catch(() => { if (active === room) cutOff(room, id); });
});

/** Why the browser opened no microphone, by the name of what it threw. */
function micTrouble(error: unknown): VoiceTrouble {
  const name = (error as { name?: string } | null)?.name;
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'nomic';
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy';
  return 'blocked';
}

async function start(link: Link, members: Members): Promise<void> {
  if (active) return;
  trouble = null;
  if (document.hidden) { trouble = 'hidden'; return; }
  if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined'
    || typeof AudioContext === 'undefined') { trouble = 'unsupported'; return; }
  if (!link.voice) { trouble = 'relay'; return; }
  if (!members.size || members.size > 3) { chatNote('Voice chat is for a room of two to four.'); return; }
  const names = new Map([...members].map(([id, peer]) => [id, peer.tag]));
  const room: Voice = { names, link, calls: new Map(), muted: new Set(), lost: new Set(), audio: new AudioContext() };
  active = room;
  link.onVoiceLost = () => stopVoice('lost');
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('pagehide', onGone);
  try {
    const resume = room.audio.resume();
    const [server] = await Promise.all([link.voice(), resume]);
    if (active !== room) return;
    if (!server) { stopVoice('relay'); return; }
    room.server = server;
    room.expiry = setTimeout(() => { if (active === room) stopVoice('ended'); }, 14 * 60_000);
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true }, video: false });
    if (active !== room) { mic.getTracks().forEach((track) => track.stop()); return; }
    room.mic = mic;
    room.level = meter(room.audio.createMediaStreamSource(mic));
    mic.getAudioTracks()[0].onended = () => { if (active === room) stopVoice('nomic'); };
    for (const id of names.keys()) link.send('ctl', { t: 'voice', kind: 'hello' }, id);
  } catch (error) {
    if (active === room) stopVoice(micTrouble(error));
  }
}

/** Voice joined over `link` with the room's `members`: the player's own press, the one way the mic opens. */
export function joinVoice(link: Link | null, members: Members): void {
  const over = VOICE_LINK.stand ?? link;
  if (over) void start(over, members).catch(() => { trouble = 'unsupported'; });
}

/** Consume voice commands locally. Never post commands or device errors to the chat. */
export function voiceCommand(text: string, link: Link | null, members: Members): boolean {
  const match = /^\/voice(?:\s+(\S+))?(?:\s+(.+))?$/i.exec(text.trim());
  if (!match) return false;
  const command = match[1]?.toLowerCase(), name = match[2]?.toLowerCase();
  if (command === 'off') stopVoice();
  else if (command === 'on' && link && !name) joinVoice(link, members);
  else if (active?.mic && (command === 'mute' || command === 'unmute')) {
    const room = active, muted = command === 'mute';
    if (!name) muteVoice(muted);
    else {
      const id = [...room.names].find(([, tag]) => tag.toLowerCase() === name)?.[0];
      if (!id) { chatNote('No one in voice has that name.'); return true; }
      muteVoice(muted, id);
      chatNote(`${room.names.get(id)} ${muted ? 'muted' : 'unmuted'}.`);
    }
  } else chatNote('/voice on joins voice chat and opens your mic. /voice mute or unmute [name]. /voice off leaves.');
  return true;
}
