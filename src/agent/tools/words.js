// What the coach can look up: his words, new exercises and how his tutor works.
import { form, mustFind, ONE, short, TEXT } from './form.js';

export function wordTools({ memory, skills }) {
  const word = (entry) => ({
    item: entry.item,
    meaning: short(entry.meaning, 120),
    topic: entry.topic || '',
    state: memory.stateOf(entry),
  });
  return [
    {
      name: 'find_words',
      description:
        'Searches his words by text, topic or state. Use it to know what he has, what is hard for him, or to choose what to practise.',
      parameters: form(
        {
          text: TEXT('part of the word or of its meaning'),
          topic: TEXT('part of the name of a topic'),
          state: ONE(['hard', 'new', 'getting there', 'mastered'], 'how well he knows it'),
        },
        [],
      ),
      run({ text = '', topic = '', state }) {
        const has = (whole, part) => whole.toLowerCase().includes(part.toLowerCase());
        const list = memory
          .words()
          .filter(
            (one) =>
              has(`${one.item} ${one.meaning}`, text) &&
              has(one.topic || '', topic) &&
              (!state || memory.stateOf(one) === state),
          );
        return { total: list.length, words: list.slice(0, 15).map(word) };
      },
    },
    {
      name: 'word_details',
      description:
        'Everything about one item: how it works, typical mistakes, words that look similar, and what he answered each time that he failed it.',
      parameters: form({ item: TEXT('the word or the expression') }),
      run({ item }) {
        const found = mustFind(memory, item);
        const i = memory.infoOf(found);
        return {
          ...word(found),
          example: found.example || '',
          form: i.form || '',
          use: i.use || '',
          trap: i.trap || found.watch_out || '',
          typical_mistakes: (i.slips || []).slice(0, 3),
          other_answers: (found.also || []).slice(0, 4).map((answer) => `${answer.answer}: ${short(answer.note, 100)}`),
          last_results: (found.history || []).slice(-6).map((entry) => `${entry[0]} ${entry[1]}`),
          his_wrong_answers: memory
            .attempts()
            .filter((attempt) => attempt.item === found.item)
            .slice(-4)
            .map((attempt) => ({
              question: short(attempt.ask),
              he_wrote: attempt.given,
              right: attempt.want,
              cause: attempt.cause || '',
            })),
        };
      },
    },
    {
      name: 'new_exercises',
      description:
        'Exercises about one item that he has not seen yet, with the answer for you. Use them to ask him something. Never show the answer before he tries.',
      parameters: form({ item: TEXT('the word or the structure') }),
      run({ item }) {
        const list = memory.exercisesOf(mustFind(memory, item));
        return list.length
          ? { exercises: list.slice(0, 4) }
          : { exercises: [], note: 'He has seen them all. Write a new situation yourself.' };
      },
    },
    {
      name: 'read_skill',
      description: `Reads how his tutor works in one kind of session, to do it in the same way. Skills: ${skills.join(', ')}.`,
      parameters: form({ name: ONE(skills, 'the skill') }),
      async run({ name }) {
        return { instructions: (await memory.skill(name)).slice(0, 7000) };
      },
    },
  ];
}
