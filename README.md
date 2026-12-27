# Word gym

A web app to learn English: spaced repetition, IELTS listening, speaking, writing and reading. No server and no framework: one page that reads and writes files in the private repository of each person, with their own key, which stays in their browser. **This repository has no personal data.**

Live: https://juancod001116.github.io/word-gym/ ("Try the demo" works without any key)

## How it is made

| Path | What it is |
| :-- | :-- |
| `src/page.html` | The skeleton of the page |
| `src/css/`, `src/js/` | The code, in small files by topic. They share one scope and go in the order of their number |
| `build.mjs` | Joins them into `index.html`, which is what GitHub Pages serves |
| `ipa/` | Pronunciation of 56,000 words, one file per letter ([credits](ipa/CREDITS.md)) |
| `tests/` | Tests in a real browser, with an invented memory and a pretend GitHub and Gemini |

## Change something

```bash
npm install
# edit src/…
node build.mjs     # writes index.html
npm test           # needs Chromium: npx playwright install chromium
```

GitHub runs the same tests on each push. They fail if `index.html` was not built again.
