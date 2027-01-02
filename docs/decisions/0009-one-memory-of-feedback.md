# 9. One memory for everything that he is told

**Status:** accepted, January 2027

## Context

Several agents corrected him: the examiner, the corrector of the chat, the one that reads his own sentences. Each screen showed a good correction, and then almost all of it was lost. Only the mistakes were saved, because they were needed to count. The better version, the reasons and the advice were not, so he could not read them again and the coach could not remember them.

He asked for a section to read his feedback at any moment, and for a coach that knows his mistakes.

## Decision

- **One form for all the feedback.** Every agent that corrects him makes the same card: his words, how it sounds better, each change with its reason, and the advice. `src/core/feedback-card.js` is the only place that makes one.
- **Wrong and strange are two things.** "All the people" is correct, and nobody says it. It is kept apart from the mistakes, so it never lowers his numbers.
- **The code counts the habits.** A habit closes with eight clean texts on three different days. No model decides that he has improved.
- **The coach gets memory, not training.** Changing the weights of a model needs thousands of examples and money, and it forgets where each idea came from. Here the agents read his cards, and each thing that they say can be traced to a day.
- **A portrait with proof.** When there are new cards, Gemini writes how he sounds. The code throws away every sentence that does not quote him letter by letter, and a habit needs two quotes.
- **His sentences come back.** After 1, 3, 7, 16 and 35 days. First he recognises the better one, then he writes it, and in the end he answers the whole question again alone. New sentences about the same habits are mixed in, so he learns the idea and not the sentence.
- **The chat trains the coach, but it is not an exercise.** It has its own filter in the section.
- **A star is a priority, not a weakness.** He can mark a word, a sentence or a correction. The agents know it as something that matters to him, it comes back a little earlier, and it never changes the numbers of what he knows.
- **One file for each month,** so no file grows for ever.

## Consequences

- The question to the examiner is a little longer, because it receives five of his habits. They are only names and examples of other days, and a mistake is still kept only if it is in his text.
- The review dates and the names of the kinds live in two languages, JavaScript and Python. Tests with the same tables protect them.
- The last exercise looks for the words that he learnt. If he finds another good way to say it, the app says "good idea, other words" and does not count it as wrong.
- The feedback from before January 2027 had only the mistakes. Gemini read those texts again to complete them.
