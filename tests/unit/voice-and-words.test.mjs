// What he says and hears: the samples of his voice, and how near a word is to another.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { knownCause } from '../../src/agent/known.js';
import { heardWords } from '../../src/core/heard-words.js';
import { closestVersion } from '../../src/core/sentence-check.js';
import { changesOnlyItsEnd, isMisspelt } from '../../src/lib/spelling.js';
import { encodeWav, loudness, measureVoice, qualityOf, raiseVoice } from '../../src/lib/sound.js';

const RATE = 16000;
/** Silence, one second of voice and silence again, with some noise all the time. */
function recording(voice, noise, seconds = 1) {
  const samples = new Float32Array(RATE * (2 + seconds));
  for (let i = 0; i < samples.length; i++) {
    const isVoice = i >= RATE && i < RATE * (1 + seconds);
    samples[i] = Math.sin(i * 1.7) * noise * 1.4 + (isVoice ? Math.sin(i * 0.2) * voice * 1.4 : 0);
  }
  return samples;
}

test('the voice is found between the silences, with a margin, and it ends at a good level', () => {
  const samples = recording(0.02, 0.0005);
  const measures = measureVoice(samples, RATE);
  assert.ok(measures.from > RATE * 0.6 && measures.from < RATE);
  assert.ok(measures.to > RATE * 2 && measures.to < RATE * 2.4);
  const raised = raiseVoice(samples.slice(measures.from, measures.to), measures.voice);
  assert.ok(loudness(raised) > 0.06);
  assert.ok(Math.max(...raised) <= 0.98);
});

test('it knows if a recording is good enough to judge him', () => {
  const quality = (voice, noise, seconds) => qualityOf(measureVoice(recording(voice, noise, seconds), RATE));
  assert.equal(quality(0.05, 0.001), 'clear');
  assert.equal(quality(0.008, 0.0004), 'quiet');
  assert.equal(quality(0.05, 0.02), 'noisy');
  assert.equal(quality(0, 0.0004), 'nothing');
});

test('the file is a WAV of one channel', () => {
  const view = new DataView(encodeWav(new Float32Array([0, 1, -1]), RATE));
  assert.equal(view.byteLength, 44 + 6);
  assert.equal(view.getUint32(24, true), RATE);
  assert.deepEqual([view.getInt16(46, true), view.getInt16(48, true)], [32767, -32767]);
});

test('a slip of spelling is not another word', () => {
  for (const [typed, want] of [
    ['peolple', 'people'],
    ['teh', 'the'],
    ['recieve', 'receive'],
    ['hous', 'house'],
  ]) {
    assert.ok(isMisspelt(typed, want), typed);
  }
  for (const [typed, want] of [
    ['of', 'to'],
    ['on', 'a'],
    ['shops', 'short'],
    ['his', 'is'],
    ['', 'house'],
  ]) {
    assert.ok(!isMisspelt(typed, want), typed);
  }
  assert.ok(changesOnlyItsEnd('pictures', 'picture') && changesOnlyItsEnd('box', 'boxes'));
  assert.ok(!changesOnlyItsEnd('picture', 'picture'));
});

test('the -s at the end is not a mistake of spelling', () => {
  const [error] = closestVersion('I like the picture.', ['I like the pictures.'], '', true).er;
  assert.equal(error.kind, 'plural or uncountable');
  const attempt = { id: '1', kind: 'listening', item: 'The postcard', given: 'pictures', want: 'picture' };
  const reason = knownCause(attempt, [], { causes: { ear: 'Your ear missed it' } });
  assert.deepEqual([reason.cause, reason.rule_name], ['ear', 'singular and plural']);
});

test('of a sentence that he heard, which words reached him, in order', () => {
  const words = heardWords('the shops were close of the station', 'The shop was close to the old station.');
  assert.deepEqual(
    words.filter((word) => word.isHeard).map((word) => word.word),
    ['The', 'close', 'the', 'station.'],
  );
});
