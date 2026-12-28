// What the coach can do. Each tool is one small object: its name, when to use it, its arguments and what it does.
// The ones that read answer at once. The ones that change something only write it down in "effects".
import {tidy} from './prompts.mjs';

const TEXT = description => ({type: 'STRING', description}), ONE = (list, description) => ({type: 'STRING', enum: list, description});
const form = (properties, required = Object.keys(properties)) => ({type: 'OBJECT', properties, required});
const short = (s, n = 160) => tidy(s).slice(0, n);

/**
 * @param {object} memory  the memory of the student, seen through a few questions (see src/js/31-coach.js)
 * @param {object} contract  contract.json: activities and causes
 * @param {string[]} skills  the skills of his tutor that it can read
 * @param {string[]} kinds  the names of the kinds of mistake
 */
export function createTools({memory, contract, skills, kinds}) {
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
      name: 'recent_mistakes', description: 'His last wrong answers with his exact words, and the writing rules that he fails most. Use it when he asks why he fails, or what to improve.',
      parameters: form({rule: TEXT('only the ones about this rule or word')}, []),
      run({rule = ''}) {
        const has = x => JSON.stringify(x).toLowerCase().includes(rule.toLowerCase());
        return {attempts: memory.attempts().filter(has).slice(-10).map(a => ({date: a.date, item: a.item, exercise: a.kind, question: short(a.ask), he_wrote: a.given, right: a.want, cause: a.cause || ''})), writing_rules: memory.writingRules().filter(has).slice(0, 8)};
      },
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
      name: 'log_writing', description: 'Corrects his last message: every mistake of English that it has, or none. The app shows him the corrections above your answer. Use it first, and once, for each message that he writes in English.',
      parameters: form({text: TEXT('his message, copied exactly'), errors: {type: 'ARRAY', description: 'every mistake, or an empty list', items: form({wrong: TEXT('copied exactly from his message'), right: TEXT('the correction'), rule: TEXT('a short name for the rule'), kind: ONE(kinds, 'kind of mistake')})}}, ['text']),
      run({text, errors = []}, effects) {
        if (effects.some(e => e.type === 'writing')) throw new Error('This message is already saved');
        const good = errors.map(e => ({wrong: tidy(e?.wrong), right: tidy(e?.right), rule: short(e?.rule, 60), kind: kinds.includes(e?.kind) ? e.kind : 'word choice'})).filter(e => e.wrong && e.right && e.rule && e.wrong !== e.right && tidy(text).includes(e.wrong));
        effects.push({type: 'writing', text: tidy(text), errors: good}); return `Saved with ${good.length} mistakes`;
      },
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
        effects.push({type: 'activity', activity, topic: real, why: short(why)}); return 'The button is there';
      },
    },
  ];
}
