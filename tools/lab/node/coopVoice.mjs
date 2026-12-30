// Two real game pages and the game's signalling, with a local relay and test tones instead of device capture.
import { randomBytes, randomInt } from 'node:crypto';
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';

async function prepare(page, ice) {
  await page.evaluate(async server => {
    const { VOICE_LINK, voiceState, stopVoice, clearVoiceTrouble } = await import('/src/net/voice.ts');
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
    navigator.mediaDevices.getUserMedia = async () => {
      calls++;
      return output.stream;
    };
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
      send: (_, data, to) => {
        events.push(data.kind);
        sendTavern(data, to);
      },
    };
    const track = output.stream.getAudioTracks()[0];
    window.voiceLab = {
      // (the room's own link, a local one, has no voice: the join pressed next goes over this one)
      async ready() {
        await tone.resume();
        VOICE_LINK.stand = link;
        clearVoiceTrouble();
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
        const state = voiceState(session.peers);
        return {
          phase: state.phase, trouble: state.trouble, partners: state.partners, peak, calls,
          enabled: track.enabled, ended: track.readyState === 'ended', events,
        };
      },
      async close() {
        stopVoice();
        VOICE_LINK.stand = null;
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

// Exercise the keyboard fallback in the canary.
async function issue(page, command) {
  await page.evaluate(text => {
    const field = document.querySelector('#chat .chat-input');
    if (!field) throw new Error('Missing party chat');
    field.value = text;
    field.form.requestSubmit();
  }, command);
}

// Hit the kit's visible button. A hidden mirror clicked directly would miss a broken layout or hit target.
async function press(page, key, touch = false) {
  await page.evaluate(async ({ key, touch }) => {
    const lab = window.__lab;
    const { boxOf } = await import('/tools/lab/page/lab.ts');
    await lab.step(7);
    lab.drawing = true;
    try {
      await lab.step(1);
      const at0 = key === 'mic' ? 0 : key === 'partner' ? 1 : -1;
      const target = at0 < 0 ? document.querySelector('#voice [data-voice="' + key + '"]:not([hidden])')
        : document.querySelectorAll('#voice [data-voice="cell"]')[at0];
      if (!target) throw new Error('Missing voice control ' + key);
      const b = boxOf(target);
      if (!b.width || !b.height || b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) {
        throw new Error('Voice button off screen ' + key + ' ' + JSON.stringify(b));
      }
      const at = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      if (touch) await lab.tap(at);
      else await lab.click(at);
    } finally {
      lab.drawing = false;
    }
  }, { key, touch });
}

// Measure actual engine hit boxes, including the compact phone layout. Restore the partner's screen afterwards.
async function fitVoice(pair, lines) {
  const page = pair.guest;
  const original = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, ratio: devicePixelRatio }));
  const screens = [
    [3840, 2160, 1], [1280, 720, 3], [1280, 720, 1], [1366, 768, 1.25], [1024, 700, 1],
    [720, 545, 1], [628, 545, 1.25], [420, 560, 1],
    [1180, 820, 2], [820, 1180, 2], [360, 740, 3], [384, 832, 3.75],
    [751, 298, 3.75], [832, 384, 2.8125], [832, 384, 3.75], [844, 390, 3],
  ];
  try {
    for (const [width, height, ratio] of screens) {
      const touch = ratio >= 2 && width < 1280;
      const size = await page.evaluate(async ({ width, height, ratio, touch }) => {
        const lab = window.__lab;
        const { boxOf } = await import('/tools/lab/page/lab.ts');
        const { VOICE_SHOWN } = await import('/src/ui/voiceControls.ts');
        VOICE_SHOWN.held = true;
        await lab.showOn({ width, height, ratio });
        lab.drawing = true;
        await lab.step(2);
        if (touch && !document.body.classList.contains('touch')) {
          // Use the open world after the layout has moved. The old chat corner may still be under the tap.
          await lab.tap({ x: innerWidth * 0.53, y: innerHeight * 0.57 });
          await lab.showOn({ width, height, ratio });
        }
        await lab.step(6);
        if (touch && !document.body.classList.contains('touch')) throw new Error('Voice fit never entered touch mode');
        const buttons = [...document.querySelectorAll('#voice [data-voice]:not([hidden])')];
        if (buttons.some(button => button.getAttribute('aria-pressed') === 'true')) {
          throw new Error('Unexpected mute on resize to ' + width + 'x' + height);
        }
        const boxes = buttons.map(boxOf);
        const words = boxOf(document.querySelector('#voice [role="status"]'));
        if (!words.width) throw new Error('No voice words to place at ' + width + 'x' + height);
        // (as it's drawn: its element on the page is wider than the badge the player sees)
        const { drawnAt } = await import('/src/ui/kit/press.ts');
        const line = drawnAt(document.querySelector('#coop-bar'));
        if (!line) throw new Error('No room line to stand clear of at ' + width + 'x' + height);
        const bar = new DOMRect(line.x, line.y, line.w, line.h);
        const placed = { ...Object.fromEntries(buttons.map((button, i) => [button.dataset.voice + i, boxes[i]])),
          words, frames: boxOf(document.querySelector('#party')) };
        for (const [name, b] of Object.entries(placed)) {
          if (b.left < bar.right && b.right > bar.left && b.top < bar.bottom && b.bottom > bar.top) {
            throw new Error('Voice ' + name + ' lies over the room line at ' + width + 'x' + height + ' '
              + JSON.stringify({ bar, ...placed }));
          }
        }
        if (buttons.length !== 3) throw new Error('Expected mic, partner and leave');
        for (const [i, b] of boxes.entries()) {
          const bad = b.left < 0 || b.top < 0 || b.right > width || b.bottom > height;
          const overlaps = boxes.some((r, j) =>
            j !== i && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top);
          if (bad || overlaps || Math.min(b.width, b.height) < (touch ? 43 : 1)) {
            throw new Error('Voice layout ' + width + 'x' + height + ' ' + buttons[i].dataset.voice
              + ' ' + JSON.stringify(b));
          }
        }
        return Math.round(Math.min(...boxes.map(b => Math.min(b.width, b.height))));
      }, { width, height, ratio, touch });
      lines.push('Voice ' + width + 'x' + height + '@' + ratio + (touch ? ' touch' : '')
        + ' fits, smallest target ' + size + ' px');
    }
    await pair.picture('voice-phone');
    await press(page, 'mic', true);
    await page.evaluate(() => window.__lab.showOn({ width: 844, height: 390, ratio: 3 }));
    await pair.run(10);
    await pair.picture('voice-phone-muted');
    const muted = await page.evaluate(() => !window.voiceLab.read().enabled);
    if (!muted) throw new Error('Touch did not mute');
    await press(page, 'mic', true);
    if (!await page.evaluate(() => window.voiceLab.read().enabled)) throw new Error('Touch did not unmute');
    await press(page, 'partner', true);
    await pair.run(12);
    if (await page.evaluate(() => window.voiceLab.read().peak > 0.001)) throw new Error('Touch did not mute partner');
    await press(page, 'partner', true);
    lines.push('Touch mic and partner controls pressed on the guest.');
  } finally {
    await page.evaluate(async screen => {
      window.__lab.drawing = false;
      (await import('/src/ui/voiceControls.ts')).VOICE_SHOWN.held = false;
      await window.__lab.showOn(screen);
      // (a mouse again, as the player had)
      await window.__lab.mouseTo({ x: 900, y: 700 });
      await window.__lab.mouseTo({ x: 940, y: 720 });
    }, original);
    await pair.resync();
  }
}

// An open mic must show with the frames out of sight, under the bag and the pause menu, and mute from there.
async function micUnderMenus(pair, pictures, lines) {
  const [host] = pair.pages;
  for (const menu of ['bag', 'pause']) {
    const open = on => host.evaluate(async ({ menu, on }) => {
      const { openPanels } = await import('/src/ui/menus.ts');
      if (menu === 'bag') openPanels(on ? 'inventory' : null);
      else document.querySelector(on ? '#btn-pause' : '#btn-resume').click();
    }, { menu, on });
    await open(true);
    await pair.run(30);
    if (pictures) await pair.picture('voice-under-' + menu);
    await press(host, 'pill');
    await pair.run(8);
    if (await host.evaluate(() => window.voiceLab.read().enabled)) return 'the ' + menu + " hid the open mic's button";
    await press(host, 'pill');
    await open(false);
    await pair.run(30);
    lines.push('The open mic shows over the ' + menu + ', and mutes there.');
  }
  return null;
}

/** Check two-way audio, mute and leave with synthetic microphones and a local TURN relay. */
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
  const both = (a, b) => audible(a) && audible(b)
    && a.partners[0].state === 'on' && b.partners[0].state === 'on';
  try {
    const [ready] = await once(worker, 'message', { signal: AbortSignal.timeout(4000) });
    if (ready !== 'ready') throw new Error('Local TURN did not start');
    await Promise.all(pages.map(page => prepare(page, {
      urls: 'turn:127.0.0.1:' + port, username: 'lab', credential,
    })));
    await press(host, 'mic');
    if (!await check('Unconfigured link', (a, b) => !a.calls && !b.calls
      && a.trouble === 'relay' && b.phase === 'off')) {
      return ['unconfigured link opened a microphone'];
    }
    await Promise.all(pages.map(page => page.evaluate(() => window.voiceLab.ready())));
    await pair.run(12);
    if (pictures) await pair.picture('voice-join');
    await press(host, 'mic');
    // (the one not in voice is told who is, and nothing of theirs opens)
    if (!await check('Guest sees Host in voice', (a, b) => a.phase === 'live' && b.phase === 'off' && !b.calls
      && b.partners[0].state === 'on')) return ['the partner is not told of a voice joined'];
    await pair.run(12);
    if (pictures) await pair.picture('voice-someone-in');
    await press(guest, 'mic');
    if (!await check('Two-way TURN audio', both, 12500)) {
      lines.push(JSON.stringify(await Promise.all(pages.map(page => page.evaluate(() => window.voiceLab.stats())))));
      return ['no two-way audio'];
    }
    await film();
    if (canary) await issue(host, '/voice unmute');
    else await press(host, 'mic');
    const muted = await check('Mute mic', (a, b) => !a.enabled && audible(a) && quiet(b), canary ? 600 : 3500);
    if (canary) {
      if (muted || !both(...await read())) return ['canary did not prove the microphone was live'];
      lines.push('Canary caught the live microphone on the receiving game.');
      return [];
    }
    if (!muted) return ['mic still audible'];
    await film();
    await press(host, 'mic');
    if (!await check('Unmute mic', both)) return ['mic did not return'];
    await press(host, 'partner');
    if (!await check('Mute Guest', (a, b) => quiet(a) && audible(b))) return ['Guest still audible'];
    await film();
    await press(host, 'partner');
    if (!await check('Unmute Guest', both)) return ['Guest did not return'];
    await film();
    if (pictures) await fitVoice(pair, lines);
    const hidden = await micUnderMenus(pair, pictures, lines);
    if (hidden) return [hidden];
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
          lines.push(JSON.stringify(await Promise.all(pages.map(page =>
            page.evaluate(() => window.voiceLab.stats())))));
          return ['interrupted voice'];
        }
        samples++;
      }
      lines.push('One minute of two-way audio, both speakers audible in all ' + samples + ' samples.');
    }
    if (!await check('Still connected before leaving', both)) return ['lost audio before leave'];
    await press(host, 'leave');
    if (!await check('Leave', (a, b) => a.ended && a.phase === 'off' && !b.ended && quiet(a) && quiet(b))) {
      return ['leave failed'];
    }
    if (!await check('Guest sees Host leave', (a, b) => b.partners[0].state === 'out')) {
      return ['the partner is still shown in voice after leaving'];
    }
    await film();
    await press(guest, 'leave', pictures);
    if (!await check('Both stopped', (a, b) => a.ended && b.ended && b.phase === 'off')) {
      return ['guest mic still live'];
    }
    return [];
  } finally {
    await worker.terminate();
    await Promise.all(pages.map(page => page.evaluate(() => window.voiceLab?.close())));
  }
}
