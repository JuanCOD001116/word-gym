# The clock

A [Cloudflare Worker](https://developers.cloudflare.com/workers/) that starts the two reminders on time. GitHub prepares the day and sends the notifications, but its own schedule can start hours late. A start asked from outside runs at once.

| In Colombia | UTC cron      | Starts                 |
| ----------- | ------------- | ---------------------- |
| 8:40 a.m.   | `40 13 * * *` | `daily-words.yml`      |
| 6:50 p.m.   | `50 23 * * *` | `evening-reminder.yml` |

- **Cost:** two of the five schedules and two starts a day, inside the free plan.
- **The key:** a fine-grained GitHub token for the private repository only, with one permission: _Actions, read and write_. It lives in Cloudflare as the secret `GITHUB_KEY`, never in this code.
- **No address:** the Worker does not answer to the internet. It only wakes up by itself.
- **If it fails:** it tries three times and then the moment appears in red in Cloudflare. The schedule of GitHub stays as a reserve, and each reminder is sent only once a day.
- **What the error means:** _401_, the key is wrong or old. _403_, it does not have the permission _Actions, read and write_. _404_, it cannot see the private repository: choose it in the settings of the key.

## To change an hour

Change it in `clock.js` and in `wrangler.jsonc` (a test checks that they are the same), and publish it:

```bash
cd clock && npx wrangler deploy
```
