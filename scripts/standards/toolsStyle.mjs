// The three measurable rules for tools. Keep a separate allowance per file and per rule.
import { parseSync, Visitor } from 'rolldown/utils';

const LIMIT = 120;
const labels = { long: 'line over 120 characters', packed: 'second statement on a line', bare: 'export without a comment' };

export const isTool = file => /^tools\/.*\.(mjs|js|ts)$/.test(file);

/** Lines of one file over the limit, with a second statement on them, or exporting something with no comment. */
export function faultsOf(file, source) {
  const { program, comments } = parseSync(file, source);
  const lineStarts = [0];
  for (let at = source.indexOf('\n'); at >= 0; at = source.indexOf('\n', at + 1)) lineStarts.push(at + 1);
  const lineOf = (offset) => lineStarts.findLastIndex((start) => start <= offset) + 1;
  const long = source.split(/\r?\n/).flatMap((line, index) => ([...line].length > LIMIT ? [index + 1] : []));
  const packed = new Set();
  const readList = (statements) => statements.slice(1).forEach((statement, index) => {
    if (lineOf(statement.start) === lineOf(statements[index].end)) packed.add(lineOf(statement.start));
  });
  new Visitor({
    Program: (node) => readList(node.body),
    BlockStatement: (node) => readList(node.body),
    SwitchCase: (node) => readList(node.consequent),
  }).visit(program);
  const described = (node) => comments.some((comment) => (
    comment.end <= node.start && source.slice(comment.end, node.start).trim() === ''
  ));
  const bare = program.body
    .filter((node) => node.type === 'ExportNamedDeclaration' && node.declaration && !described(node))
    .map((node) => lineOf(node.start));
  return { file, long, packed: [...packed], bare };
}


/** Compare a tool to its previous path on the base, or to a clean file on addition. */
export function styleFindings(file, source, previous) {
  const before = faultsOf(file, previous ?? '');
  const after = faultsOf(file, source);
  return Object.entries(labels).flatMap(([key, message]) => {
    if (after[key].length <= before[key].length) return [];
    return after[key].map(line => ({
      file: file + ':' + line, rule: 'tools-style',
      message: message + ' (' + after[key].length + ' in file, previously ' + before[key].length + ')',
    }));
  });
}

/** The old and current path of each changed tool in a NUL-delimited Git name-status diff. */
export function changedTools(diff) {
  const fields = diff.split('\0');
  const changes = [];
  for (let i = 0; fields[i];) {
    const status = fields[i++];
    const old = fields[i++];
    const file = status.startsWith('R') ? fields[i++] : old;
    if (status !== 'D' && isTool(file)) {
      changes.push({ file, previous: status === 'A' || !isTool(old) ? null : old });
    }
  }
  return changes;
}
