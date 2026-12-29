# The clock

A [Cloudflare Worker](https://developers.cloudflare.com/workers/) that wakes up every ten minutes. It does three things that the schedule of GitHub cannot, because it can start hours late:

- **It posts the notifications of that minute.** GitHub prepares them for the next three days each time that something changes, and leaves them in a file of its Actions, called `messages`. Each one is encrypted for one phone and signed. The clock cannot read them, and it holds no key to write others.
- **It starts the work that needs a fixed hour:** the day at 8:30 a.m. and the new exercises at 9:10 a.m., in Colombia.

- **It watches.** Every morning at 10:20 it looks if the work of the day ended, if some job failed and has not worked again since, and if its key ends soon. GitHub has already written what to say, closed, with the name of its condition: the clock only posts it if the condition is true. And if the clock itself stops, GitHub says it.

```mermaid
sequenceDiagram
  App->>GitHub: a finished activity
  GitHub->>GitHub: writes and closes the messages of three days
  loop every ten minutes
    Clock->>GitHub: the last file of messages
    Clock->>Phone: only the ones of this minute
  end
```

- **Cost:** one of the five schedules and 144 starts a day, inside the free plan. The messages do not use minutes of GitHub.
- **The key:** a fine-grained GitHub token for the private repository only, with one permission: _Actions, read and write_. It lives in Cloudflare as the secret `GITHUB_KEY`, never in this code. It cannot read the notes.
- **No address:** the Worker does not answer to the internet. It only wakes up by itself.
- **If it fails:** it tries three times and then the moment appears in red in Cloudflare.
- **What the error means:** _401_, the key is wrong or old. _403_, it does not have the permission _Actions, read and write_. _404_, it cannot see the private repository: choose it in the settings of the key.

| File          | What it does                                        |
| ------------- | --------------------------------------------------- |
| `clock.js`    | What happens at each moment                         |
| `messages.js` | Finds the messages of now and posts them            |
| `github.js`   | The requests to GitHub, with patience when it fails |
| `watch.js`    | Looks if something is wrong, once a day             |
| `unzip.js`    | Opens the zip where GitHub puts its files           |

## To change an hour or a text

The hours and the texts of the notifications are not here. They are in the vault: `domain/notifications.py` and `00-System/messages.md`. Nothing has to be published again.

To publish a change of the clock:

```bash
cd clock && npx wrangler deploy
```
