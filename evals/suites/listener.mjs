// Does it write what was said, with its mistakes? The voices are synthetic, and they read English with a Spanish accent.
import { readFileSync } from 'node:fs';
import { heardWords } from '../../src/core/heard-words.js';

const TEXT = { type: 'STRING' };
const FORM = {
  type: 'OBJECT',
  properties: { transcript: TEXT, unclear: { type: 'ARRAY', items: TEXT } },
  required: ['transcript', 'unclear'],
};
const ENOUGH = 0.85; // of the words

export async function examineListener({ cases, team, rules, run, check, has }) {
  for (const { name, audio, ask, said, keeps } of cases) {
    await run('listen', name, async () => {
      const data = readFileSync(new URL(`../audio/${audio}`, import.meta.url)).toString('base64');
      const input = [{ text: `QUESTION: ${ask}\nHIS ANSWER:` }, { inlineData: { mimeType: 'audio/mp3', data } }];
      const { transcript, unclear } = await team.ask('listener', { system: rules, input, schema: FORM, ms: 30_000 });
      const words = heardWords(transcript, said);
      const share = words.filter((word) => word.isHeard).length / words.length;
      return [
        check([
          [`it understood ${Math.round(share * 100)}%`, share >= ENOUGH],
          [`it doubts of what it heard: ${unclear}`, !unclear.some((word) => keeps.some((piece) => has(word, piece)))],
          ...keeps.map((piece) => [`it repaired "${piece}"`, has(transcript, piece)]),
        ]),
        `${transcript} · not clear: ${unclear.join(', ') || 'nothing'}`,
      ];
    });
  }
}
