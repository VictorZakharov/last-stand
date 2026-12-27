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
const { stopVoice, voiceCommand, voiceStatus } = await import('../../../src/net/voice.ts');
hooks.deregister();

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
  globalThis.RTCPeerConnection = class {
    iceGatheringState = 'complete';
    constructor(options) { this.options = options; peers.push(this); }
    addTrack(audio) { this.track = audio; }
    async setLocalDescription() { this.localDescription = { type: 'offer', sdp: 'candidate typ relay' }; }
    close() { this.closed = true; }
  };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
    getUserMedia: options => new Promise(resolve => requests.push({ options, grant: () => resolve(stream) })),
  } });
  t.after(stopVoice);
  return { link, track, sent, peers, sources, requests, command: text => voiceCommand(text, link, members) };
}

test('no TURN ticket means no mic request', async t => {
  const p = party(t, null);
  assert.equal(p.command('hello'), false);
  assert.equal(p.command('/voice on'), true);
  await tick();
  assert.equal(p.requests.length, 0);
  assert.equal(voiceStatus(), '');
});

test('a hidden game cannot open the microphone', async t => {
  const p = party(t);
  document.hidden = true;
  p.command('/voice on');
  await tick();
  assert.equal(p.requests.length, 0);
  assert.equal(voiceStatus(), '');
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
  assert.equal(voiceStatus(), '');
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
  p.command('/voice mute Pine');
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
  assert.equal(p.sent.at(-1)[1].kind, 'off');
  assert.equal(voiceStatus(), '');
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
  assert.equal(voiceStatus(), '');
});
