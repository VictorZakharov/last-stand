// Exercise the real command and message handlers without a device, network or microphone permission.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { hearerOf } from '../../../src/net/messages.ts';

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.endsWith('/net/voice.ts')) {
      if (name === './messages') return next('./messages.ts', context);
      if (name === './chat') return { shortCircuit: true, url: 'data:text/javascript,export function chatNote(){}' };
    }
    return next(name, context);
  },
});
const { muteVoice, stopVoice, voiceCommand, voicePeerCame, voicePeerLeft, voiceRoomLeft, voiceState: stateOf } =
  await import('../../../src/net/voice.ts');
const { ownCell, partnerCell, sideWords, TROUBLES } = await import('../../../src/ui/voiceWords.ts');
hooks.deregister();

let room = new Map();
const voiceState = () => stateOf(room);
const phase = () => voiceState().phase;
const tick = () => new Promise(done => setImmediate(done));
function party(t, server = { urls: 'turns:relay.invalid' }) {
  const sent = [], peers = [], sources = [], requests = [];
  const track = { enabled: true, stopped: false, stop() { this.stopped = true; } };
  const stream = { getAudioTracks: () => [track], getTracks: () => [track] };
  const members = new Map([['b', { tag: 'Pine' }]]);
  const link = { self: 'a', voice: async () => server, send: (via, msg, to) => sent.push([via, msg, to]) };
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  globalThis.AudioContext = class {
    destination = {};
    async resume() {}
    async close() {}
    createAnalyser() { return { getFloatTimeDomainData(data) { data.fill(0); } }; }
    createMediaStreamSource() {
      const source = {
        context: this, connected: new Set(),
        connect(node) { this.connected.add(node); },
        disconnect() { this.connected.clear(); },
      };
      sources.push(source);
      return source;
    }
  };
  globalThis.MediaStream = class {};
  const playback = [];
  globalThis.Audio = class {
    async play() { playback.push(this); }
    pause() { this.paused = true; }
  };
  globalThis.RTCPeerConnection = class {
    iceGatheringState = 'complete';
    constructor(options) {
      this.options = options;
      peers.push(this);
    }
    addTrack(audio) { this.track = audio; }
    async setLocalDescription() { this.localDescription = { type: 'offer', sdp: 'candidate typ relay' }; }
    close() { this.closed = true; }
  };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
    getUserMedia: options => new Promise(resolve => requests.push({ options, grant: () => resolve(stream) })),
  } });
  voiceRoomLeft();
  room = members;
  t.after(voiceRoomLeft);
  return {
    link, track, sent, peers, sources, requests, playback, members,
    command: text => voiceCommand(text, link, members),
  };
}

test('no TURN ticket means no mic request', async t => {
  const p = party(t, null);
  assert.equal(p.command('hello'), false);
  assert.equal(p.command('/voice on'), true);
  await tick();
  assert.equal(p.requests.length, 0);
  assert.equal(phase(), 'off');
});

test('voice buttons target one peer by id, even when two displayed names match', async t => {
  const p = party(t);
  p.members.set('c', { tag: 'Pine' });
  p.members.set('d', { tag: 'Oak' });
  assert.equal(phase(), 'off');
  p.command('/voice on');
  await tick();
  assert.equal(phase(), 'asking');
  p.requests[0].grant();
  await tick();
  muteVoice(true, 'c');
  assert.deepEqual(voiceState().partners.map(peer => peer.muted), [false, true, false]);
  assert.ok(voiceState().open);
  muteVoice(true);
  muteVoice(false, 'c');
  assert.equal(voiceState().open, false);
  assert.equal(p.track.enabled, false);
  assert.equal(voiceState().partners.some(peer => peer.muted), false);
  stopVoice();
  assert.equal(phase(), 'off');
  assert.equal(voiceState().trouble, null);
});

test('a hidden game cannot open the microphone', async t => {
  const p = party(t);
  document.hidden = true;
  p.command('/voice on');
  await tick();
  assert.equal(p.requests.length, 0);
  assert.equal(phase(), 'off');
});

test('leaving during permission stops the late stream without signalling', async t => {
  const p = party(t);
  p.command('/voice on');
  await tick();
  p.command('/voice off');
  p.requests[0].grant();
  await tick();
  assert.ok(p.track.stopped);
  assert.deepEqual(p.sent, []);
  assert.equal(phase(), 'off');
});

test('only current members connect, each mute works independently and hiding ends capture', async t => {
  const p = party(t);
  p.command('/voice on');
  await tick();
  assert.equal(p.requests[0].options.video, false);
  p.requests[0].grant();
  await tick();
  assert.deepEqual(p.sent, [['ctl', { t: 'voice', kind: 'hello' }, 'b']]);
  const hear = hearerOf('voice');
  hear({ kind: 'hello' }, 'stranger');
  assert.equal(p.peers.length, 0);
  hear({ kind: 'hello' }, 'b');
  await tick();
  const [pc] = p.peers;
  assert.equal(pc.options.iceTransportPolicy, 'relay');
  assert.equal(pc.track, p.track);
  assert.equal(p.sent.at(-1)[1].kind, 'offer');
  pc.ontrack({ track: { kind: 'audio' } });
  const remote = p.sources[1];
  assert.equal(p.playback.length, 1);
  const [player] = p.playback;
  assert.ok(player.muted && player.srcObject);
  p.command('/voice mute Pine');
  assert.ok(player.muted);
  assert.equal(remote.connected.size, 0);
  assert.equal(p.track.enabled, true);
  p.command('/voice mute');
  assert.equal(p.track.enabled, false);
  p.command('/voice unmute Pine');
  assert.ok(remote.connected.has(remote.context.destination));
  assert.equal(p.track.enabled, false);
  p.command('/voice unmute');
  assert.equal(p.track.enabled, true);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.ok(pc.closed && p.track.stopped);
  assert.ok(player.paused);
  assert.equal(player.srcObject, null);
  assert.equal(p.sent.at(-1)[1].kind, 'off');
  assert.equal(phase(), 'off');
});

test('denying microphone access leaves no live session and permits retry', async t => {
  const p = party(t);
  const capture = navigator.mediaDevices.getUserMedia;
  navigator.mediaDevices.getUserMedia = async () => { throw new Error('permission denied'); };
  p.command('/voice on');
  await tick();
  assert.equal(phase(), 'off');
  assert.equal(p.link.onVoiceLost, undefined);
  assert.deepEqual(p.sent, []);
  navigator.mediaDevices.getUserMedia = capture;
  p.command('/voice on');
  await tick();
  assert.equal(p.requests.length, 1);
});

test('duplicate joins share the pending capture and pagehide closes it once', async t => {
  const p = party(t);
  p.command('/voice on');
  p.command('/voice on');
  await tick();
  assert.equal(p.requests.length, 1);
  p.requests[0].grant();
  await tick();
  window.dispatchEvent(new Event('pagehide'));
  window.dispatchEvent(new Event('pagehide'));
  assert.ok(p.track.stopped);
  assert.deepEqual(p.sent.map(([, message]) => message.kind), ['hello', 'off']);
  assert.equal(phase(), 'off');
});

test('losing the last voice connection closes the mic and stops playback', async t => {
  const p = party(t);
  p.command('/voice on');
  await tick();
  p.requests[0].grant();
  await tick();
  hearerOf('voice')({ kind: 'hello' }, 'b');
  await tick();
  const [pc] = p.peers;
  pc.ontrack({ track: { kind: 'audio' } });
  pc.connectionState = 'failed';
  pc.onconnectionstatechange();
  assert.ok(pc.closed && p.track.stopped);
  assert.equal(p.playback[0].srcObject, null);
  assert.equal(phase(), 'off');
});

test('socket loss stops capture and clears the loss handler', async t => {
  const p = party(t);
  p.command('/voice on');
  await tick();
  p.requests[0].grant();
  await tick();
  p.link.onVoiceLost();
  assert.ok(p.track.stopped);
  assert.equal(p.link.onVoiceLost, undefined);
  assert.equal(phase(), 'off');
});

/** Voice joined and its microphone granted. */
async function joined(t) {
  const p = party(t);
  p.command('/voice on');
  await tick();
  p.requests[0].grant();
  await tick();
  return p;
}

test('each way the microphone fails is told apart, and a retry clears it', async t => {
  const ways = [['NotAllowedError', 'blocked'], ['NotFoundError', 'nomic'], ['NotReadableError', 'busy']];
  for (const [name, trouble] of ways) {
    const p = party(t);
    navigator.mediaDevices.getUserMedia = async () => { throw Object.assign(new Error(name), { name }); };
    p.command('/voice on');
    await tick();
    assert.equal(voiceState().trouble, trouble);
    assert.equal(sideWords(voiceState(), false, false), TROUBLES[trouble]);
    assert.equal(ownCell(voiceState()).caption, 'Retry');
  }
});

test('a newcomer closes the mic and says why; someone leaving leaves the others talking', async t => {
  const p = await joined(t);
  p.members.set('c', { tag: 'Oak' });
  voicePeerCame();
  assert.ok(p.track.stopped);
  assert.equal(voiceState().trouble, 'party');

  const three = party(t);
  three.members.set('c', { tag: 'Oak' });
  three.command('/voice on');
  await tick();
  three.requests[0].grant();
  await tick();
  voicePeerLeft('b');
  assert.equal(phase(), 'live');
  assert.equal(three.track.stopped, false);
  voicePeerLeft('c');
  assert.ok(three.track.stopped);
});

test('a partner is seen to be in voice, and to have turned their own mic off, before this player joins', async t => {
  party(t);
  const hear = hearerOf('voice');
  assert.equal(partnerCell(voiceState().partners[0], voiceState()), null);
  hear({ kind: 'hello' }, 'b');
  assert.equal(partnerCell(voiceState().partners[0], voiceState()).caption, 'In voice');
  assert.equal(sideWords(voiceState(), false, false).title, 'Pine is in voice');
  hear({ kind: 'mic', on: false }, 'b');
  assert.ok(voiceState().partners[0].quiet);
  hear({ kind: 'off' }, 'b');
  assert.equal(voiceState().partners[0].state, 'out');
});

test('muting oneself is told to whoever is in voice; muting a partner is told to nobody', async t => {
  const p = await joined(t);
  hearerOf('voice')({ kind: 'hello' }, 'b');
  await tick();
  const before = p.sent.length;
  muteVoice(true, 'b');
  assert.equal(p.sent.length, before);
  muteVoice(true);
  assert.deepEqual(p.sent.at(-1), ['ctl', { t: 'voice', kind: 'mic', on: false }, 'b']);
});

test('only an open mic is ever said to be heard', () => {
  const partners = [{ id: 'b', tag: 'Pine', state: 'on', muted: false, quiet: false, talking: false }];
  const said = (open) => sideWords({ phase: 'live', trouble: null, open, talking: false, partners }, false, false).text;
  assert.match(said(true), /Pine can hear you/);
  assert.match(said(false), /No one can hear you/);
});

test('a partner who is heard is never said to have their mic off', () => {
  const pine = { id: 'b', tag: 'Pine', state: 'on', muted: false, quiet: true, talking: true };
  const state = { phase: 'live', trouble: null, open: true, talking: false, partners: [pine] };
  assert.equal(partnerCell(pine, state).caption, 'Talking');
  assert.equal(partnerCell({ ...pine, talking: false }, state).caption, 'Mic off');
});
