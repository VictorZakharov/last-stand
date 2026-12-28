// A pose script's words (`poseCompiler.ts`): numbers, names and the marks between them, each with the line it's on.

/** One word of a script. */
export interface Token {
  kind: 'number' | 'name' | 'mark' | 'end';
  text: string;
  value: number;
  line: number;
}

/** The marks a script is written with, the longest first so `+=` is read before `+`. */
const MARKS = [
  '**', '+=', '-=', '*=', '<=', '>=', '==', '&&', '||',
  '+', '-', '*', '/', '(', ')', '{', '}', ',', '.', '=', '<', '>', '?', ':', ';',
];

const isDigit = (c: string): boolean => c >= '0' && c <= '9';
const isNameStart = (c: string): boolean => /[A-Za-z_$]/.test(c);
const isNamePart = (c: string): boolean => /[A-Za-z0-9_$]/.test(c);

/** The length of the number at `at` (digits, a point, an exponent). */
function numberLength(text: string, at: number): number {
  const found = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(text.slice(at));
  return found ? found[0].length : 0;
}

/** `text` read into its words; a line's end is a `;` (a statement's end), a `//` starts a comment to the line's end. */
export function lex(text: string): Token[] {
  const tokens: Token[] = [];
  let line = 1;
  let at = 0;
  const push = (kind: Token['kind'], word: string, value = 0): void => {
    tokens.push({ kind, text: word, value, line });
  };
  while (at < text.length) {
    const c = text[at];
    if (c === '\n') {
      push('mark', ';');
      line++;
      at++;
    } else if (c === ' ' || c === '\t' || c === '\r') {
      at++;
    } else if (text.startsWith('//', at)) {
      while (at < text.length && text[at] !== '\n') at++;
    } else if (isDigit(c) || (c === '.' && isDigit(text[at + 1] ?? ''))) {
      const length = numberLength(text, at);
      const word = text.slice(at, at + length);
      push('number', word, Number(word));
      at += length;
    } else if (isNameStart(c)) {
      let end = at + 1;
      while (end < text.length && isNamePart(text[end])) end++;
      push('name', text.slice(at, end));
      at = end;
    } else {
      const mark = MARKS.find((candidate) => text.startsWith(candidate, at));
      if (!mark) throw new Error(`pose script, line ${line}: no word starts with '${c}'`);
      push('mark', mark);
      at += mark.length;
    }
  }
  push('end', '');
  return tokens;
}
