# The backup

A [Cloudflare Worker](https://developers.cloudflare.com/workers-ai/) that answers when Gemini cannot. Why it is like this is in [decision 7](../docs/decisions/0007-a-backup-that-speaks-gemini.md).

| File                 | What it does                                                              |
| -------------------- | ------------------------------------------------------------------------- |
| `backup.js`          | Who can ask, which model answers, and what it says when it cannot         |
| `gemini-language.js` | Translates a question of Gemini for the other models, and the answer back |
| `pass.js`            | Checks that the pass was signed by the vault                              |

- **Its exam:** in the vault, _Actions → Exam of the agent → Run workflow → backup_.
- **To publish a change:** `cd backup && npx wrangler deploy`
- **To turn it off:** delete `00-System/agent/backup.json` in the vault and the Worker in Cloudflare.
