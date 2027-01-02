// A voice for the fake microphone of the tests: sound that goes up and down like syllables. Nobody has to understand it.
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodeWav } from '../../src/lib/sound.js';

const RATE = 16000;
const SECONDS = 4;

export function fakeVoice() {
  const samples = Float32Array.from({ length: RATE * SECONDS }, (_, i) => {
    const syllable = Math.max(0, Math.sin((i / RATE) * 2 * Math.PI * 2.5));
    return Math.sin((i / RATE) * 2 * Math.PI * 180) * syllable * 0.3;
  });
  const path = join(tmpdir(), 'word-gym-voice.wav');
  writeFileSync(path, Buffer.from(encodeWav(samples, RATE)));
  return path;
}
