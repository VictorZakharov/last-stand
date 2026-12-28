// The party's voice controls share the chat's safe corner, but never scroll or fade with its history.
import { isCoop } from '../net/role';
import { partyVoice, session } from '../net/session';
import { muteVoice, stopVoice, voiceState } from '../net/voice';
import { Panel } from './kit/panel';
import { pressable, standIn } from './kit/press';
import { HUD_INSET } from './hudLook';
import { measure, type TextStyle } from './overlay/paint';

type Mark = 'join' | 'mic' | 'live' | 'quiet' | 'speaking' | 'listen' | 'away' | 'muted' | 'leave' | 'pending';
const gold = '#ffda90', mint = '#8dffce', coral = '#ffab94';
const title: TextStyle = { face: 'body', size: 17, weight: 700, color: '#fff0cf', line: 1.1 };
const hintStyle: TextStyle = { face: 'body', size: 13, color: '#e4c99e', line: 1.1 };

function icon(mark: Mark, ink: string) {
  return (c: CanvasRenderingContext2D): void => {
    c.save();
    // A small light inside the brass rim. Only the two speaking marks light green.
    const light = c.createLinearGradient(0, 1, 0, 33);
    light.addColorStop(0, ink === mint ? '#20604a' : ink === coral ? '#782f22' : '#53371b');
    light.addColorStop(1, ink === mint ? '#0a241e' : ink === coral ? '#2d100d' : '#1b1007');
    c.beginPath();
    c.arc(17, 17, 16, 0, Math.PI * 2);
    c.fillStyle = light;
    c.fill();
    c.lineWidth = 1.25;
    c.strokeStyle = ink === mint ? '#61ca9b' : ink === coral ? '#c3674d' : '#b28a51';
    c.stroke();
    c.translate(7, 7);
    c.scale(20 / 24, 20 / 24);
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
    } else if (mark === 'listen' || mark === 'muted' || mark === 'away') {
      c.fill(new Path2D('M2 9H6L12 4V20L6 15H2Z'));
      if (mark !== 'away') c.stroke(new Path2D(mark === 'muted'
        ? 'M16 9L22 15M22 9L16 15' : 'M16 8Q20 12 16 16M19 5Q26 12 19 19'));
    } else if (mark === 'pending') {
      c.stroke(new Path2D('M12 2A10 10 0 1 0 22 12M12 6V12L16 14'));
    } else {
      c.stroke(new Path2D('M5 10A7 7 0 0 0 19 10M12 17V22M9 22H15'));
      if (mark === 'quiet') c.stroke(new Path2D('M9 5A3 3 0 0 1 15 5V9M9 10Q9 13 12 13M3 3L21 21'));
      else c.fill(new Path2D('M8.5 5.5A3.5 3.5 0 0 1 15.5 5.5V10A3.5 3.5 0 0 1 8.5 10Z'));
      if (mark === 'live') c.stroke(new Path2D('M1 7V12M23 7V12'));
    }
    c.restore();
  };
}

/** Fit the real font, including wide names and the fallback face. Keep the full tag on the mirror. */
function fit(text: string, room: number): string {
  if (measure(text, title).w <= room) return text;
  const letters = Array.from(text);
  while (letters.length) {
    letters.pop();
    const cut = letters.join('') + '…';
    if (measure(cut, title).w <= room) return cut;
  }
  return '';
}

function control(parent: Panel, page: HTMLElement, key: string, action: () => void) {
  const button = document.createElement('button');
  button.type = 'button';
  button.hidden = true;
  button.dataset.voice = key;
  button.addEventListener('click', action);
  button.addEventListener('keydown', e => e.stopPropagation());
  page.append(button);
  const panel = new Panel(parent, {
    direction: 'row', gap: 6, border: 1, alignItems: 'center', justify: 'center', overflow: 'hidden',
  }, { radius: 5 });
  const glyph = new Panel(panel, { width: 34, height: 34, shrink: 0 });
  const copy = new Panel(panel, { direction: 'column', alignItems: 'start', minWidth: 0, overflow: 'hidden' });
  const label = new Panel(copy), detail = new Panel(copy);
  pressable({ panel, mirror: button, keepsFocus: true, shows(state) {
    panel.look({ border: state === 'none' ? '#00000000' : '#ebc486',
      fill: state === 'hover' ? '#ffce7420' : state === 'down' ? '#00000070' : '#00000000' });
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
      : mark === 'speaking' || mark === 'live' ? mint : mark === 'away' ? '#baa995' : gold;
    panel.style({ width, height });
    glyph.picture('voice ' + mark, 34, 34, icon(mark, ink), true);
    const room = width - 50;
    const name = fit(text, room);
    copy.show(!!name);
    label.say(name, ink === coral ? { ...title, color: coral } : title);
    detail.show(!!hint && measure(hint, hintStyle).w <= room);
    if (hint) detail.say(hint, hintStyle);
  }
  return { show, set, button };
}

export function voiceBar(parent: Panel, page: HTMLElement) {
  const root = new Panel(parent, { direction: 'column', gap: 2, padding: 2, border: 1, alignSelf: 'start' },
    { ...HUD_INSET, border: '#bd9158', radius: 9 });
  const strip = () => new Panel(root, { direction: 'row', alignItems: 'center' });
  const divider = (strip: Panel) => new Panel(strip, { width: 1, height: 26, shrink: 0 }, { fill: '#cfa36377' });
  const row = strip(), more = strip();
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
  const besideMic = divider(row);
  const single = partner(row, 0, 'partner');
  const besideLeave = divider(row);
  const leave = control(row, page, 'leave', act(stopVoice));
  const gaps: Panel[] = [];
  const group = [0, 1, 2].map(i => {
    if (i) gaps.push(divider(more));
    return partner(more, i, 'partner-' + i);
  });
  const controls = [mic, single, leave, ...group];
  let lastWidth = 0, lastHeight = 0, used = 0;
  function follow(available: number, touch: boolean, scale: number): number {
    const visible = isCoop() && session.peers.size > 0 && session.peers.size <= 3;
    root.show(visible);
    if (!visible) {
      if (used) controls.forEach(item => item.show(false));
      next = used = 0;
      return 0;
    }
    const height = Math.max(42, touch ? Math.ceil(44 / scale) : 0);
    const width = Math.floor(Math.min(available, 320));
    const now = performance.now();
    if (now < next && lastWidth === width && lastHeight === height) return used;
    lastWidth = width;
    lastHeight = height;
    next = now + 100;
    const state = voiceState();
    const joined = state && !state.joining;
    const peers = joined ? state.peers : [];
    const split = peers.length > 1;
    const size = joined ? width : Math.min(148, width);
    root.style({ width: size });
    used = height + 6 + (split ? height + 2 : 0);
    more.show(split);
    besideMic.show(peers.length === 1);
    besideLeave.show(!!joined);
    gaps.forEach((gap, i) => gap.show(i + 1 < peers.length));
    leave.show(!!joined);
    single.show(peers.length === 1);
    group.forEach((item, i) => item.show(split && i < peers.length));
    if (!state) mic.set(size - 6, height, 'join', 'Join voice', 'Open mic', 'Join party voice with an open mic');
    else if (state.joining) mic.set(size - 6, height, 'pending', 'Joining…', 'Cancel', 'Cancel joining voice');
    else {
      const exit = width >= 310 ? 98 : Math.max(48, height);
      const pair = width - exit - 8;
      const own = peers.length === 1 ? Math.min(106, Math.floor(pair / 2)) : width - exit - 7;
      mic.set(own, height, !state.live ? 'quiet' : state.talking ? 'live' : 'mic', state.live ? 'Mic on' : 'Muted',
        '', state.live ? 'Mute microphone' : 'Unmute microphone', !state.live);
      leave.set(exit, height, 'leave', exit >= 98 ? 'Leave' : '', '', 'Leave voice');
      peers.forEach((peer, i) => {
        peerIds[i] = peer.id;
        const room = split ? Math.floor((width - 6 - (peers.length - 1)) / peers.length) : pair - own;
        const mark = peer.muted ? 'muted' : !peer.connected ? 'away' : peer.talking ? 'speaking' : 'listen';
        (split ? group[i] : single).set(room, height, mark, peer.tag, mark === 'away' ? 'Away' : '',
          (peer.muted ? 'Unmute ' : 'Mute ') + peer.tag, peer.muted);
      });
    }
    return used;
  }
  return { follow, remove: () => controls.forEach(item => item.button.remove()) };
}
