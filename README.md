# Word gym

[![Tests](https://github.com/JuanCOD001116/word-gym/actions/workflows/tests.yml/badge.svg)](https://github.com/JuanCOD001116/word-gym/actions/workflows/tests.yml)

A web app to learn English for the IELTS: spaced repetition, listening, speaking, writing and reading, with a small team of AI agents that explains mistakes. It has no server and no framework. Each person reads and writes files in their own private GitHub repository, with their own key, which stays in their browser.

**[Try the demo](https://juancod001116.github.io/word-gym/)**: press "Try the demo". It needs no key and saves nothing.

![Four screens: the three missions of the day, the plan until the exam, what to train next, and a chapter of the story](docs/screens.png)

**This repository has no personal data.** The study memory is in another repository, which is private.

## What is interesting here

- **The code decides, the AI explains.** What to practise next comes from [a small statistical model](src/agent/mastery.js), with tests. No number on the screen is written by a language model.
- **The coach remembers how he sounds.** Every correction is kept with his words, the better way and the reason. His sentences come back to be practised, and [a portrait of his English](docs/decisions/0009-one-memory-of-feedback.md) is only believed if it quotes him.
- **A report that cannot invent.** At the end of each practice the code compares today with the other days, and the coach explains it. [A sentence with a number that nobody calculated is thrown away](docs/decisions/0011-a-report-that-remembers.md).
- **He decides what he said.** The app writes down his voice before correcting it, he can repair it, and [a doubtful word is never a mistake](docs/decisions/0012-he-decides-what-he-said.md).
- **A model that has to earn its place.** [A logistic regression written from scratch](src/agent/learner.js) learns from each answer, and it only chooses exercises when it guesses better than the plain rule on answers that it has not seen. [Why](docs/decisions/0010-a-model-that-earns-its-place.md).
- **Agents with limits.** Before asking Gemini, [the code explains what it can](src/agent/known.js). Each agent has one job, a daily limit and a fallback model, and a second reader checks what the first one writes.
- **Works on several devices without a database.** Each round is a new file in an inbox, so two devices never write the same file.
- **Rewards that follow learning.** Three missions, a mystery in 40 chapters, and locks made with the student's own mistakes. [Why it is like this, and its limits](docs/decisions/0006-rewards-that-follow-learning.md).
- **It works without a connection.** The page and the last copy of the memory stay on the device. What the student does offline waits there and is sent later.
- **The key is protected by the browser.** [A strict content policy](docs/decisions/0005-the-key-in-the-browser.md) runs only this program, and lets it talk only to GitHub and Gemini. The tests try to break it.
- **Accessible.** Every main screen passes the automatic checks of [axe](https://github.com/dequelabs/axe-core) for WCAG 2.2 AA, in both colours.
- **Layers that are checked, not only drawn.** An import in the wrong direction fails the lint, and a circular import fails the tests.

## Architecture

Each layer can use only the ones below it.

```mermaid
flowchart TD
  M[main.js: connects everything] --> F
  F[features: one folder for each thing the app does] --> U[ui: shared visual parts]
  U --> S[services: GitHub, Gemini, voice, microphone, push]
  S --> T[store: the state, and what is decided with it]
  T --> C[core: rules of English and of the IELTS]
  C --> A[agent: the agents and the weights]
  A --> L[lib: helpers without a topic]
```

| Path            | What it is                                                                                                                                              |
| :-------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/features/` | The screens: `round`, `speaking`, `coach`, `exam`, `home`…                                                                                              |
| `src/ui/`       | Icons, charts, clock, header, and the register of screens                                                                                               |
| `src/services/` | Everything that talks to the outside                                                                                                                    |
| `src/store/`    | One state object, the streak, and which exercise comes next                                                                                             |
| `src/core/`     | Checks a sentence, names a verb tense, gives a band. It does not know the page                                                                          |
| `src/agent/`    | The agents and the model of weights. It does not know the page either                                                                                   |
| `src/demo/`     | Invented data for the demo                                                                                                                              |
| `src/lib/`      | Text, dates, random, safe HTML                                                                                                                          |
| `tests/`        | `unit/` runs in Node in a second. `e2e/` uses a real browser with an invented GitHub and Gemini (`support/`)                                            |
| `tools/`        | The build, the weights for the scheduled jobs of the vault, and the finder of errors                                                                    |
| `clock/`        | A small Cloudflare Worker that posts the notifications, closed and signed, at the exact minute ([how](clock/README.md))                                 |
| `backup/`       | Another small Worker, that answers with open models when the free limit of Gemini ends ([why](docs/decisions/0007-a-backup-that-speaks-gemini.md))      |
| `evals/`        | The exam of the agents: the real Gemini, with [cases whose answer is known](evals/README.md), one file for each agent                                   |
| `ipa/`          | Pronunciation of 56,000 words from dictionaries. `ipa/more/` has 228,000 rare words, calculated with rules and shown with ≈ ([credits](ipa/CREDITS.md)) |

More detail:

- [How it works inside, step by step](docs/ARQUITECTURA.md), in Spanish: the agents, the statistical model with an example, and where each thing is.
- [Decisions](docs/decisions): why there is no server, no framework and a model that only works when it is better than a rule, and what each choice costs.

## A wrong answer, step by step

```mermaid
flowchart LR
  A[A wrong answer] --> C{Does the code know why?}
  C -->|yes: spelling, capitals, 15 or 50, same mistake as before| R[The reason, for free]
  C -->|no| D[Detective]
  D --> R
  R --> M[(Memory in GitHub)]
  M --> K[Coach: talks, looks things up with tools, plans the day]
```

The instructions of the agents are not here. They are text files in the vault of the student, who can change how the coach teaches without touching the code.

## Work on it

It needs Node 22 or newer.

```bash
npm install
npm run build      # writes index.html, the page that GitHub Pages serves
npm run format     # Prettier
npm test           # lint, format, build, unit tests and browser tests
```

`CHROME=/path/to/chrome npm test` uses a browser that you already have. GitHub runs `npm test` on each push.

If you change the agents, run their exam too:

```bash
GEMINI_API_KEY=… VAULT=../obsidian-estudio node evals/run.mjs
```

When the app fails, it writes down the place, like `1532:80231`. This says which line of the code it is:

```bash
node tools/find-error.mjs 1532:80231
```

To add a kind of question, write one file in `src/features/round/questions/` and add it to the table in `src/features/round/question.js`.

## Licence

The code is [MIT](LICENSE). The font [Lexend](fonts/OFL.txt) and the [pronunciation data](ipa/CREDITS.md) keep their own licences.

IELTS is a trademark of its owners. This is a personal project, without any relation to them, and its bands are estimates.
