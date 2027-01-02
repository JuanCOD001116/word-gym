# 11. A report that remembers, and never invents a number

**Status:** accepted, January 2027

## Context

After each practice he saw every correction, one by one, and no conclusion. He asked for what a good teacher does at the end of a class: how it went, what lowers the mark most, what was really good, what came back from yesterday, and what to study now.

A model can write that very well, and it can also invent it very well: "you improved a lot since last week" sounds right even when nobody has measured it.

## Decision

- **The code compares and the AI explains.** `src/core/debrief-facts.js` calculates the results of today next to the last time, each criterion, which mistakes came back and on which days, what he did not repeat, and if he did what the last report asked. The AI receives it already calculated.
- **The AI points, it does not copy.** The mistakes have a number, and it answers with numbers. So it cannot talk about a mistake that does not exist.
- **Proof or nothing.** `src/agent/debrief.js` throws away every sentence with a number that is not in the facts, and every quote that is not his, letter by letter, or that has a mistake inside.
- **Mistakes have a price.** `src/core/mistake-cost.js` orders them by how much they take from an IELTS mark, and what comes back costs more. It is an estimate from the public descriptors, so it only gives an order, never a mark.
- **Without AI there is still a report.** The numbers, the mistakes and the comparison are on the screen at once. The words of the coach arrive some seconds later, or not at all.
- **The reports are memory.** They are kept by month. The next report, the coach of the chat and the message of the morning read the last one.
- **All of his work moves his level.** Before, the graph of the four skills left out the ten questions because they are short, and he saw "Do the first one" after three days of writing. Now everything counts, and `src/core/skill-level.js` gives more weight to what is longer and newer, and says how sure it is.

## Consequences

- One more question to Gemini for each practice, with its own limit of 25 each day.
- A report leaves the device with the next round, or when he closes the app. If it left alone, it would be one more job for GitHub each time.
- The level moves with very few answers at the beginning. The screen says it: "only a first idea".
