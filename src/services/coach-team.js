// The team of agents with his memory in front of them.
import * as Agent from '../agent/index.js';
import { reasonText } from '../core/areas.js';
import { fullSentence, GAP, VERB } from '../core/exercises.js';
import { MISTAKE_KINDS } from '../core/sentence-check.js';
import { stateOf } from '../core/word-state.js';
import { today } from '../lib/dates.js';
import { shuffle } from '../lib/random.js';
import { gemini, isGeminiResting } from './gemini.js';
import { githubFile } from './github.js';
import { findWord } from '../store/answers.js';
import { bankEntry, exercisesOf, lastSeen } from '../store/bank.js';
import { favouritesForTheCoach, feedbackForTheCoach, habitsForTheCoach } from '../store/feedback.js';
import { countMistakes, sentencesFixed } from '../store/mistakes.js';
import { lastReportForTheCoach } from '../store/reports.js';
import { state } from '../store/state.js';
import { weakMap } from '../store/weak-points.js';

/** What the agents can know about him: a few questions, never the whole page. */
const coachMemory = {
  today,
  words: () => [...state.words, ...state.waitingWords],
  find: findWord,
  attempts: () => state.attempts,
  stateOf: (word) => ({ mastered: 'mastered', 'getting there': 'getting there', new: 'new' })[stateOf(word)] || 'hard',
  infoOf: bankEntry,
  countMistakes: (options) => {
    const counted = countMistakes(options);
    return {
      ...counted,
      sentences_fixed:
        options.exercise === 'Fix the sentence' || !options.exercise ? sentencesFixed(options.days) : undefined,
      kinds: counted.kinds.slice(0, 8).map((kind) => ({ ...kind, rules: kind.rules.slice(0, 4) })),
    };
  },
  weakPoints: () =>
    weakMap().map((area) => ({
      area: area.area,
      ready: area.asked ? Math.round(area.ready * 100) : null,
      answers: area.asked,
      days_ago: area.ago,
      share_of_time: Math.round(area.share * 100),
      why: reasonText(area),
      parts: area.parts
        .filter((part) => part.asked)
        .slice(0, 8)
        .map((part) => ({ part: part.sub, ready: Math.round(part.ready * 100), answers: part.asked })),
    })),
  feedback: feedbackForTheCoach,
  habits: habitsForTheCoach,
  favourites: favouritesForTheCoach,
  portrait: () => state.portrait,
  lastReport: lastReportForTheCoach,
  writingRules: () => state.coachBook.profile?.writing_mistakes || [],
  exercisesOf: (word) =>
    exercisesOf(word)
      .filter((exercise) => !lastSeen(exercise.id) && exercise.k !== 'q')
      .map((exercise) => ({
        level: exercise.l,
        question:
          exercise.k === 'v'
            ? exercise.s.replace(VERB, '[$1]')
            : exercise.k === 'c'
              ? `${exercise.s.replace('{}', '____')} (${shuffle([exercise.a, ...exercise.no.map((option) => option[0])]).join(' / ')})`
              : `${exercise.from ? `${exercise.from} > ` : ''}${exercise.s.replace(GAP, '____')}`,
        answer: fullSentence(exercise) || exercise.a,
      })),
  topics: () => [...new Set([...state.words, ...state.waitingWords].map((word) => word.topic).filter(Boolean))],
  skill: async (name) => (await githubFile(`.agents/skills/${name}/SKILL.md`)).text(),
};

export const team = new Agent.Team({
  client: gemini,
  memory: coachMemory,
  book: () => state.coachBook,
  kinds: MISTAKE_KINDS,
});

/** One question to Gemini, with a fixed form of answer. "who" is the agent that asks. */
export const askGemini = (who, rules, input, schema, { temperature = 0, ms = 14000, key } = {}) =>
  team.ask(who, { system: rules, input, schema, temperature, ms, key });

export const canAskCoach = () => ((state.geminiKey && !isGeminiResting()) || state.isDemo) && team.ready();
