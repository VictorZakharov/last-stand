// Two real game pages and the game's signalling, with a local relay and test tones instead of device capture.
import { randomBytes, randomInt } from 'node:crypto';
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';

async function prepare(page, ice) {
  await page.evaluate(async server => {
    const { voiceCommand, voiceStatus, stopVoice } = await import('/src/net/voice.ts');
    const { session, selfId, sendTavern } = await import('/src/net/session.ts');
    const original = navigator.mediaDevices.getUserMedia;
    const Native = window.AudioContext;
    const Peer = window.RTCPeerConnection;
    const events = [];
    let peer;
    window.RTCPeerConnection = class extends Peer {
      constructor(config) {
        super(config);
        peer = this;
        events.push(config.iceTransportPolicy);
        this.addEventListener('icecandidateerror', e => events.push(e.errorCode + ' ' + e.errorText));
        this.addEventListener('icecandidate', e => events.push(e.candidate?.type ?? 'done'));
        this.addEventListener('connectionstatechange', () => events.push(this.connectionState));
      }
    };
    const tone = new Native();
    const output = tone.createMediaStreamDestination();
    const oscillator = tone.createOscillator();
    oscillator.connect(output);
    oscillator.start();
    let calls = 0;
    navigator.mediaDevices.getUserMedia = async () => { calls++; return output.stream; };
    // Route the receiving end to a silent sink and measure the signal there, after the game mute.
    let level;
    window.AudioContext = class extends Native {
      constructor() {
        super();
        level = this.createAnalyser();
        this.sink = this.createMediaStreamDestination();
        level.connect(this.sink);
      }
      get destination() { return level; }
    };
    const link = {
      self: selfId(), voice: async () => server,
      send: (_, data, to) => { events.push(data.kind); sendTavern(data, to); },
    };
    const track = output.stream.getAudioTracks()[0];
    window.voiceLab = {
      async start() {
        await tone.resume();
        voiceCommand('/voice on', link, session.peers);
      },
      async stats() {
        if (!peer) return events;
        const counts = [];
        for (const r of (await peer.getStats()).values()) {
          if (['media-source', 'inbound-rtp', 'outbound-rtp'].includes(r.type)) {
            counts.push([r.type, r.packetsSent ?? r.packetsReceived, r.totalAudioEnergy, r.audioLevel]);
          }
        }
        return counts;
      },
      read() {
        const values = new Float32Array(512);
        level?.getFloatTimeDomainData(values);
        const peak = level?.context.state === 'running' ? Math.max(...values.map(Math.abs)) : 0;
        return { status: voiceStatus(), peak, calls, enabled: track.enabled, ended: track.readyState === 'ended', events };
      },
      async close() {
        stopVoice();
        navigator.mediaDevices.getUserMedia = original;
        window.AudioContext = Native;
        window.RTCPeerConnection = Peer;
        oscillator.stop();
        track.stop();
        await tone.close();
        delete window.voiceLab;
      },
    };
  }, ice);
}

// Real form submission for each control after the local link has been given its test credential.
async function issue(page, command) {
  await page.evaluate(text => {
    const field = document.querySelector('#chat .chat-input');
    if (!field) throw new Error('Missing party chat');
    field.value = text;
    field.form.requestSubmit();
  }, command);
}

export async function voice(pair, lines, { pictures, canary, holdVoice }) {
  const port = randomInt(20000, 32000);
  const credential = randomBytes(20).toString('hex');
  const worker = new Worker(new URL('./voiceTurn.mjs', import.meta.url), { workerData: { port, credential } });
  const pages = pair.pages;
  const [host, guest] = pages;
  const read = () => Promise.all(pages.map(page => page.evaluate(() => window.voiceLab.read())));
  let frame = 0;
  const film = async () => {
    if (!pictures) return;
    for (let i = 0; i < 6; i++) {
      await pair.run(5);
      await pair.picture('voice-frame-' + String(frame++).padStart(3, '0'));
    }
  };
  async function check(name, wanted, timeout = 3500) {
    const until = Date.now() + timeout;
    let states;
    do {
      await pair.run(6);
      states = await read();
      if (wanted(...states)) {
        lines.push(name + ' passed, output peaks ' + states.map(s => s.peak.toFixed(3)).join(' / '));
        return true;
      }
      await new Promise(resolve => setTimeout(resolve, 70));
    } while (Date.now() < until);
    lines.push(name + ' failed ' + JSON.stringify(states));
    return false;
  }
  const audible = s => s.peak > 0.05;
  const quiet = s => s.peak < 0.001;
  const both = (a, b) => audible(a) && audible(b) && a.status.includes('Guest') && b.status.includes('Host');
  try {
    const [ready] = await once(worker, 'message', { signal: AbortSignal.timeout(4000) });
    if (ready !== 'ready') throw new Error('Local TURN did not start');
    await Promise.all(pages.map(page => prepare(page, { urls: 'turn:127.0.0.1:' + port, username: 'lab', credential })));
    await issue(host, '/voice on');
    if (!await check('Unconfigured link', (a, b) => !a.calls && !b.calls && !a.status && !b.status)) {
      return ['unconfigured link opened a microphone'];
    }
    await Promise.all(pages.map(page => page.evaluate(() => window.voiceLab.start())));
    if (!await check('Two-way TURN audio', both, 12500)) {
      lines.push(JSON.stringify(await Promise.all(pages.map(page => page.evaluate(() => window.voiceLab.stats())))));
      return ['no two-way audio'];
    }
    await film();
    await issue(host, canary ? '/voice unmute' : '/voice mute');
    const muted = await check('Mute mic', (a, b) => !a.enabled && audible(a) && quiet(b), canary ? 600 : 3500);
    if (canary) {
      if (muted || !both(...await read())) return ['canary did not prove the microphone was live'];
      lines.push('Canary caught the live microphone on the receiving game.');
      return [];
    }
    if (!muted) return ['mic still audible'];
    await film();
    await issue(host, '/voice unmute');
    if (!await check('Unmute mic', both)) return ['mic did not return'];
    await issue(host, '/voice mute Guest');
    if (!await check('Mute Guest', (a, b) => quiet(a) && audible(b))) return ['Guest still audible'];
    await film();
    await issue(host, '/voice unmute Guest');
    if (!await check('Unmute Guest', both)) return ['Guest did not return'];
    await film();
    if (holdVoice) {
      // WebRTC runs in wall time, even while the game clock is stopped between steps.
      const started = Date.now();
      let samples = 0;
      while (Date.now() - started < 60000) {
        await new Promise(resolve => setTimeout(resolve, 950));
        await pair.run(6);
        const states = await read();
        if (!both(...states)) {
          lines.push('Lost audio after ' + (Date.now() - started) + ' ms ' + JSON.stringify(states));
          lines.push(JSON.stringify(await Promise.all(pages.map(page => page.evaluate(() => window.voiceLab.stats())))));
          return ['interrupted voice'];
        }
        samples++;
      }
      lines.push('One minute of two-way audio, both speakers audible in all ' + samples + ' samples.');
    }
    if (!await check('Still connected before leaving', both)) return ['lost audio before leave'];
    await issue(host, '/voice off');
    if (!await check('Leave', (a, b) => a.ended && !a.status && !b.ended && quiet(a) && quiet(b))) return ['leave failed'];
    await film();
    await issue(guest, '/voice off');
    if (!await check('Both stopped', (a, b) => a.ended && b.ended && !b.status)) return ['guest mic still live'];
    return [];
  } finally {
    await worker.terminate();
    await Promise.all(pages.map(page => page.evaluate(() => window.voiceLab?.close())));
  }
}
