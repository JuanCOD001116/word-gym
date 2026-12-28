// What the coach can change. Nothing happens here: each tool only writes down an effect, and the app applies them all
// when the conversation has gone well.
import { form, mustFind, ONE, short, TEXT } from './form.js';

export const changeTools = ({ memory, contract }) => [
  {
    name: 'save_word',
    description:
      'Puts a word or a sentence on his list to learn. Use it when he asks, or when a word was missing and he agrees.',
    parameters: form({ text: TEXT('the word or the sentence, well written') }),
    run({ text }, effects) {
      effects.push({ type: 'word', text: short(text, 200) });
      return 'It will be on his list';
    },
  },
  {
    name: 'record_answer',
    description:
      'Saves how he did with an item of his memory that you have just asked him here. right only if he did it alone.',
    parameters: form({
      item: TEXT('the item, as it is in his words'),
      result: ONE(['right', 'unsure', 'wrong'], 'how it went'),
    }),
    run({ item, result }, effects) {
      const word = mustFind(memory, item);
      if (effects.some((effect) => effect.type === 'answer' && effect.item === word.item)) {
        throw new Error('It is already saved');
      }
      effects.push({ type: 'answer', item: word.item, result });
      return 'Saved';
    },
  },
  {
    name: 'remember',
    description:
      'Remembers one thing about him that helps to teach him: a goal, an interest, what works for him. One short sentence. Never health, money, politics, religion or other people.',
    parameters: form({ note: TEXT('the sentence') }),
    run({ note }, effects) {
      effects.push({ type: 'note', text: short(note, 200) });
      return 'Remembered';
    },
  },
  {
    name: 'suggest_activity',
    description: 'Shows him a button to start an activity of the app. Use it when practising is better than talking.',
    parameters: form(
      {
        activity: ONE(Object.keys(contract.activities), 'the activity'),
        topic: TEXT('only for the activity "topic": the exact name of the topic'),
        why: TEXT('one short reason, to him'),
      },
      ['activity', 'why'],
    ),
    run({ activity, topic = '', why }, effects) {
      const real = activity === 'topic' ? memory.topics().find((one) => one.toLowerCase() === topic.toLowerCase()) : '';
      if (activity === 'topic' && !real) {
        throw new Error(`That topic does not exist. Topics: ${memory.topics().slice(0, 40).join('; ')}`);
      }
      effects.push({ type: 'activity', activity, topic: real, why: short(why) });
      return 'The button is there, under your message. A button is not an answer. Now write the complete answer to what he asked: what you saw, with its number, the explanation if he wants to learn something, and why this activity. Do not only tell him to press the button.';
    },
  },
];
