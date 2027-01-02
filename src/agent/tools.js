// What the coach can do. Each tool is one small object: its name, when to use it, its arguments and what it does.
// The ones that read answer at once. The ones that change something only write it down in "effects".
import { changeTools } from './tools/changes.js';
import { feedbackTools } from './tools/feedback.js';
import { progressTools } from './tools/progress.js';
import { wordTools } from './tools/words.js';

/**
 * @param {object} context
 * @param {object} context.memory    the memory of the student, seen through a few questions (services/coach-team.js)
 * @param {object} context.contract  contract.json: activities and causes
 * @param {string[]} context.skills  the skills of his tutor that it can read
 */
export const createTools = (context) => [
  ...wordTools(context),
  ...progressTools(context),
  ...feedbackTools(context),
  ...changeTools(context),
];
