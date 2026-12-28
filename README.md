# Word gym

A web app to learn English: spaced repetition, IELTS listening, speaking, writing and reading. No server and no framework: one page that reads and writes files in the private repository of each person, with their own key, which stays in their browser. **This repository has no personal data.**

Live: https://juancod001116.github.io/word-gym/ ("Try the demo" works without any key)

**[How it works inside, step by step (in Spanish)](docs/ARQUITECTURA.md)**: the parts, the agents, the statistical model with an example, and where each thing is.

## How it is made

| Path | What it is |
| :-- | :-- |
| `src/page.html` | The skeleton of the page |
| `src/css/`, `src/js/` | The screens, in small files by topic. They share one scope and go in the order of their number |
| `src/agent/` | The team of agents: real modules that know nothing about the page |
| `sw.js`, `manifest.webmanifest`, `icons/` | What makes it an app: reminders, installation and opening without connection |
| `build.mjs` | Joins everything into `index.html`, which is what GitHub Pages serves |
| `ipa/` | Pronunciation of 56,000 words from dictionaries. `ipa/more/` has 228,000 rare words, calculated with rules and shown with ≈ ([credits](ipa/CREDITS.md)) |
| `tests/` | `unit/`: the agents alone. The rest, in a real browser with an invented memory and a pretend GitHub and Gemini |
| `tools/weak-points.mjs` | The same weights, for the vault: GitHub runs it after each round |
| `evals/` | The exam of the agents, with the real Gemini and cases with a known answer |

## The agents

```mermaid
flowchart LR
  A[A wrong answer] --> C{Does the code know why?}
  C -->|yes: spelling, capitals, 15 or 50, same mistake as before| R[The reason, for free]
  C -->|no| D[Detective]
  D --> R
  R --> M[(Memory in GitHub)]
  M --> K[Coach: talks, looks things up with tools, plans the day]
```

| File | Its job |
| :-- | :-- |
| `gemini.mjs` | The only door to Gemini: one try for each model, rest after a limit, a limit for each agent and one for the day |
| `known.mjs` | What the code can explain without asking anybody, and when it is worth asking |
| `diagnosis.mjs` | The question of the detective, and what is accepted as an answer |
| `loop.mjs` | Think, use a tool, look, answer. With a maximum of steps. What the tools change is saved only if the whole turn went well |
| `tools.mjs` | What the coach can look up and save. The arguments are always checked. Mistakes are counted here, by the code: the model only reads the number |
| `mastery.mjs` | **What he needs most.** Arithmetic only: a mean with memory and doubt for each skill and each of its parts, the share of time and of questions that each one gets, and `tune`, which adjusts the model to his answers when there are enough. No AI writes these numbers: the coach only reads them |
| `reader.mjs` | Texts made to measure, checked by a second reader |
| `coach.mjs` | `Team`: what the screens use. In the chat, one agent answers and another corrects the message, at the same time |

The instructions are not here. They are in the private vault of the student (`00-System/agent/coach.md`, `contract.json`, `config.json`), so he can change how it teaches without touching the code.

## Change something

```bash
npm install
# edit src/…
node build.mjs     # writes index.html
npm test           # lint, build, unit tests and browser tests. CHROME=/path/to/chrome uses your own browser
GEMINI_API_KEY=… VAULT=../obsidian-estudio node evals/run.mjs   # only if you changed the agents
```

GitHub runs `npm test` on each push.
