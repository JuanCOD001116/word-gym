# 8. Lessons that grow when he has done 80% of them

**Status:** accepted, December 2026

## Context

The material was written in big batches, and a job added a text or an audio when few were left. That was one count for each skill, so he could finish all the spelling while the skill still looked full. He asked for new material for each lesson on its own, half new and half like what he had already done, without repeating anything.

## Decision

- **A lesson is the smallest thing that he can finish:** one kind of number, one part of the listening, one type of essay, one difference between two sounds, one topic of grammar, one section of his notes.
- **Code counts, a model writes.** After each round GitHub counts every lesson without AI. At 80% it opens an order in `growth.json` and starts the job that fills it.
- **Half and half.** The new half goes to what the lesson does not have. The similar half takes what he did worst and writes a cousin of it.
- **Another order needs new progress.** Without this rule, a lesson that stays over 80% would ask for more for ever.
- **What exists is not added.** Words are compared with one rule (`same-word.js` and `same_word.py`), and texts and topics by their words.

## Consequences

- The free plan of Gemini is enough because there is a limit of 45 questions a day. A big order can take two or three days.
- The count of the app is the one of GitHub, so it changes about a minute after a round.
- Two rules live in two languages: the name of what he has seen, and which words are the same. Tests with the same tables protect them.
- Maps are drawn by hand, so that lesson does not grow alone.
