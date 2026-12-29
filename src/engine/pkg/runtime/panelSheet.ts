// One typed set of declarations for an engine panel and its accessible page mirror.
// Only the build imports panelCss. The frame never parses CSS or measures the DOM.
type Align = 'center' | 'stretch';
type Edges = number | [number, number] | [number, number, number, number];
interface Box {
  width?: number;
  height?: number;
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  direction?: 'row' | 'column';
  wrap?: boolean;
  alignSelf?: Align;
  alignItems?: Align;
  justify?: 'center';
  padding?: Edges;
  margin?: Edges;
  gap?: number;
  grow?: number;
  shrink?: number;
  basis?: number;
  border?: number;
}
interface Text {
  size?: number;
  face?: 'display' | 'body';
  weight?: number;
  line?: number;
  spacing?: number;
  italic?: boolean;
  upper?: boolean;
  align?: 'center';
  color?: string;
}
interface Paint { fill?: string | [string, string]; radius?: number; border?: string }
interface Style { box?: Box; text?: Text; look?: Paint }

export interface PanelRule extends Style {
  at: string;
  flex?: boolean;
  short?: Style;
  /** Window fraction and inset in layout units. Requires a nominal width. */
  fit?: [number, number];
  /** Minimum size in CSS pixels, independent of the panel's scale. */
  touchHeight?: number;
}

interface Screen {
  short(): boolean;
  touch(): boolean;
  width(): number;
  pixels(px: number): number;
  color(value: string): string;
}

/** Compile once. Only responsive declarations depend on the current viewport. */
export function panelRules(source: readonly PanelRule[], screen: Screen) {
  return source.map(({ at, box, text, look, flex, fit, short, touchHeight }) => {
    const base = { ...box, ...short?.box };
    const smallText = { ...text, ...short?.text };
    const smallLook = { ...look, ...short?.look };
    return {
      at, flex,
      box: short?.box || fit || touchHeight ? () => {
        const out = { ...(short?.box && screen.short() ? base : box) };
        if (fit) out.width = Math.min(out.width!, screen.width() * fit[0] - fit[1]);
        if (touchHeight && screen.touch()) out.minHeight = screen.pixels(touchHeight);
        return out;
      } : box,
      text: short?.text || text?.color?.startsWith('var(') ? () => {
        const style = short?.text && screen.short() ? smallText : text ?? {};
        return style.color ? { ...style, color: screen.color(style.color) } : style;
      } : text,
      look: short?.look ? () => screen.short() ? smallLook : look ?? {} : look,
    };
  });
}

function declarations({ box: b = {}, text: t = {}, look: l = {} }: Style): string {
  const css: string[] = [];
  function put(key: string, v?: number | string) {
    if (v !== undefined) css.push(key + ':' + v);
  }
  function length(key: string, value?: Edges) {
    if (value === undefined) return;
    put(key, (Array.isArray(value) ? value : [value]).map(n => n + 'px').join(' '));
  }
  length('width', b.width);
  length('height', b.height);
  length('min-width', b.minWidth);
  length('max-width', b.maxWidth);
  length('min-height', b.minHeight);
  length('padding', b.padding);
  length('margin', b.margin);
  length('gap', b.gap);
  put('flex-direction', b.direction);
  if (b.wrap != null) put('flex-wrap', b.wrap ? 'wrap' : 'nowrap');
  put('align-items', b.alignItems);
  put('align-self', b.alignSelf);
  put('justify-content', b.justify);
  put('flex-grow', b.grow);
  put('flex-shrink', b.shrink);
  length('flex-basis', b.basis);
  if (b.border != null) { length('border-width', b.border); put('border-style', 'solid'); }
  length('font-size', t.size);
  length('letter-spacing', t.spacing);
  if (t.face) put('font-family', 'var(--font-' + t.face + ')');
  put('font-weight', t.weight);
  put('line-height', t.line);
  if (t.italic != null) put('font-style', t.italic ? 'italic' : 'normal');
  if (t.upper != null) put('text-transform', t.upper ? 'uppercase' : 'none');
  put('text-align', t.align);
  put('color', t.color);
  length('border-radius', l.radius);
  put('border-color', l.border);
  put('background', Array.isArray(l.fill) ? 'linear-gradient(' + l.fill.join(',') + ')' : l.fill);
  return css.join(';');
}

/** Keep declaration order, including media rules, identical to the panel cascade. */
export function panelCss(source: readonly PanelRule[], shortQuery: string, scale: string): string {
  return source.map(rule => {
    const { at, flex, short, fit, touchHeight } = rule;
    if (fit && rule.box?.width == null) throw new Error(at + ' needs a width to fit');
    let css = at + '{' + (flex ? 'display:flex;' : '') + declarations(rule);
    if (fit) css += ';max-width:calc(' + fit[0] * 100 + 'vw / ' + scale + ' - ' + fit[1] + 'px)';
    css += '}';
    if (short) css += '@media ' + shortQuery + '{' + at + '{' + declarations(short) + '}}';
    if (touchHeight) css += 'body.touch ' + at + '{min-height:calc(' + touchHeight + 'px / ' + scale + ')}';
    return css;
  }).join('\n');
}
