# The exam of the agents

These files are not data of the app. They are questions whose right answer is known, to check that the real Gemini still works well after somebody changes the instructions of an agent. The app never reads them, and they do not grow when the student practises.

| File in `cases/`         | What it examines                                                                 |
| :----------------------- | :------------------------------------------------------------------------------- |
| `detective.json`         | Does it find why an answer is wrong?                                             |
| `coach.json`             | Does it use its tools, and does it stay on its subject?                          |
| `message-corrector.json` | Does it find the mistakes of a message, without inventing any?                   |
| `answer-corrector.json`  | Does it know when a different answer is also right?                              |
| `finder.json`            | Does it find the whole expression, and leave out the rest?                       |
| `feedback.json`          | Does it hear what is right but strange, and leave alone what is already natural? |
| `debrief.json`           | Does the report tell the truth, with his words and without invented numbers?     |
| `listener.json`          | Does it write what he said, with his mistakes? (voices in `audio/`)              |
| `text-writer.json`       | Does it write a text with the words that it was given?                           |

With `ONLY=listener` it examines one file, so a small change does not use the questions of the whole day.

`run.mjs` asks everything and counts the points. A model never answers twice the same, so 80% is enough to pass.

To add a case, copy one of the same file and change it. Add one only when an agent fails in a new way.
