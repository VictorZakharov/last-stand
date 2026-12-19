// The overhead grid and the world use the same camera fit. Rails stay out of the hit cells.
import type { Sheet } from '../../kit/sheet';
import { finger as px, windowShare } from '../../modalSheet';
import { device } from './board';
import { barHeight, footerHeight, grid, inlineScore, scale, short, stacked, wideBar } from './layout';
import { glyph, horizon, skyHeight, skyWidth } from './art';
import { headerTrim, turnFrame } from './rails';
import { tankard } from './brew';
import { SIDE } from '../../../data/wordwatch';
import type { Seal } from './rules';

const compact = () => innerHeight < 660 || innerWidth < 740;
const tight = () => short() || innerWidth < 740;
const rail = () => px(barHeight());
const unit = (n: number) => px(n * scale());
const size = () => tight() ? px(13) : unit(16);
const gold = '#ffda91', brass = '#af8652', cream = '#fff1d4', silver = '#c4eaff';
const center = { alignItems: 'center', justify: 'center' } as const;
const column = { ...center, direction: 'column' } as const;
const row = { ...center, direction: 'row' } as const;
const stretch = { grow: 1, basis: 0, minWidth: 0 };
const shade = { blur: 26, y: 6, color: 'rgba(0,0,0,.64)' };
const frame = { fill: ['#1d2a32', '#0c121c'] as [string, string], border: brass, radius: 8, shadow: shade };
const text = () => ({ size: size(), line: 1.1, weight: 600, color: cream, align: 'center' as const });
const title = (n: number) => ({ face: 'display' as const, size: unit(n), color: gold, weight: 700 });
const sun = { fill: ['#492924', '#1b1318'] as [string, string], border: '#ca8343' };
const moon = { fill: ['#213556', '#0c1425'] as [string, string], border: '#719cc9' };

export const WORDWATCH: Sheet = [
  { at: '#wordwatch', look: { fill: 'rgba(0,0,0,0)' }, text },
  { at: '.ww-top, .ww-bottom', flex: true, box: () => ({ ...column, position: 'absolute', width: windowShare(1).w,
    height: rail(), gap: px(short() ? 2 : 7) }) },
  { at: '.ww-top', box: () => ({ inset: [0, 0, 'auto', 0], height: rail(), padding: [0, 0, px(3), 0] }),
    paint: headerTrim, look: { shadow: shade } },
  { at: '.ww-top', when: inlineScore, box: () => ({ direction: 'row', gap: px(16) }) },
  { at: '.ww-top.setup', box: () => ({ height: wideBar() ? rail() : stacked() ? px(94) : short() ? px(44) : unit(64) }) },
  { at: '.ww-setup', flex: true, box: () => ({ ...(innerWidth < 430 ? column : row), gap: unit(compact() ? 6 : 18) }) },
  { at: '.ww-setup .ww-score', box: () => ({ padding: [unit(5), unit(10)], border: 1 }),
    look: { fill: '#101922', border: '#665638', radius: 5 }, text: () => ({ size: size() }) },
  { at: '.ww-bottom', box: { inset: ['auto', 0, 0, 0] }, look: { fill: ['rgba(8,6,12,0)', 'rgba(8,6,12,.83)'] } },
  { at: '.ww-console', flex: true, box: e => {
    const giving = e.classList.contains('giving') && !e.classList.contains('viewing');
    const narrow = giving && innerWidth < 560;
    return { ...(narrow ? column : row), width: Math.min(windowShare(.97).w, unit(e.classList.contains('serving') ? 620 : giving ? 722 : e.classList.contains('waiting') ? 380 : 494)),
      height: Math.min(rail() - px(2), unit(82)), gap: unit(narrow ? 2 : tight() ? 7 : 14),
      padding: [0, unit(tight() ? 14 : 24)] };
  }, paint: turnFrame, look: { shadow: shade } },
  { at: '.ww-prompt', flex: true, box: () => ({ ...stretch, direction: 'column', justify: 'center',
    alignItems: 'start', gap: unit(short() ? 1 : 4) }) },
  { at: '.waiting .ww-prompt', box: { grow: 0, basis: 'auto' } },
  // Leave room for the full heading beside Return to board in Room and Tilt.
  { at: '.ww-console.viewing', when: () => !tight(), box: () => ({ minWidth: unit(560) }) },
  { at: '.ww-play', flex: true, box: () => ({ ...row, gap: unit(tight() ? 5 : 9), shrink: 0 }) },
  { at: '.giving .ww-play', box: () => ({ width: innerWidth < 560 ? '100%' : unit(innerWidth < 740 ? 300 : 390) }) },
  { at: '.giving .ww-prompt', when: () => innerWidth < 560, box: { grow: 0, basis: 'auto', alignItems: 'center' } },
  { at: '.ww-tools, .ww-views, .ww-actions, .ww-brand, .ww-tabs, .ww-team-head', flex: true,
    box: () => ({ ...row, gap: px(tight() ? 3 : 8), shrink: 0 }) },
  { at: '.ww-tools', box: () => ({ width: windowShare(.96).w, direction: stacked() ? 'column' : 'row',
    justify: 'center', gap: px(tight() ? 5 : 12) }) },
  { at: '.ww-tools', when: inlineScore, box: { width: 'auto' } },
  { at: '.ww-brand', box: { ...stretch, justify: 'start' } },
  { at: '.ww-nameplate', flex: true, box: () => ({ direction: 'column', alignItems: 'start', gap: unit(3) }) },
  { at: '.ww-views', box: () => ({ padding: px(wideBar() ? 4 : 1), gap: px(2), border: 1 }),
    look: { fill: '#08111b', border: '#665439', radius: 8 } },
  { at: '.ww-actions', when: wideBar, box: () => ({ ...stretch, justify: 'end', gap: unit(2) }) },
  { at: '.ww-title', text: () => ({ ...title(23), spacing: 1 }) },
  { at: '.ww-glyph', box: () => ({ width: unit(21), height: unit(21), shrink: 0 }), paint: glyph },
  { at: '.ww-tools .ww-glyph', box: () => ({ width: unit(18), height: unit(18) }) },
  { at: '.ww-word', box: stretch },
  { at: '.ww-ready, .ww-score, .ww-hint, .ww-pair', text: () => ({ size: tight() ? px(12) : unit(15), color: '#d9d5c8', whole: false }) },
  { at: '.ww-score', flex: true, box: () => ({ ...row, gap: px(tight() ? 6 : 14) }),
    text: () => ({ size: Math.min(size(), px(innerWidth / 29)), color: '#e3d4b6' }) },
  { at: '.ww-place', text: { color: gold } },
  { at: '.ww-tally, .ww-danger', box: () => ({ padding: [0, 0, 0, px(tight() ? 6 : 14)], border: [0, 0, 0, 1] }),
    look: { border: '#776144' } },
  { at: '.ww-danger', text: { color: '#dfcffd' } },
  { at: '.ww-danger.warning', text: { color: '#ffa392' } },
  { at: '.ww-nameplate .ww-score', box: () => ({ gap: unit(9) }), text: () => ({ size: unit(innerWidth < 1070 ? 12 : 14) }) },
  { at: '.ww-nameplate .ww-tally, .ww-nameplate .ww-danger', box: () => ({ padding: [0, 0, 0, unit(9)] }) },
  { at: '.ww-turn', text: () => ({ align: 'start', color: gold, size: tight() ? px(15) : unit(22), whole: false }) },
  { at: '.ww-hint', text: () => ({ align: 'start', color: '#dfdcd2', size: tight() ? px(12) : unit(16) }) },
  { at: '.ww-turn:not(.moon):not(.sun)', text: () => ({ ...title(tight() ? 15 : 21), align: 'start' }) },
  { at: '.ww-button, .ww-word', box: () => ({ ...center, border: 1, padding: [0, tight() ? px(8) : unit(16)],
    height: short() ? px(28) : unit(35), shrink: 0 }), look: { fill: ['#2b3a44', '#18242e'], border: '#58606a', radius: 5 }, text },
  { at: '.ww-tools .ww-button', flex: true, box: () => ({ ...row, gap: unit(6),
    padding: [0, px(innerWidth < 520 && !stacked() ? 3 : tight() ? 8 : 10)], height: short() ? px(28) : unit(37) }),
    text: () => ({ size: innerWidth < 450 && !stacked() ? px(11) : size() }) },
  { at: '.ww-react', look: { border: '#a67c43', fill: ['#49321b', '#251a10'], radius: 6 } },
  { at: '.ww-smile', paint: glyph, box: () => ({ width: unit(tight() ? 17 : 20), height: unit(tight() ? 17 : 20) }) },
  { at: '.ww-pause svg', picture: [20, 20], box: () => ({ width: unit(17), height: unit(17) }) },
  { at: '.ww-react.off', hits: false, look: { opacity: .36 } },
  { at: '.ww-views .ww-button', look: { fill: '#101622', border: '#101622' } },
  { at: '.ww-button.active, .ww-go, .ww-back, .ww-grab, .ww-sip', look: { fill: ['#ffe3a1', '#d7a355'], border: gold }, text: { color: '#211617', weight: 700 } },
  { at: '.ww-button', hover: { lit: 1.2, ring: gold } },
  { at: '.ww-leave, .ww-end', look: { fill: '#402430', border: '#995950' }, text: { color: '#ffd3ba' } },
  { at: '.ww-tools .ww-button', when: wideBar, box: () => ({ height: unit(37), padding: [0, unit(innerWidth < 1060 ? 8 : 14)] }) },
  { at: '.ww-actions .ww-button', when: wideBar, box: () => ({ ...column, height: unit(53),
    width: unit(innerWidth < 1060 ? 55 : 65), gap: unit(3), border: 0, padding: 0 }),
    look: { fill: 'rgba(0,0,0,0)', radius: 5 }, text: () => ({ size: unit(14), color: cream }) },
  { at: '.ww-actions .ww-glyph, .ww-actions .ww-smile', when: wideBar,
    box: () => ({ width: unit(23), height: unit(23) }) },
  { at: '.ww-actions .ww-leave', when: wideBar,
    box: () => ({ border: [0, 0, 0, 1] }), look: { border: '#69513f' }, text: { color: '#ffc4aa' } },
  { at: '.serving .ww-tray', flex: true, box: () => ({ ...row, grow: 1, gap: unit(tight() ? 6 : 12) }) },
  { at: '.ww-cup-info', flex: true, box: () => ({ ...column, ...stretch, alignItems: 'start', gap: unit(2) }) },
  { at: '.ww-cup-title', text: () => ({ ...title(tight() ? 14 : 18), align: 'start', whole: false }) },
  { at: '.ww-cup-status', text: () => ({ size: unit(tight() ? 12 : 15), align: 'start', color: cream }) },
  { at: '.ww-tray .ww-button', box: () => ({ height: unit(tight() ? 30 : 44) }) },
  { at: '.ww-go, .ww-resume', flex: true, box: () => ({ ...row, gap: unit(8),
    padding: [0, unit(tight() ? 10 : 22)], height: unit(tight() ? 30 : 44) }),
    text: () => ({ size: unit(tight() ? 14 : 17) }) },
  { at: '.ww-play .ww-number, .ww-play .ww-word', box: () => ({ height: unit(tight() ? 30 : 44) }) },
  { at: '.ww-play .ww-number', look: { fill: '#233b4a', border: brass }, text: { color: gold } },
  { at: '.ww-word', look: { fill: '#080d16', border: brass }, text: { align: 'start' } },
  { at: '.ww-grid', flex: true, box: () => ({ direction: 'column', position: 'absolute',
    inset: [px(grid().top), 'auto', 'auto', px((innerWidth - grid().w) / 2)], width: px(grid().w), height: px(grid().h) }) },
  { at: '.ww-line', flex: true, box: { direction: 'row', basis: 0, grow: 1 } },
  { at: '.ww-card', box: () => ({ width: px(grid().w / SIDE), height: px(grid().h / SIDE) }) },
  { at: '.ww-banner', flex: true, shut: true, box: () => ({
    ...row, ...stretch, height: unit(86), gap: unit(7), border: 2, padding: unit(4),
  }), look: { ...frame, radius: 12 } },
  { at: '.ww-sky', box: () => ({ width: unit(skyWidth()), height: unit(skyHeight), shrink: 0 }),
    paint: horizon, look: { radius: 8 } },
  { at: '.ww-team.sun, .ww-banner.sun', look: sun },
  { at: '.ww-team.moon, .ww-banner.moon', look: moon },
  { at: '.ww-banner.lit', look: { border: gold } },
  { at: '.ww-count', flex: true, box: () => ({ ...column, width: unit(72), gap: unit(6), shrink: 0 }) },
  { at: '.ww-caption', text: () => title(18) },
  { at: '.ww-total', text: () => ({ size: unit(26), weight: 700 }) },
  { at: '.ww-pair', flex: true, box: () => ({ ...column, ...stretch, gap: unit(1),
    alignItems: 'start', padding: [0, unit(8)], border: [0, 0, 0, 1] }), look: { border: '#a18c6a' } },
  { at: '.moon .ww-pair', box: { border: [0, 1, 0, 0] } },
  { at: '.ww-position', text: () => ({ size: unit(11), color: '#debb88', spacing: 1 }) },
  { at: '.moon .ww-position', text: { color: '#9cbde2' } },
  { at: '.ww-names', flex: true, box: () => ({ ...row, width: '100%', justify: 'start', gap: unit(6) }) },
  { at: '.ww-player', box: { minWidth: 0, maxWidth: '100%' },
    text: () => ({ size: unit(15), color: '#f0e8d7', whole: true }) },
  { at: '.ww-player.current', box: () => ({ padding: [0, unit(5)] }), look: { fill: gold, radius: 4 }, text: { color: '#29170d' } },
  { at: '.ww-bottom.teams', box: () => ({ ...row, gap: unit(3), height: px(footerHeight()), padding: [0, unit(10)] }) },
  { at: '.teams .ww-console', box: () => ({ width: '33.5%', height: unit(90), padding: [0, unit(15)], gap: unit(10) }) },
  { at: '.teams .ww-turn', text: () => ({ size: unit(innerWidth < 1080 ? 18 : 21) }) },
  { at: '.teams .ww-seal', box: () => ({ width: unit(53), height: unit(53) }) },
  { at: '.teams .ww-go', box: () => ({ height: unit(36), padding: [0, unit(12)] }) },
  { at: '.teams .giving', box: () => ({ direction: 'column', gap: unit(4) }) },
  { at: '.teams .giving .ww-prompt', box: { grow: 0, basis: 'auto', alignItems: 'center' } },
  { at: '.teams .giving .ww-play', box: () => ({ width: '100%', gap: unit(5) }) },
  { at: '.teams .giving .ww-number, .teams .giving .ww-word', box: () => ({ height: unit(36), padding: [0, unit(8)] }) },
  { at: '.ww-badge, .ww-mark', box: () => ({ width: unit(38), height: unit(38), shrink: 0 }),
    paint: e => {
      const mark = e.getAttribute('data-mark');
      return { key: 'wordwatch-' + mark, shared: true, size: [120, 120], paint(c) {
        const metal = mark === 'moon' ? silver : gold;
        c.translate(60, 60);
        c.fillStyle = '#151521';
        c.strokeStyle = metal;
        for (const radius of [55, 48]) {
          c.beginPath(); c.arc(0, 0, radius, 0, Math.PI * 2);
          c.lineWidth = radius === 55 ? 3 : 1;
          c.fill(); c.stroke();
        }
        c.fillStyle = metal;
        for (let i = 0; i < 12; i++) {
          c.rotate(Math.PI / 6);
          c.fillRect(-2, 46, 4, 10);
        }
        c.scale(mark === 'star' ? 2.5 : 1.46, mark === 'star' ? 2.5 : 1.46);
        c.translate(-160, -40);
        device(c, mark === 'star' ? undefined : mark as Seal);
      } };
    } },
  { at: '.ww-mark', box: () => ({ width: unit(45), height: unit(45) }) },
  { at: '.ww-seal', box: () => ({ width: unit(tight() ? 32 : 48), height: unit(tight() ? 32 : 48) }) },
  { at: '.ww-flash', flex: true, hits: true, brackets: true, enters: { time: .18, opacity: 0, shift: [0, -10] },
    box: () => {
      const w = Math.min(windowShare(.96).w, unit(350)), h = Math.min(rail() - px(4), unit(56));
      return { ...row, position: 'absolute', width: w, height: h, border: 2, gap: unit(10), padding: [0, unit(14)],
        inset: [(rail() - h) / 2, 'auto', 'auto', (windowShare(1).w - w) / 2] };
    }, look: frame },
  { at: '.ww-flash.sun', look: sun },
  { at: '.ww-flash.moon', look: moon },
  { at: '.ww-flash .ww-badge', box: () => ({ width: unit(short() ? 28 : 38), height: unit(short() ? 28 : 38) }) },
  { at: '.ww-call', flex: true, box: () => ({ ...column, ...stretch }) },
  { at: '.ww-giver', text: () => ({ size: unit(short() ? 11 : 13), color: cream }) },
  { at: '.ww-clue', text: () => ({ ...title(short() ? 17 : 22), whole: true }) },
  { at: '.moon .ww-clue', text: { color: silver } },
  { at: '.ww-amount', text: () => ({ size: unit(short() ? 20 : 26), weight: 700, color: cream }) },
  { at: '.ww-seats, .ww-sheet', flex: true, enters: { time: .18, opacity: 0, shift: [0, 8] }, brackets: true, box: () => ({ direction: 'column', border: 2,
    padding: tight() ? px(10) : unit(22), gap: tight() ? px(5) : unit(12),
    width: Math.min(windowShare(.95).w, unit(690)), maxHeight: windowShare(.94).h }), look: frame },
  { at: '.ww-seats', scrolls: true, box: () => ({
    padding: compact() ? px(9) : unit(19), gap: compact() ? px(4) : unit(10),
    width: Math.min(windowShare(.95).w, unit(762)),
    maxHeight: windowShare(1).h - (stacked() ? px(115) : rail()) * 2 - px(6),
    overflow: 'scroll' }) },
  { at: '.ww-seats > *, .ww-sheet > *, .ww-paper > *, .ww-info > *', box: { shrink: 0 } },
  { at: '.ww-heading', text: () => title(tight() ? 19 : 28) },
  { at: '.ww-roles', flex: true, box: () => ({ direction: 'row', gap: tight() ? px(6) : unit(15) }) },
  { at: '.ww-team', flex: true, box: () => ({ ...stretch, direction: 'column', border: 1,
    alignItems: 'center', gap: compact() ? px(4) : unit(8), padding: [0, 0, compact() ? px(4) : unit(9), 0] }),
    look: { radius: 5 } },
  { at: '.ww-team-head', box: () => ({ width: '100%', height: unit(short() ? 31 : compact() ? 47 : 80),
    justify: 'start', padding: [0, unit(compact() ? 9 : 16)] }), paint: horizon },
  { at: '.together .ww-team-head', box: { justify: 'center' } },
  { at: '.ww-team-name', text: () => title(compact() ? 18 : 26) },
  { at: '.ww-team-head .ww-badge', box: () => ({ width: unit(compact() ? 25 : 44), height: unit(compact() ? 25 : 44) }) },
  { at: '.ww-role', flex: true, box: () => ({ direction: 'column', border: 1, width: '95%', shrink: 0,
    padding: compact() ? px(4) : [unit(9), unit(14)], gap: compact() ? px(2) : unit(3) }),
    look: { fill: ['#293340', '#161e29'], border: '#af9068', radius: 5 }, hover: { lit: 1.24, ring: gold } },
  { at: '.ww-role.mine', ring: gold, look: { fill: ['#364c45', '#192f30'], border: gold } },
  { at: '.ww-role.occupied', look: { fill: '#121924a8', border: '#695c55' } },
  { at: '.ww-job-row', flex: true, box: () => ({ ...row, width: '100%', justify: 'between', gap: unit(compact() ? 4 : 8) }) },
  { at: '.ww-job-title', flex: true, box: () => ({ ...row, gap: unit(6) }) },
  { at: '.ww-job', text: () => ({ ...title(compact() ? 16 : 20), align: 'start' }) },
  { at: '.ww-choice', box: () => ({ padding: [unit(3), unit(compact() ? 5 : 12)] }),
    look: { fill: ['#ffe4a2', '#d49a54'], radius: 4 },
    text: () => ({ size: unit(compact() ? 12 : 14), color: '#331f10' }) },
  { at: '.mine .ww-choice', look: { fill: '#142522' }, text: { color: gold } },
  { at: '.occupied .ww-choice', look: { fill: '#10131a' }, text: { color: '#c3bcb1' } },
  { at: '.ww-task, .ww-claim', box: { width: '100%' }, text: () => ({ size: compact() ? px(12) : unit(15), whole: false,
    align: 'start', color: '#d3d6db', line: 1.15 }) },
  { at: '.ww-limits .ww-claim', box: { width: 'auto' } },
  { at: '.ww-claim', text: { color: gold, weight: 700 } },
  { at: '.ww-claim.empty', text: { color: '#b1b7bd', weight: 500 } },
  { at: '.moon .ww-job, .moon .ww-caption, .moon .ww-team-name, .ww-turn.moon', text: { color: silver } },
  { at: '.ww-cover', flex: true, box: { ...center, position: 'absolute', inset: 0 }, look: { fill: 'rgba(4,6,13,.8)' } },
  { at: '.ww-finale', box: () => ({ width: Math.min(windowShare(.95).w, unit(short() ? 416 : 560)),
    padding: unit(short() ? 9 : 15), gap: unit(short() ? 5 : 12) }) },
  { at: '.ww-finale.sun', look: sun },
  { at: '.ww-finale.moon', look: moon },
  { at: '.ww-finale .ww-team-head', box: () => ({
    height: (Math.min(windowShare(.95).w, unit(short() ? 416 : 560)) - unit(short() ? 22 : 34)) * 156 / 640,
    gap: unit(innerWidth < 460 ? 7 : 13) }), look: { radius: 6 } },
  { at: '.ww-finale .ww-medal', box: () => ({ width: unit(compact() ? 42 : 66), height: unit(compact() ? 42 : 66) }) },
  { at: '.ww-headline', flex: true, box: { direction: 'column', alignItems: 'start', justify: 'center' } },
  { at: '.ww-kicker', text: () => ({ color: cream, size: unit(compact() ? 12 : 15) }) },
  { at: '.ww-outcome', text: () => title(innerWidth < 460 ? 19 : short() ? 24 : 34) },
  { at: '.moon .ww-outcome, .moon .ww-winners', text: { color: silver } },
  { at: '.ww-winners', text: () => ({ ...text(), size: unit(compact() ? 16 : 21), color: gold, whole: false }) },
  { at: '.ww-final-score', box: () => ({ padding: unit(short() ? 5 : 10), border: [1, 0, 1, 0] }),
    look: { fill: '#0c0f1999', border: '#95714b' }, text: () => ({ ...text(), size: unit(compact() ? 16 : 21) }) },
  { at: '.ww-reason', text: () => ({ ...text(), whole: false }) },
  { at: '.ww-final-actions', flex: true, box: () => ({ ...row, gap: unit(10) }) },
  { at: '.ww-final-actions .ww-button', box: stretch },
  { at: '.ww-rematch', look: { fill: ['#ffe3a1', '#d7a355'], border: gold }, text: { color: '#211617', weight: 700 } },
  { at: '.ww-paper', flex: true, scrolls: true, box: () => ({ direction: 'column', gap: unit(10), shrink: 1,
    minHeight: 0, overflow: 'scroll', padding: [px(2), px(5)] }) },
  { at: '.ww-info, .ww-orders, .ww-lesson-text', flex: true, box: () => ({ direction: 'column', gap: unit(9) }) },
  { at: '.ww-lesson', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: unit(10),
    padding: tight() ? px(7) : unit(12), border: 1 }), look: { fill: '#14212b', border: '#3d4c54', radius: 5 } },
  { at: '.ww-lesson .ww-glyph', box: () => ({ width: unit(30), height: unit(30) }) },
  { at: '.ww-lesson.example', look: { fill: '#34271f', border: brass } },
  { at: '.ww-record', flex: true, box: { direction: 'column', border: 1, overflow: 'hidden' },
    look: { fill: '#111e2a', border: '#455767', radius: 6 } },
  { at: '.ww-record-head, .ww-record-pick', flex: true, box: () => ({ direction: 'row', alignItems: 'center',
    gap: unit(9), padding: [unit(6), unit(12)] }) },
  { at: '.ww-record-head', look: { fill: '#382b21' } },
  { at: '.ww-record-head.moon', look: { fill: '#203856' } },
  { at: '.ww-record .ww-badge, .ww-record .ww-glyph', box: () => ({ width: unit(24), height: unit(24) }) },
  { at: '.ww-record-title', box: stretch, text: () => ({ ...text(), color: cream, align: 'start', whole: false }) },
  { at: '.ww-record-head .ww-record-title', text: () => ({ weight: 700, size: size() + unit(2) }) },
  { at: '.ww-record-kind', text: () => ({ ...text(), weight: 700, color: gold }) },
  { at: '.moon .ww-record-kind', text: { color: silver } },
  { at: '.fog .ww-record-kind', text: { color: '#c1cbd5' } },
  { at: '.crow .ww-record-kind', text: { color: '#e2b9f6' } },
  { at: '.ww-lesson-text', box: () => ({ ...stretch, gap: unit(3) }) },
  { at: '.ww-ink, .ww-copy, .ww-order', text: () => ({ ...text(), weight: 500, whole: false, align: 'start', line: 1.25 }) },
  { at: '.ww-ink', text: () => ({ size: size() + unit(2), color: gold, weight: 700 }) },
  { at: '.ww-limits, .ww-reactions', flex: true, box: () => ({ ...row, gap: unit(6) }) },
  { at: '.ww-limit', box: () => ({ width: unit(36), padding: 0 }) },
  { at: '.ww-order', flex: true, box: () => ({ ...row, gap: unit(10), shrink: 0,
    padding: tight() ? px(7) : unit(14), border: 1 }),
    look: { fill: ['#39302a', '#241c1b'], border: '#a97641', radius: 7 }, hover: { lit: 1.18, ring: gold } },
  { at: '.ww-order.cider', look: { fill: ['#273e31', '#172524'], border: '#759960' } },
  { at: '.ww-order.bitter', look: { fill: ['#442734', '#291927'], border: '#a45a62' } },
  { at: '.ww-brew', flex: true, box: { ...stretch, direction: 'column', gap: 4 } },
  { at: '.ww-brew .ww-ink', text: () => ({ ...title(tight() ? 14 : 19), align: 'start', whole: false }) },
  { at: '.ww-buy', box: () => ({ padding: [unit(7), unit(tight() ? 8 : 18)] }),
    look: { fill: ['#ffdea2', '#c19352'], radius: 4 }, text: { color: '#23160d', weight: 700 } },
  { at: '.ww-mug', box: () => ({ width: unit(tight() ? 42 : 68), height: unit(tight() ? 42 : 68) }),
    paint: e => {
      const brew = e.getAttribute('data-brew')!;
      return { key: 'ww-brew-' + brew, size: [128, 128], paint: c => tankard(c, brew) };
    } },
  { at: '.ww-cup-art', box: () => ({ width: unit(tight() ? 30 : 44), height: unit(tight() ? 30 : 44) }) },
  { at: '.ww-gestures', flex: true, box: () => ({ direction: 'column', gap: unit(7), shrink: 0 }) },
  { at: '.table-emote', flex: true, hits: true, box: () => ({ ...column, ...stretch, height: unit(short() ? 68 : 94),
    gap: unit(5), padding: unit(2), border: 1 }),
    look: { fill: ['#44301e', '#211911'], border: '#916e40', radius: 5 },
    text: () => ({ ...title(tight() ? 13 : 16), color: cream, align: 'center', line: 1.1 }),
    hover: { look: { fill: ['#674724', '#362210'], border: gold } } },
  { at: '.table-emote .em-icon', picture: () => [unit(48), unit(48)],
    box: () => ({ width: unit(short() ? 36 : 48), height: unit(short() ? 36 : 48) }) },
  { at: '#wordwatch.typing .ww-bottom', box: () => ({ inset: [rail(), 0, 'auto', 0] }) },
];
