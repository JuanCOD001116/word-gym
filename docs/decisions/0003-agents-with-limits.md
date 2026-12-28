# 3. Small agents with limits, and the code goes first

**Status:** accepted, December 2026.

## Problem

A language model can invent, can be slow, and has a daily quota. One big prompt that does everything is hard to test and spends the quota on easy things.

## Decision

- The code answers first: spelling, capitals, a number that was heard wrong, or a mistake that was already explained.
- Each agent has one job, a fixed format for its answer, a daily limit and a list of models from small to medium.
- What an agent says about a text has to be in that text, letter by letter, or it is thrown away.
- Only the coach decides which tool to use, with a maximum of five steps. Its tools write down the changes, and they are saved only if the whole turn went well.

## What it gives

- Most corrections are immediate and free.
- A failure in the middle does not leave half of the data.
- The agents are tested with a fake model, and examined with the real one (`evals/`).

## What it costs

- More code than one prompt.
- The estimated bands of speaking and writing still come from a model. The app says that they are estimates.
