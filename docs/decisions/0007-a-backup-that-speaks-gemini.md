# 7. A backup that speaks the language of Gemini

**Status:** accepted, December 2026.

## Problem

The free limit of Gemini ends some days, and sometimes nobody answers there. Then the corrections and the coach stopped until the next morning.

## Decision

A small Cloudflare Worker, [`backup/`](../../backup/), that answers with open models:

- **It has the same door as Gemini.** It takes the body of `generateContent` and gives the same kind of answer. So the instructions, the form of each answer, the limits of each agent and the checks of the code are the same, and no screen knows who answered.
- **Gemini is always first.** The client only asks the backup when every model of Gemini has failed.
- **Two models, chosen with the exam of the agents** (28 December 2026):

| Who                                                  | Points | What failed                                                 |
| ---------------------------------------------------- | -----: | ----------------------------------------------------------- |
| Gemini                                               |   98 % | An answer that was too long                                 |
| Gemma 4 26B alone                                    |   92 % | In the chat it said numbers without looking at the data     |
| gpt-oss 20B alone                                    |   88 % | Four reasons without an answer                              |
| **Gemma 4 26B to correct, gpt-oss 120B in the chat** |   96 % | It looked at the weights, but it did not use them in a plan |

- **Only the free questions.** The account has the free plan, so when they end Cloudflare answers with an error, and the app waits for Gemini as before.

## Who can use it

It has a public address, so it asks for a pass. GitHub signs it with the key of the notifications and leaves it in the private vault. The Worker only has the public half of that key: there is no secret in it, and nobody has to copy one. A pass lasts 60 days, and it is renewed one month before it ends.

## What it cannot do

It does not hear, so speaking waits for Gemini. And it does not write the content of the next days in GitHub: that stays with Gemini, because what is wrong there would stay in the vault.
