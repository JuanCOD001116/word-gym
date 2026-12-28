// What the coach can look up about his progress. The numbers are already counted: the model only reads them.
import { form, ONE, short, TEXT } from './form.js';

export const progressTools = ({ memory }) => [
  {
    name: 'recent_mistakes',
    description:
      'His last wrong answers in the exercises, one by one, with his exact words and the cause if it is known. Use it when he asks why he fails something. To count, use count_mistakes.',
    parameters: form({ rule: TEXT('only the ones about this rule or word') }, []),
    run({ rule = '' }) {
      const has = (value) => JSON.stringify(value).toLowerCase().includes(rule.toLowerCase());
      return {
        attempts: memory
          .attempts()
          .filter(has)
          .slice(-10)
          .map((attempt) => ({
            date: attempt.date,
            item: attempt.item,
            exercise: attempt.kind,
            question: short(attempt.ask),
            he_wrote: attempt.given,
            right: attempt.want,
            cause: attempt.cause || '',
          })),
        writing_rules: memory.writingRules().filter(has).slice(0, 8),
      };
    },
  },
  {
    name: 'weak_points',
    description:
      'What he needs most now, already calculated by the app: each area with how near his goal it is (100 is band 7, or 85% right), how many answers prove it, how many days ago, the share of his time that it gets, and its weakest parts. Use it when he asks what to practise, what his level is, what he is bad at, or when you plan a lesson.',
    parameters: form(
      {
        area: ONE(
          ['listening', 'reading', 'writing', 'speaking', 'grammar', 'words', 'sentences', 'sounds'],
          'only one area, if he names it',
        ),
      },
      [],
    ),
    run({ area = '' }) {
      // each number goes in a sentence with its name, so the model cannot give the one of an area to one of its parts
      const say = (name, measured) =>
        measured.answers
          ? `${name}: ${measured.ready}% of the way to his goal, from ${measured.answers} ${measured.answers === 1 ? 'answer' : 'answers'}`
          : `${name}: never measured, there is no number`;
      return {
        most_urgent_first: memory
          .weakPoints()
          .filter((skill) => !area || skill.area === area)
          .map((skill) => ({
            area: skill.area,
            all_of_it: say(`${skill.area}, as a whole`, skill),
            last_time: skill.days_ago === null ? 'never' : `${skill.days_ago} days ago`,
            next: `the app will give it ${skill.share_of_time}% of his next questions`,
            weakest_parts_first: skill.parts.map((part) => say(`${skill.area}, only ${part.part}`, part)),
          })),
      };
    },
  },
  {
    name: 'count_mistakes',
    description:
      'The exact count of his mistakes when he writes: capitals, punctuation, spelling, verbs, articles... by kind, by rule and by exercise, with what he wrote. ALWAYS use it when he asks how many, how often, which are the most common, or about his mistakes in an exercise. "Find the mistake", "correct the sentence" and "repair" are the exercise "Fix the sentence".',
    parameters: form(
      {
        days: {
          type: 'INTEGER',
          description:
            '1 for today or "now", 7 for this week, 30 for the month, 365 for everything. 7 if he does not say it',
        },
        exercise: ONE(
          ['Fix the sentence', 'Dictation', 'Fill the gap', 'Speaking', 'Writing desk', 'With your tutor'],
          'only one exercise, if he names it',
        ),
        kind: TEXT('only one kind, if he names it: capital, comma, spelling, verb...'),
      },
      [],
    ),
    run({ days = 7, exercise = '', kind = '' }) {
      return memory.countMistakes({ days: Math.max(1, days), exercise, kind });
    },
  },
];
