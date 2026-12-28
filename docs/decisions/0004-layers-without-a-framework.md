# 4. Layers of plain modules, without a framework

**Status:** accepted, December 2026. It replaces the first version, which was 40 numbered files in one shared scope.

## Problem

The first version grew fast. Any file could use anything from any other, so a small change could break a screen that was far away, and nobody could say where a rule was.

## Decision

Standard ES modules in eight layers, where each one uses only the ones below it. `eslint.config.mjs` checks the direction and the size of the functions, and a test checks that there are no circles. The screens open each other through a register (`src/ui/navigation.js`) that `main.js` fills.

There is no framework: each screen is drawn from a template and changes little afterwards.

## What it gives

- The rules of the language and the agents run in Node, so their tests take a second.
- The page is one file and opens without connection when reminders are on.

## What it costs

- The screens write their own HTML and connect their own buttons. A screen with a lot of state, like the round, needs more care than with a framework.

## When to change it

If several screens need to change at the same time from the same data. The layers below `ui/` would stay the same.
