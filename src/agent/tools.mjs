// What the coach can do. Each tool is one small object: its name, when to use it, its arguments and what it does.
// The ones that read answer at once. The ones that change something only write it down in "effects".
import {tidy} from './prompts.mjs';

const TEXT = description => ({type: 'STRING', description}), ONE = (list, description) => ({type: 'STRING', enum: list, description});
const form = (properties, required = Object.keys(properties)) => ({type: 'OBJECT', properties, required});
const short = (s, n = 160) => tidy(s).slice(0, n);

/**
 * @param {object} memory  the memory of the student, seen through a few questions (see src/js/17-the-team.js)
 * @param {object} contract  contract.json: activities and causes
 * @param {string[]} skills  the skills of his tutor that it can read
 */
export function createTools({memory, contract, skills}) {
  const word = r => ({item: r.item, meaning: short(r.meaning, 120), topic: r.topic || '', state: memory.stateOf(r)});
  const mustFind = item => { const r = memory.find(item); if (!r) throw new Error(`"${item}" is not in his words. Use find_words, or save_word to add it`); return r; };
  return [
    {
      name: 'find_words', description: 'Searches his words by text, topic or state. Use it to know what he has, what is hard for him, or to choose what to practise.',
      parameters: form({text: TEXT('part of the word or of its meaning'), topic: TEXT('part of the name of a topic'), state: ONE(['hard', 'new', 'getting there', 'mastered'], 'how well he knows it')}, []),
      run({text = '', topic = '', state}) {
        const has = (a, b) => a.toLowerCase().includes(b.toLowerCase());
        const l = memory.words().filter(r => has(`${r.item} ${r.meaning}`, text) && has(r.topic || '', topic) && (!state || memory.stateOf(r) === state));
        return {total: l.length, words: l.slice(0, 15).map(word)};
      },
    },
    {
      name: 'word_details', description: 'Everything about one item: how it works, typical mistakes, words that look similar, and what he answered each time that he failed it.',
      parameters: form({item: TEXT('the word or the expression')}),
      run({item}) {
        const r = mustFind(item), i = memory.infoOf(r);
        return {...word(r), example: r.example || '', form: i.form || '', use: i.use || '', trap: i.trap || r.watch_out || '', typical_mistakes: (i.slips || []).slice(0, 3), other_answers: (r.also || []).slice(0, 4).map(a => `${a.answer}: ${short(a.note, 100)}`), last_results: (r.history || []).slice(-6).map(h => `${h[0]} ${h[1]}`), his_wrong_answers: memory.attempts().filter(a => a.item === r.item).slice(-4).map(a => ({question: short(a.ask), he_wrote: a.given, right: a.want, cause: a.cause || ''}))};
      },
    },
    {
      name: 'recent_mistakes', description: 'His last wrong answers in the exercises, one by one, with his exact words and the cause if it is known. Use it when he asks why he fails something. To count, use count_mistakes.',
      parameters: form({rule: TEXT('only the ones about this rule or word')}, []),
      run({rule = ''}) {
        const has = x => JSON.stringify(x).toLowerCase().includes(rule.toLowerCase());
        return {attempts: memory.attempts().filter(has).slice(-10).map(a => ({date: a.date, item: a.item, exercise: a.kind, question: short(a.ask), he_wrote: a.given, right: a.want, cause: a.cause || ''})), writing_rules: memory.writingRules().filter(has).slice(0, 8)};
      },
    },
    {
      name: 'weak_points', description: 'What he needs most now, already calculated by the app: each area with how near his goal it is (100 is band 7, or 85% right), how many answers prove it, how many days ago, the share of his time that it gets, and its weakest parts. Use it when he asks what to practise, what his level is, what he is bad at, or when you plan a lesson.',
      parameters: form({area: ONE(['listening', 'reading', 'writing', 'speaking', 'grammar', 'words', 'sentences', 'sounds'], 'only one area, if he names it')}, []),
      run({area = ''}) { // each number goes in a sentence with its name, so the model cannot give the one of an area to one of its parts
        const say = (name, x) => x.answers ? `${name}: ${x.ready}% of the way to his goal, from ${x.answers} ${x.answers === 1 ? 'answer' : 'answers'}` : `${name}: never measured, there is no number`;
        return {most_urgent_first: memory.weakPoints().filter(x => !area || x.area === area).map(x => ({area: x.area, all_of_it: say(`${x.area}, as a whole`, x), last_time: x.days_ago === null ? 'never' : `${x.days_ago} days ago`, next: `the app will give it ${x.share_of_time}% of his next questions`, weakest_parts_first: x.parts.map(p => say(`${x.area}, only ${p.part}`, p))}))};
      },
    },
    {
      name: 'count_mistakes', description: 'The exact count of his mistakes when he writes: capitals, punctuation, spelling, verbs, articles... by kind, by rule and by exercise, with what he wrote. ALWAYS use it when he asks how many, how often, which are the most common, or about his mistakes in an exercise. "Find the mistake", "correct the sentence" and "repair" are the exercise "Fix the sentence".',
      parameters: form({days: {type: 'INTEGER', description: '1 for today or "now", 7 for this week, 30 for the month, 365 for everything. 7 if he does not say it'}, exercise: ONE(['Fix the sentence', 'Dictation', 'Fill the gap', 'Speaking', 'Writing desk', 'With your tutor'], 'only one exercise, if he names it'), kind: TEXT('only one kind, if he names it: capital, comma, spelling, verb...')}, []),
      run({days = 7, exercise = '', kind = ''}) { return memory.countMistakes({days: Math.max(1, days), exercise, kind}); },
    },
    {
      name: 'new_exercises', description: 'Exercises about one item that he has not seen yet, with the answer for you. Use them to ask him something. Never show the answer before he tries.',
      parameters: form({item: TEXT('the word or the structure')}),
      run({item}) { const l = memory.exercisesOf(mustFind(item)); return l.length ? {exercises: l.slice(0, 4)} : {exercises: [], note: 'He has seen them all. Write a new situation yourself.'}; },
    },
    {
      name: 'read_skill', description: `Reads how his tutor works in one kind of session, to do it in the same way. Skills: ${skills.join(', ')}.`,
      parameters: form({name: ONE(skills, 'the skill')}),
      async run({name}) { return {instructions: (await memory.skill(name)).slice(0, 7000)}; },
    },
    {
      name: 'save_word', description: 'Puts a word or a sentence on his list to learn. Use it when he asks, or when a word was missing and he agrees.',
      parameters: form({text: TEXT('the word or the sentence, well written')}),
      run({text}, effects) { effects.push({type: 'word', text: short(text, 200)}); return 'It will be on his list'; },
    },
    {
      name: 'record_answer', description: 'Saves how he did with an item of his memory that you have just asked him here. right only if he did it alone.',
      parameters: form({item: TEXT('the item, as it is in his words'), result: ONE(['right', 'unsure', 'wrong'], 'how it went')}),
      run({item, result}, effects) { const r = mustFind(item); if (effects.some(e => e.type === 'answer' && e.item === r.item)) throw new Error('It is already saved'); effects.push({type: 'answer', item: r.item, result}); return 'Saved'; },
    },
    {
      name: 'remember', description: 'Remembers one thing about him that helps to teach him: a goal, an interest, what works for him. One short sentence. Never health, money, politics, religion or other people.',
      parameters: form({note: TEXT('the sentence')}),
      run({note}, effects) { effects.push({type: 'note', text: short(note, 200)}); return 'Remembered'; },
    },
    {
      name: 'suggest_activity', description: 'Shows him a button to start an activity of the app. Use it when practising is better than talking.',
      parameters: form({activity: ONE(Object.keys(contract.activities), 'the activity'), topic: TEXT('only for the activity "topic": the exact name of the topic'), why: TEXT('one short reason, to him')}, ['activity', 'why']),
      run({activity, topic = '', why}, effects) {
        const real = activity === 'topic' ? memory.topics().find(t => t.toLowerCase() === topic.toLowerCase()) : '';
        if (activity === 'topic' && !real) throw new Error(`That topic does not exist. Topics: ${memory.topics().slice(0, 40).join('; ')}`);
        effects.push({type: 'activity', activity, topic: real, why: short(why)}); return 'The button is there, under your message. A button is not an answer. Now write the complete answer to what he asked: what you saw, with its number, the explanation if he wants to learn something, and why this activity. Do not only tell him to press the button.';
      },
    },
  ];
}
