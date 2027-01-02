# 2. Weights calculated with statistics, not a trained model

**Status:** accepted, December 2026. [Decision 10](0010-a-model-that-earns-its-place.md) adds a trained model that waits until it guesses better.

## Problem

The app has to choose what to practise next: the weakest skill, and the weakest part inside it. There are few answers, and some parts have none.

## Decision

Each part has a mean with a prior, in the style of Beta-Bernoulli, and old answers count less. The model also calculates its own doubt, so a part with little data is measured before it is judged. `tune` in `src/agent/mastery.js` adjusts the parameters only with 200 answers or more, and only if the new ones predict better.

## What it gives

- It works from the first day.
- Every number can be explained and tested. No language model writes them.

## What it costs

- It does not find patterns between skills that nobody described.

## When to change it

When there are enough answers to compare. A trained model has to predict the next answer better than this one, on answers that it has not seen.
