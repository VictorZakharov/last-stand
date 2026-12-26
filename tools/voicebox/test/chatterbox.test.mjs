import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { checkModel, reference, render, setup } from '../chatterbox.mjs';
import recipe from '../village-voices.json' with { type: 'json' };

// PCM from the selected local takes' reference WAVs, independent of WAV metadata.
const samples = {
  bertram: 'c54e52a25c7477470a83c1ad0046aa29d1fc03022bb025631b1f500695df8ec1',
  hollis: 'eee6e003c56f77e0439c55731cc53bd6128ff180cef5aba2c66a345e0b8302b1',
  odo: 'd6914fe95f05171179bda3fe49568321d6173f330fc0cc0186e1111903640e0e',
};

for (const id of Object.keys(samples)) {
  test(id + ' sends the selected sample and settings in one take', async t => {
    const voice = recipe.voices.find(entry => entry.id === id);
    assert.ok(voice);
    const { wav, name } = reference(voice);
    const hash = createHash('sha256').update(wav.subarray(44)).digest('hex');
    assert.equal(hash, samples[voice.id]);
    assert.equal(wav.readUInt32LE(4), wav.length - 8);
    assert.equal(wav.readUInt32LE(40), wav.length - 44);
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(new URL(url).origin, 'http://127.0.0.1:8004');
      assert.equal(options.redirect, 'error');
      calls.push(new URL(url).pathname);
      const { body } = options;
      if (!body) return Response.json({ type: 'original', loaded: true });
      if (body instanceof FormData) {
        const file = body.get('files');
        assert.equal(file.name, name);
        assert.deepEqual(Buffer.from(await file.arrayBuffer()), wav);
        return Response.json({ uploaded_files: [name] });
      }
      const odo = voice.id === 'odo';
      assert.deepEqual(JSON.parse(body), {
        voice_mode: 'clone', reference_audio_filename: name, text: 'Hello!', seed: 1547,
        exaggeration: odo ? 0.62 : 0.5, cfg_weight: odo ? 0.55 : 0.5, temperature: odo ? 0.72 : 0.8,
        language: 'en', speed_factor: 1, output_format: 'wav', split_text: false, stream: false,
      });
      return new Response(wav);
    });
    await checkModel();
    await setup({ wav, name });
    const take = await render(voice, name, 'Hello!');
    if (id === 'hollis') {
      assert.equal(take.readUInt32LE(24), 24000);
      assert.equal(take.readUInt32LE(40), take.length - 44);
      assert.ok(Math.abs(take.length / wav.length - 1.25) < 0.02);
    } else {
      assert.deepEqual(take, wav);
    }
    assert.deepEqual(calls, ['/api/model-info', '/upload_reference', '/tts']);
  });
}

test('reject changed recordings and alternative models', async t => {
  assert.throws(() => reference({ ...recipe.voices[0], sha256: 'changed' }), /Reference changed/);
  t.mock.method(globalThis, 'fetch', async () => Response.json({ type: 'turbo', loaded: true }));
  await assert.rejects(checkModel(), /Original Chatterbox/);
});
