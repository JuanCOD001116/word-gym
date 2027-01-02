# 10. A model that has to earn its place

**Status:** accepted, January 2027. It completes [decision 2](0002-weights-not-machine-learning.md).

## Context

Decision 2 said that a trained model had to wait for enough answers, and that it had to guess the next one better than the statistics. But the history of each word only kept the day and the result. Nobody saved how hard the question was, how long it took or what was known before, so that day would never have come.

## Decision

- **First, the diary.** Each answer is saved with what was known one second before it. These are raw signals and not the numbers of one model, so another model can use them in another way. The app calculates them once, and the training reads the same ones: what it learns with is exactly what it will see.
- **A small model that can be read.** A logistic regression with 11 inputs, written from scratch in `src/agent/learner.js`. Each weight has a name in `learner-model.json`.
- **An exam before the job.** It learns with the oldest 70% of the days and guesses the newest 30%. It works in the app only with 300 answers or more, 80 of them in the exam, and an error at least 2% lower than the plain rule. GitHub repeats the exam after each round, so a model that gets worse stops alone.
- **What it does when it works.** It looks for questions that he has an 80% chance of getting right. Harder is frustrating, and easier teaches nothing.

## Consequences

- At the beginning it does nothing, and the screen says so with the number of answers.
- The answers from before the diary are used too. What was known each day is calculated again from the history, without the speed or the difficulty.
- It decides how hard each question is. The weights of decision 2 still decide which skill comes next.
- With thousands of answers, a model with more memory (DKT, or a transformer) could be compared with the same exam and the same diary.
