// Exercise a generated sheet with Chromium's test device only. Never open a physical microphone.
import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { unzipSync, strFromU8 } from 'fflate';
import { lowerProcess } from '../lab/node/priority.mjs';

lowerProcess();
const browser = await chromium.launch({
  channel: process.env.LIPS_BROWSER ?? 'msedge', headless: true, timeout: 12000,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve(process.argv[2])).href);
  assert.ok(await page.locator('option').count() > 0);
  assert.ok(await page.locator('#save').isDisabled());
  const text = await page.locator('blockquote').innerText();
  await page.locator('#rec').click();
  await page.locator('#rec.live').waitFor();
  await page.waitForTimeout(Math.max(2500, text.length * 22));
  await page.locator('#rec').click();
  await page.locator('audio').waitFor();
  const [zip] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  const chunks = [];
  for await (const chunk of await zip.createReadStream()) chunks.push(chunk);
  const files = unzipSync(Buffer.concat(chunks));
  const [session] = JSON.parse(strFromU8(files['sessions.json']));
  assert.equal(session.rows[0].text, text);
  const wav = files[session.wav];
  assert.equal(strFromU8(wav.slice(0, 4)), 'RIFF');
  assert.equal(wav.length, 44 + Math.round(session.rows[0].end * 48000));
  assert.deepEqual(errors, []);
  console.log('Test device exported one WAV with the matching script and duration.');
} finally {
  await browser.close();
}
