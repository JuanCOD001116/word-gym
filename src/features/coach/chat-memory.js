// The conversation of today. It lives on this device while he talks, and one conversation is saved as one file.
import { feedbackCard } from '../../core/feedback-card.js';
import { correctedText } from '../../core/sentence-check.js';
import { today } from '../../lib/dates.js';
import { localStore } from '../../lib/local-store.js';
import { queueRound, sendOutbox } from '../../services/outbox.js';
import { addFeedback } from '../../store/feedback.js';
import { addWritings, applyRound } from '../../store/apply-round.js';
import { placeOfSaved } from '../../services/saved-list.js';
import { state } from '../../store/state.js';

const MAX_MESSAGES = 40;

const emptyChat = () => ({ date: today(), list: [], out: null });

export function openChat() {
  if (state.isDemo) return emptyChat();
  const saved = localStore.get('chat', null);
  return saved?.date === today() ? saved : emptyChat();
}

export function saveChat(chat) {
  chat.list = chat.list.slice(-MAX_MESSAGES);
  if (!state.isDemo) localStore.set('chat', chat);
}

const withContent = (lists) => Object.fromEntries(Object.entries(lists).filter(([, list]) => list.length));

/** Sends to his repository what the conversation has changed, if there is something new. */
export function flushChat() {
  if (state.isDemo) return;
  const chat = localStore.get('chat', null);
  if (!chat?.out) return;
  const { date, secs, answers, wanted, written, notes, cards = [] } = chat.out;
  chat.out = null;
  localStore.set('chat', chat);
  queueRound({
    date,
    round: 'coach chat',
    chat: true,
    minutes: Math.max(1, Math.min(60, Math.round(secs / 60))),
    answers,
    ...withContent({ wanted, written, coach_notes: notes, feedback: cards }),
  });
  sendOutbox().catch(() => {}); // it stays on this device and goes with the next round
}

/** What each tool of the coach can change. Each one returns what he reads under the message, or nothing. */
const EFFECTS = {
  word({ text }, out) {
    if (placeOfSaved(text)) return '';
    out.wanted.push(text);
    state.savedWords.push(text);
    return `On your list: ${text}`;
  },
  answer({ item, result }, out, now) {
    const answer = { item, result, mode: 'use' };
    out.answers.push(answer);
    now.push(answer);
    return `${item}: ${result === 'right' ? 'goes up' : 'comes back soon'}`;
  },
  writing({ text, errors, better, natural }, out) {
    const written = correctedText(text, 'app coach', errors);
    out.written.push(written);
    addWritings({ date: today(), written: [written] });
    const card = feedbackCard({ from: 'chat', text, errors, better, natural });
    out.cards = [...(out.cards || []), card];
    addFeedback({ date: today(), feedback: [card] });
    return '';
  },
  note({ text }, out) {
    out.notes.push(text);
    return 'I will remember that';
  },
};

/** The agent only proposes: here what it wanted to change really happens. */
export function applyEffects(effects, chat, seconds) {
  chat.out ??= { date: today(), secs: 0, answers: [], wanted: [], written: [], notes: [] };
  chat.out.secs += seconds;
  const answers = [];
  const said = effects.map((effect) => EFFECTS[effect.type]?.(effect, chat.out, answers)).filter(Boolean);
  const minutes = Math.round((seconds / 60) * 10) / 10;
  applyRound({ date: today(), round: 'coach chat', chat: true, minutes, answers });
  return said;
}
