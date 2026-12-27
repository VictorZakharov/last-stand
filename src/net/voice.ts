// Party voice is opt-in for the people present when the mic opens. Changing rooms or hiding the page ends it.
import { onMessages } from './messages';
import { chatNote } from './chat';
import type { Link } from './transport';

type Call = { pc: RTCPeerConnection; source?: MediaStreamAudioSourceNode; level?: AnalyserNode; playback?: HTMLAudioElement };
type Members = ReadonlyMap<string, { tag: string }>;
interface Voice {
  link: Link;
  names: Map<string, string>;
  calls: Map<string, Call>;
  muted: Set<string>;
  mic?: MediaStream;
  audio: AudioContext;
  level?: AnalyserNode;
  server?: RTCIceServer;
  expiry?: ReturnType<typeof setTimeout>;
}

let active: Voice | undefined;
const samples = new Float32Array(256);

function meter(source: MediaStreamAudioSourceNode): AnalyserNode {
  const level = source.context.createAnalyser();
  level.fftSize = samples.length;
  source.connect(level);
  return level;
}

function speaking(level?: AnalyserNode): boolean {
  if (!level) return false;
  level.getFloatTimeDomainData(samples);
  return samples.some((v) => Math.abs(v) > 0.05);
}

/** The party bar reads local meters only. A peer id stays distinct even with duplicate display names. */
export function voiceState() {
  const room = active;
  if (!room) return null;
  const live = !!room.mic?.getAudioTracks()[0]?.enabled;
  return {
    joining: !room.mic, live, talking: live && speaking(room.level),
    peers: [...room.names].map(([id, tag]) => {
      const call = room.calls.get(id);
      const connected = call?.pc.connectionState === 'connected';
      const muted = room.muted.has(id);
      return { id, tag, connected, muted, talking: connected && !muted && speaking(call?.level) };
    }),
  };
}

/** A text reading for the lab and assistive technology. */
export function voiceStatus(): string {
  const state = voiceState();
  if (!state) return '';
  if (state.joining) return 'Joining voice…';
  const names = state.peers.filter(peer => peer.talking).map(peer => peer.tag);
  if (state.talking) names.unshift('You');
  const count = state.peers.filter(peer => peer.connected).length;
  return `${state.live ? 'Mic on' : 'Mic muted'} · ${names.join(', ') || count + ' connected'}`;
}

export function muteVoice(muted: boolean, id?: string): void {
  const room = active;
  if (!room?.mic) return;
  if (id === undefined) {
    room.mic.getAudioTracks()[0].enabled = !muted;
    return;
  }
  if (!room.names.has(id)) return;
  if (muted) room.muted.add(id);
  else room.muted.delete(id);
  const call = room.calls.get(id);
  if (call) listen(room, id, call);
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

/** Invalidate pending permission and signalling work before closing the tracks. */
export function stopVoice(): void {
  const room = active;
  if (!room) return;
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
  window.removeEventListener('pagehide', stopVoice);
}

function onHidden(): void {
  if (document.hidden) stopVoice();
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
  if (!room.mic || !room.server || !room.names.has(id)) return;
  const offerer = room.link.self < id;
  const old = room.calls.get(id);
  if (msg.kind === 'off') { drop(room, id); return; }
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
  room.calls.set(id, call);
  const current = () => active === room && room.calls.get(id) === call;
  pc.onconnectionstatechange = () => {
    if (current() && pc.connectionState === 'failed') {
      drop(room, id);
      if (!room.calls.size) {
        stopVoice();
        chatNote('Voice disconnected. Mic off. Use /voice on to retry.');
      } else chatNote('Voice disconnected from a partner.');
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
      if (current()) chatNote('Voice playback blocked. Use /voice off, then /voice on to retry.');
    });
    call.source = room.audio.createMediaStreamSource(stream);
    call.level = meter(call.source);
    listen(room, id, call);
  };
  pc.addTrack(room.mic.getAudioTracks()[0], room.mic);
  if (!offerer) await pc.setRemoteDescription({ type: 'offer', sdp });
  if (current()) await describe(room, id, call);
}

onMessages(['voice'], (msg, id) => {
  const room = active;
  if (!room || !room.names.has(id)) return;
  void signal(room, id, msg).catch(() => {
    if (active !== room) return;
    drop(room, id);
    if (!room.calls.size) stopVoice();
    chatNote('Voice could not connect to a partner.');
  });
});

async function start(link: Link, members: Members): Promise<void> {
  if (active) return;
  if (document.hidden) { chatNote('Return to the game before joining voice.'); return; }
  if (!link.voice || !navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined'
    || typeof AudioContext === 'undefined') { chatNote('Voice is unavailable here.'); return; }
  if (!members.size || members.size > 3) { chatNote('Join a party of two to four for voice.'); return; }
  const names = new Map([...members].map(([id, peer]) => [id, peer.tag]));
  const room: Voice = { names, link, calls: new Map(), muted: new Set(), audio: new AudioContext() };
  active = room;
  link.onVoiceLost = stopVoice;
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('pagehide', stopVoice);
  try {
    const resume = room.audio.resume();
    const [server] = await Promise.all([link.voice(), resume]);
    if (active !== room) return;
    if (!server) { stopVoice(); chatNote('Voice relay unavailable. Try again later.'); return; }
    room.server = server;
    room.expiry = setTimeout(() => {
      if (active !== room) return;
      stopVoice();
      chatNote('Voice session ended. Use /voice on to rejoin.');
    }, 14 * 60_000);
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true }, video: false });
    if (active !== room) { mic.getTracks().forEach((track) => track.stop()); return; }
    room.mic = mic;
    room.level = meter(room.audio.createMediaStreamSource(mic));
    mic.getAudioTracks()[0].onended = () => { if (active === room) stopVoice(); };
    for (const id of names.keys()) link.send('ctl', { t: 'voice', kind: 'hello' }, id);
  } catch {
    if (active === room) { stopVoice(); chatNote('Could not start voice. Check microphone permission.'); }
  }
}

/** Consume voice commands locally. Never post commands or device errors to the chat. */
export function voiceCommand(text: string, link: Link | null, members: Members): boolean {
  const match = /^\/voice(?:\s+(\S+))?(?:\s+(.+))?$/i.exec(text.trim());
  if (!match) return false;
  const command = match[1]?.toLowerCase(), name = match[2]?.toLowerCase();
  if (command === 'off') { stopVoice(); chatNote('Voice off.'); }
  else if (command === 'on' && link && !name) {
    void start(link, members).catch(() => chatNote('Voice unavailable on this device.'));
  } else if (active?.mic && (command === 'mute' || command === 'unmute')) {
    const room = active, muted = command === 'mute';
    if (!name) muteVoice(muted);
    else {
      const id = [...room.names].find(([, tag]) => tag.toLowerCase() === name)?.[0];
      if (!id) { chatNote('No voice partner with that name.'); return true; }
      muteVoice(muted, id);
      chatNote(`${room.names.get(id)} ${muted ? 'muted' : 'unmuted'}.`);
    }
  } else chatNote('/voice on opens your mic to the party. /voice mute or unmute [name]. /voice off leaves.');
  return true;
}
