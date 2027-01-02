// Static glyph-strip atlas for numeric combat floaters (ui/overlay): paints each style's digits and symbols
// (`0123456789+-!`) once into a single shared atlas slot, then composes every floating number as instanced quads
// (`Label.showParts`) with zero per-hit canvas repaints or GPU texture uploads.
import { Label, ORDER, onFontLoad, type LabelParts, type LabelQuad } from './layer';
import { drawText, measure, type Measured, type TextStyle } from './paint';
import { noteFirstUse } from '../../perf/firstUses';
import { glyphRun } from '../../engine/crowd';

/** Characters baked into each numeric glyph strip. */
const GLYPHS = '0123456789+-!';
/** Extra transparent margin (art px) around each glyph cell so linear filtering never samples a neighbour. */
const CELL_MARGIN = 1;
let layout = new Float64Array(48);

interface GlyphCell {
  /** Left edge of this glyph's padded cell inside the strip (art px). */
  sx: number;
  /** Width of this glyph's padded cell (art px). */
  sw: number;
  /** Horizontal advance of the character (art px). */
  advance: number;
  /** Measured glyph metrics. */
  measured: Measured;
}

interface GlyphStrip {
  label: Label;
  style: TextStyle;
  cells: Map<string, GlyphCell>;
  metrics: Float64Array;
  runs: Map<string, LabelParts>;
  pad: number;
  lineH: number;
  ascent: number;
  h: number;
}

interface CachedWord {
  label: Label;
  text: string;
  style: TextStyle;
  measured: Measured;
  pad: number;
}

const strips = new Map<string, GlyphStrip>();
const wordCache = new Map<string, CachedWord>();

function populateStrip(strip: GlyphStrip): void {
  const { style, cells, pad } = strip;
  cells.clear();
  strip.runs.clear();
  let cursor = 0;
  let lineH = 0;
  let ascent = 0;
  for (let i = 0; i < GLYPHS.length; i++) {
    const ch = GLYPHS[i];
    const measured = measure(ch, style);
    if (measured.h > lineH) lineH = measured.h;
    if (measured.ascent > ascent) ascent = measured.ascent;
    const sw = Math.ceil(measured.w) + (pad + CELL_MARGIN) * 2;
    cells.set(ch, { sx: cursor, sw, advance: measured.w, measured });
    strip.metrics.set([measured.w, cursor, sw], ch.charCodeAt(0) * 3);
    cursor += sw;
  }
  strip.lineH = lineH;
  strip.ascent = ascent;
  strip.h = lineH + pad * 2;
  strip.label.show({
    w: cursor,
    h: strip.h,
    paint(c, scale) {
      for (const cell of cells.values()) {
        drawText(c, cell.measured, cell.sx + pad + CELL_MARGIN, pad, style, scale);
      }
    },
  });
}

function populateWord(entry: CachedWord): void {
  const measured = measure(entry.text, entry.style);
  entry.measured = measured;
  const { pad, style } = entry;
  entry.label.show({
    w: measured.w + pad * 2,
    h: measured.h + pad * 2,
    paint(c, scale) {
      drawText(c, measured, pad, pad, style, scale);
    },
  });
}

onFontLoad(() => {
  for (const s of strips.values()) populateStrip(s);
  for (const w of wordCache.values()) populateWord(w);
});

/** Whether `text` can be composed purely from the numeric glyph strip. */
export function isNumericFloater(text: string): boolean {
  if (!text.length) return false;
  for (let i = 0; i < text.length; i++) {
    if (!GLYPHS.includes(text[i])) return false;
  }
  return true;
}

/** each list of shadows a style has had, as its key's words: the lists are few and shared, a key is made a hit */
const shadowKeys = new WeakMap<object, string>();
function shadowKey(shadows: TextStyle['shadows']): string {
  if (!shadows) return '';
  let key = shadowKeys.get(shadows);
  if (key === undefined) {
    key = shadows.map((shadow) => `${shadow.x},${shadow.y},${shadow.blur},${shadow.color}`).join(';');
    shadowKeys.set(shadows, key);
  }
  return key;
}

/** (its shadows too: Very low's thin rim and the other levels' soft one are strips of their own, or whichever was
 *  painted first was drawn at every level after) */
function styleKey(s: TextStyle): string {
  return `${s.face}|${s.weight ?? 400}|${s.size}|${s.color}|${shadowKey(s.shadows)}`;
}

function shadowPad(s: TextStyle): number {
  return Math.ceil(Math.max(...(s.shadows ?? []).map((sh) => sh.blur + Math.abs(sh.y)), 0));
}

function stripFor(style: TextStyle): GlyphStrip {
  const key = styleKey(style);
  const existing = strips.get(key);
  if (existing) return existing;
  const label = new Label(ORDER.float);
  label.shown = false;
  const made: GlyphStrip = {
    label, style, cells: new Map(), pad: shadowPad(style), lineH: 0, ascent: 0, h: 0,
    metrics: new Float64Array(128 * 3), runs: new Map(),
  };
  populateStrip(made);
  strips.set(key, made);
  noteFirstUse(`the digits of ${style.size} px ${style.color}`);
  return made;
}

/** `label` painted into the atlas at `ratio` if it isn't, before anything drawn asks for it. */
function paintAhead(label: Label, ratio: number): void {
  if (!label.isPainted(ratio)) label.paint(ratio);
}

/** A step of readying `style`'s digits at `ratio` before a number asks for them, a frame's share each: laid out, then
 *  painted. Whether it was the last. */
export function readyDigits(style: TextStyle, ratio: number): boolean {
  const laidOut = strips.has(styleKey(style));
  const { label } = stripFor(style);
  if (laidOut) paintAhead(label, ratio);
  return laidOut;
}

/** The same for a labelled number: its `word` over its digits. */
export function readyLabelled(word: string, style: TextStyle, headStyle: TextStyle, ratio: number): boolean {
  if (!readyDigits(style, ratio)) return false;
  paintAhead(cachedWord(word, headStyle).label, ratio);
  return true;
}

/** Every strip and word let go, as before any number showed (a lab canary's). */
export function forgetGlyphs(): void {
  for (const strip of strips.values()) strip.label.remove();
  for (const word of wordCache.values()) word.label.remove();
  strips.clear();
  wordCache.clear();
}

function cachedWord(text: string, style: TextStyle): CachedWord {
  const key = `${text}|${styleKey(style)}`;
  const existing = wordCache.get(key);
  if (existing) return existing;
  const label = new Label(ORDER.float);
  label.shown = false;
  const made: CachedWord = {
    label, text, style, measured: { text, w: 0, h: 0, ascent: 0 }, pad: shadowPad(style),
  };
  populateWord(made);
  wordCache.set(key, made);
  noteFirstUse(`the word ${text}`);
  return made;
}

/** A fixed caption repeated across several drops can share its one painted slot. */
export function captionParts(text: string, style: TextStyle): LabelParts {
  const { label, measured, pad } = cachedWord(text, style);
  const w = measured.w + 2 * pad, h = measured.h + 2 * pad;
  return { w, h, quads: [{ source: label, x: 0, y: 0, w, h }], refresh: () => captionParts(text, style) };
}

/** Composed quads for a plain numeric floating label (`text` in `0123456789+-!`). */
export function numericFloatParts(text: string, style: TextStyle): LabelParts {
  const strip = stripFor(style);
  const known = strip.runs.get(text);
  if (known) return known;
  if (text.length * 3 > layout.length) layout = new Float64Array(text.length * 3);
  const textW = glyphRun(text, strip.metrics, layout);
  if (textW < 0) throw Error('Missing numeric glyph');
  const quads: LabelQuad[] = [];
  for (let i = 0; i < text.length * 3; i += 3) {
    const sw = layout[i + 2];
    quads.push({ source: strip.label, x: layout[i] - CELL_MARGIN, y: 0, w: sw, h: strip.h,
      sx: layout[i + 1], sy: 0, sw, sh: strip.h });
  }
  const parts: LabelParts = { w: textW + strip.pad * 2, h: strip.h, quads, refresh: () => numericFloatParts(text, style) };
  if (strip.runs.size >= 128) strip.runs.delete(strip.runs.keys().next().value!);
  strip.runs.set(text, parts);
  return parts;
}

/** Composed quads for a labelled number (a headshot's, a backstab's): its cached `word` over glyph-strip digits. */
export function labelledFloatParts(
  word: string,
  text: string,
  style: TextStyle,
  headStyle: TextStyle,
  caps: number,
  gap: number,
): LabelParts {
  const strip = stripFor(style);
  const top = cachedWord(word, headStyle);
  const number = numericFloatParts(text, style);
  const numW = number.w - strip.pad * 2;
  const pad = Math.max(strip.pad, top.pad);
  const w = Math.max(top.measured.w, numW) + pad * 2;
  const labelBase = pad + 2 + headStyle.size * caps;
  const numberBase = labelBase + headStyle.size * gap + style.size * caps;
  const h = numberBase + (strip.lineH - strip.ascent) + pad;

  const quads: LabelQuad[] = [
    {
      source: top.label,
      x: (w - top.measured.w) / 2 - top.pad,
      y: labelBase - top.measured.ascent - top.pad,
      w: top.measured.w + top.pad * 2,
      h: top.measured.h + top.pad * 2,
    },
  ];
  const numLeft = (w - numW) / 2 - strip.pad;
  const numTop = numberBase - strip.ascent - strip.pad;
  for (const q of number.quads) quads.push({ ...q, x: numLeft + q.x, y: numTop });
  return { w, h, quads, refresh: () => labelledFloatParts(word, text, style, headStyle, caps, gap) };
}
