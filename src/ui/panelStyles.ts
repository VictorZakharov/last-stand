// Data only. Vite emits these rules into the page. The kit consumes the same declarations.
import type { PanelRule } from '../engine/pkg/runtime/panelSheet.ts';

const ink = 'var(--ink)', dim = 'var(--ink-dim)';
export const SMALL_VIEW = '(max-height: 520px)';
export const ART = { width: 240, height: 144 }, SMALL_ART = { width: 160, height: 96 };

export const artifact: PanelRule[] = [
  { at: '#artifact .af-box', box: { width: 420, alignItems: 'center', gap: 8, padding: [22, 26] },
    short: { box: { gap: 4, padding: [12, 26] } } },
  { at: '.af-kicker', text: { face: 'display', weight: 700, size: 13, line: 1.2, spacing: 2, upper: true,
    color: '#ffc85a' } },
  { at: '.af-art', box: ART, short: { box: SMALL_ART } },
  { at: '.af-name', text: { face: 'display', weight: 900, size: 24, line: 1.15, color: 'var(--accent)' } },
  { at: '.af-does', text: { size: 15, line: 1.4, color: ink, align: 'center' } },
  { at: '.af-where', text: { size: 13, line: 1.4, italic: true, color: dim, align: 'center' } },
  { at: '.af-quest', box: { margin: [4, 0, 0, 0] }, text: { face: 'body', weight: 600, size: 12, line: 1.3,
    spacing: 0.7, upper: true, color: '#9fe6a0', align: 'center' } },
  { at: '.af-ok', box: { margin: [6, 0, 0, 0], minWidth: 160 }, touchHeight: 44 },
];

export const inProgress: PanelRule[] = [
  { at: '#in-progress .ip-box', box: { width: 500, gap: 10, padding: [22, 26] }, fit: [0.94, 0],
    short: { box: { gap: 6, padding: [14, 18] } } },
  { at: '#in-progress .sm-title', short: { text: { size: 24 } } },
  { at: '#in-progress .ip-what', text: { size: 17, line: 1.4, color: ink, align: 'center' } },
  { at: '#in-progress .ip-then', text: { size: 14, line: 1.4, color: dim, align: 'center' } },
  { at: '#in-progress .ip-buttons', flex: true, box: { direction: 'row', wrap: true, gap: 10, justify: 'center',
    margin: [4, 0, 0, 0] } },
  { at: '#in-progress .ip-buttons .btn', box: { grow: 1, shrink: 1, basis: 170, maxWidth: 240 }, touchHeight: 44 },
];

export const trials: PanelRule[] = [
  { at: '#trials .tr-box', box: { width: 564, alignItems: 'center', gap: 7, padding: [22, 24] }, fit: [1, 24],
    short: { box: { gap: 3, padding: [9, 18] } } },
  { at: '.tr-kicker', text: { face: 'display', weight: 700, size: 13, line: 1.2, spacing: 2, upper: true,
    color: '#8fe4ff' } },
  { at: '.tr-name', text: { face: 'display', weight: 900, size: 25, line: 1.2, color: '#ffe0a3', align: 'center' },
    short: { text: { size: 22 } } },
  { at: '.tr-who', text: { size: 16, line: 1.3, color: ink, align: 'center' } },
  { at: '.tr-vault', flex: true, box: { alignSelf: 'stretch', justify: 'center', alignItems: 'center', height: 122 },
    short: { box: { height: 74 } } },
  { at: '.tr-art', box: { width: 92, height: 92 }, short: { box: { width: 56, height: 56 } } },
  { at: '.tr-earn', text: { face: 'display', weight: 700, size: 17, line: 1.2, color: '#97f1e4', align: 'center' } },
  { at: '.tr-says', text: { size: 15, line: 1.3, color: '#cfdfeb', align: 'center' } },
  { at: '.tr-record', flex: true, box: { direction: 'row', alignSelf: 'stretch', alignItems: 'center', gap: 12,
    margin: [12, 0, 0, 0] }, short: { box: { margin: [4, 0, 0, 0] } },
    text: { size: 13, weight: 700, line: 1.25, upper: true, spacing: 1, color: '#a7dcea' } },
  { at: '.tr-rule', box: { grow: 1, height: 1 }, look: { fill: '#47616c' } },
  { at: '.tr-roster', flex: true, box: { direction: 'row', alignSelf: 'stretch', gap: 6 } },
  { at: '.tr-slot', flex: true, box: { direction: 'column', alignItems: 'center', gap: 3, grow: 1, basis: 0,
    minWidth: 0 }, short: { box: { gap: 1 } }, text: { align: 'center', size: 14, line: 1.2, color: '#cfdfeb' } },
  { at: '.tr-crest', flex: true, box: { alignSelf: 'stretch', justify: 'center', alignItems: 'center', height: 68 },
    short: { box: { height: 44 } } },
  { at: '.tr-icon', box: { width: 50, height: 50 }, short: { box: { width: 32, height: 32 } } },
  { at: '.tr-class', text: { face: 'display', size: 16, weight: 700, color: '#ffe0a3' } },
  { at: '.tr-slot.current .tr-class', text: { color: '#9bebff' } },
  { at: '.tr-result', text: { size: 13, color: '#a0b5c5' } },
  { at: '.tr-slot .won', text: { color: '#9fffe8' } },
  { at: '.tr-shut', box: { margin: [2, 0, 0, 0], padding: [6, 10], border: 1 },
    look: { fill: 'rgba(20,40,52,.6)', border: 'rgba(111,216,255,.4)', radius: 3 },
    text: { size: 13, line: 1.35, color: '#cfefff', align: 'center' } },
  { at: '.tr-buttons', flex: true, box: { direction: 'row', gap: 10, justify: 'center', margin: [6, 0, 0, 0],
    shrink: 0 } },
  { at: '.tr-buttons .btn', box: { minWidth: 140 }, touchHeight: 44 },
  { at: '.tr-buttons .tr-begin', box: { minWidth: 230 }, look: { fill: ['#88602a', '#472d10'] } },
  { at: '.tr-buttons .tr-leave', look: { fill: ['#263643', '#111c27'] } },
];
