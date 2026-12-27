// The party's voice controls share the chat's safe corner, but never scroll or fade with its history.
import { isCoop } from '../net/role';
import { partyVoice, session } from '../net/session';
import { muteVoice, stopVoice, voiceState } from '../net/voice';
import { Panel } from './kit/panel';
import { pressable, standIn } from './kit/press';

type Mark = 'join' | 'mic' | 'quiet' | 'speaking' | 'listen' | 'muted' | 'leave' | 'pending';
const gold = '#ffdb91', mint = '#80ffdb', coral = '#ff9987', silver = '#ced9e6';

function icon(mark: Mark, ink: string) {
  return (c: CanvasRenderingContext2D): void => {
    c.lineCap = c.lineJoin = 'round';
    c.lineWidth = 2;
    c.strokeStyle = c.fillStyle = ink;
    if (mark === 'leave') {
      c.fill(new Path2D('M1 14Q0 11 3 9Q12 4 21 9Q24 11 23 14L21 17Q20 18 17 16L15 14V12Q12 11 9 12V14L7 16Q4 18 3 17Z'));
    } else if (mark === 'speaking') {
      for (const [i, h] of [5, 13, 20, 10, 5].entries()) {
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(i * 4.5 + 3, 12 - h / 2);
        c.lineTo(i * 4.5 + 3, 12 + h / 2);
        c.stroke();
      }
    } else if (mark === 'listen' || mark === 'muted') {
      c.fill(new Path2D('M2 9H6L12 4V20L6 15H2Z'));
      c.stroke(new Path2D(mark === 'muted' ? 'M16 9L22 15M22 9L16 15' : 'M16 8Q20 12 16 16M19 5Q26 12 19 19'));
    } else if (mark === 'pending') {
      c.stroke(new Path2D('M12 2A10 10 0 1 0 22 12M12 6V12L16 14'));
    } else {
      c.stroke(new Path2D('M5 10A7 7 0 0 0 19 10M12 17V22M9 22H15'));
      if (mark === 'quiet') c.stroke(new Path2D('M9 5A3 3 0 0 1 15 5V9M9 10Q9 13 12 13M3 3L21 21'));
      else c.fill(new Path2D('M8.5 5.5A3.5 3.5 0 0 1 15.5 5.5V10A3.5 3.5 0 0 1 8.5 10Z'));
    }
  };
}

function control(parent: Panel, page: HTMLElement, key: string, action: () => void) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.voice = key;
  button.addEventListener('click', action);
  button.addEventListener('keydown', e => e.stopPropagation());
  page.append(button);
  const panel = new Panel(parent, {
    direction: 'row', gap: 6, border: 1, alignItems: 'center', justify: 'center', overflow: 'hidden',
  }, { radius: 6 });
  const glyph = new Panel(panel, { width: 23, height: 23, shrink: 0 });
  const copy = new Panel(panel, { direction: 'column', minWidth: 0, overflow: 'hidden' });
  const label = new Panel(copy), detail = new Panel(copy);
  let rim = '', hovered = false;
  pressable({ panel, mirror: button, keepsFocus: true, shows(state) {
    hovered = state !== 'none';
    panel.look({ border: hovered ? '#fff2cc' : rim, opacity: state === 'down' ? 0.74 : 1 });
  } });
  standIn(button, panel);
  function show(on: boolean) {
    panel.show(on);
    if (button.hidden === on) button.hidden = !on;
  }
  function set(width: number, height: number, mark: Mark, text: string, hint: string, aria: string, pressed?: boolean) {
    show(true);
    if (button.getAttribute('aria-label') !== aria) button.setAttribute('aria-label', aria);
    if (pressed === undefined) button.removeAttribute('aria-pressed');
    else if (button.getAttribute('aria-pressed') !== String(pressed)) button.setAttribute('aria-pressed', String(pressed));
    const ink = mark === 'leave' || mark === 'quiet' || mark === 'muted' ? coral
      : mark === 'speaking' || mark === 'mic' ? mint : mark === 'listen' ? silver : gold;
    rim = ink === coral ? '#a65043' : ink === mint ? '#438e80' : ink === gold ? '#bd935b' : '#596570';
    panel.style({ width, height });
    panel.look({ border: hovered ? '#fff2cc' : rim, fill: ink === coral ? ['#522822', '#281517']
      : ink === mint ? ['#154c46', '#0d2626'] : ink === gold ? ['#50391e', '#25180e'] : ['#303b42', '#161c23'] });
    glyph.picture('voice ' + mark, 23, 23, icon(mark, ink));
    copy.show(!!text);
    label.say(text, { face: 'body', size: 15, weight: 700, color: ink, line: 1.1 });
    detail.show(!!hint);
    if (hint) detail.say(hint, { face: 'body', size: 12, color: '#f3e9d6', line: 1.15 });
  }
  return { show, set, button };
}

export function voiceBar(parent: Panel, page: HTMLElement) {
  const root = new Panel(parent, { direction: 'column', gap: 4, padding: 4, border: 1, alignSelf: 'start' },
    { fill: '#100e10f7', radius: 10, border: '#9a774e', shadow: { color: 'rgba(0,0,0,.65)', blur: 8, y: 3 } });
  const row = new Panel(root, { direction: 'row', gap: 4 });
  const more = new Panel(root, { direction: 'row', gap: 4 });
  let next = 0;
  const act = (fn: () => void) => () => { next = 0; fn(); };
  const mic = control(row, page, 'mic', act(() => {
    const state = voiceState();
    if (!state) partyVoice('/voice on');
    else if (state.joining) stopVoice();
    else muteVoice(state.live);
  }));
  const peerIds: string[] = [];
  const partner = (parent: Panel, i: number, key: string) => control(parent, page, key, act(() => {
    const peer = voiceState()?.peers.find(p => p.id === peerIds[i]);
    if (peer) muteVoice(!peer.muted, peer.id);
  }));
  const single = partner(row, 0, 'partner');
  const leave = control(row, page, 'leave', act(stopVoice));
  const group = [0, 1, 2].map(i => partner(more, i, 'partner-' + i));
  const controls = [mic, single, leave, ...group];
  let lastWidth = 0, lastHeight = 0, used = 0;
  function follow(available: number, touch: boolean, scale: number): number {
    const visible = isCoop() && session.peers.size > 0 && session.peers.size <= 3;
    root.show(visible);
    if (!visible) { next = 0; return 0; }
    const height = Math.max(46, touch ? Math.ceil(44 / scale) : 0);
    const width = Math.floor(Math.min(available, 360));
    const now = performance.now();
    if (now < next && lastWidth === width && lastHeight === height) return used;
    lastWidth = width;
    lastHeight = height;
    next = now + 100;
    const state = voiceState();
    const joined = state && !state.joining;
    const peers = joined ? state.peers : [];
    const split = peers.length > 1;
    const size = joined ? width : Math.min(154, width);
    root.style({ width: size });
    used = height + 10 + (split ? height + 4 : 0);
    more.show(split);
    leave.show(!!joined);
    single.show(peers.length === 1);
    group.forEach((item, i) => item.show(split && i < peers.length));
    if (!state) mic.set(size - 10, height, 'join', 'Join voice', 'Open mic', 'Join party voice with an open mic');
    else if (state.joining) mic.set(size - 10, height, 'pending', 'Joining…', 'Cancel', 'Cancel joining voice');
    else {
      const exit = width >= 310 ? 78 : Math.max(48, height);
      const own = split ? width - exit - 14 : Math.floor((width - exit - 18) * 0.47);
      mic.set(own, height, state.live ? 'mic' : 'quiet', state.live ? 'Mic on' : 'Muted',
        state.live ? state.talking ? 'Speaking' : 'Mute' : 'Unmute', state.live ? 'Mute microphone' : 'Unmute microphone', !state.live);
      leave.set(exit, height, 'leave', exit >= 78 ? 'Leave' : '', '', 'Leave voice');
      peers.forEach((peer, i) => {
        peerIds[i] = peer.id;
        const room = split ? Math.floor((width - 10 - (peers.length - 1) * 4) / peers.length) : width - own - exit - 18;
        const tag = Array.from(peer.tag);
        const max = Math.max(2, Math.floor((room - 36) / 9));
        const name = tag.length > max ? tag.slice(0, max - 1).join('') + '…' : peer.tag;
        const status = peer.muted ? 'Muted' : !peer.connected ? 'Away' : peer.talking ? 'Speaking' : 'Listening';
        (split ? group[i] : single).set(room, height, peer.muted ? 'muted' : peer.talking ? 'speaking' : 'listen',
          name, status, (peer.muted ? 'Unmute ' : 'Mute ') + peer.tag, peer.muted);
      });
    }
    return used;
  }
  return { follow, remove: () => controls.forEach(item => item.button.remove()) };
}
