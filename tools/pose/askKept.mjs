// A command sent to the studio kept up (kept.mjs), where one is, its lines said as they come.
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { ENDS, NOTE } from './places.mjs';

/** The kept studio's note, or null where none is up (one that ended without its goodbye left its note). */
function noted() {
  if (!existsSync(NOTE)) return null;
  const note = JSON.parse(readFileSync(NOTE, 'utf8'));
  try {
    process.kill(note.pid, 0);
    return note;
  } catch {
    rmSync(NOTE, { force: true });
    return null;
  }
}

/** `body` sent to the kept studio, its lines said as they come: what the command ends with, or null with none up. */
export async function askKept(body) {
  const note = noted();
  if (!note) return null;
  const response = await fetch(`http://127.0.0.1:${note.port}/`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`the kept studio refused: ${await response.text()}`);
  let ended = 0;
  let rest = '';
  const decoder = new TextDecoder();
  for await (const chunk of response.body) {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n');
    rest = lines.pop();
    for (const line of lines) {
      if (line.startsWith(ENDS)) ended = Number(line.slice(ENDS.length));
      else console.log(line);
    }
  }
  return ended;
}
