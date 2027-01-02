// What the coach can look up about how he sounds: every correction that he has had, and what he repeats.
import { HABITS } from '../habits.js';
import { form, ONE, TEXT } from './form.js';

const HABIT_NAMES = Object.keys(HABITS);

export const feedbackTools = ({ memory }) => [
  {
    name: 'my_feedback',
    description:
      'Everything that the agents have told him about how to say or write something better, from every exercise and from this chat: his words, how it sounds better and why. Use it when he asks how he sounds, how he could say something better or what he was told before, when you need an example in his own words, and before you correct something, to see if it is the first time.',
    parameters: form(
      {
        about: TEXT('only what has these words: a topic, an expression or a skill'),
        habit: ONE(HABIT_NAMES, 'only one habit'),
      },
      [],
    ),
    run({ about = '', habit = '' }) {
      const found = memory.feedback({ about, habit });
      return found.length ? { newest_first: found } : 'Nothing about that yet. Say it, and do not invent an example.';
    },
  },
  {
    name: 'my_habits',
    description:
      'What he repeats when he speaks and writes, already counted: in how many texts, how many clean texts since the last time, and if each habit is open, improving or closed. Use it for "what do I always get wrong", "am I getting better" or to choose what a lesson is about.',
    parameters: form({}, []),
    run: () => memory.habits(),
  },
];
