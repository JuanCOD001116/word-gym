# 5. The key stays in the browser, so the browser has to protect it

**Status:** accepted, December 2026.

## Problem

Without a server, the key of the private repository and the key of Gemini live in the browser of the student. A foreign script inside the page could read them. The app also draws texts that a language model wrote.

## Decision

- **One program.** The page has a Content Security Policy with the hash of its own script. The browser runs that script and no other, not even one inside an `onerror`.
- **Two destinations.** The page can only send data to `api.github.com` and to Gemini. It asks nothing to other companies: the font is in this repository.
- **A small key.** It opens one repository, and only its contents.
- **Everything is escaped.** The texts of the student and of the model go through `escapeHtml`.
- **Copies are deleted with the key.** To work without a connection, the browser keeps a copy of the files. "Forget the key on this device" deletes it too.
- **Errors without texts.** The app saves its own errors in the private repository. Everything inside quotes, keys and addresses are removed first.

`tests/e2e/security.spec.mjs` tries to break the first two rules in a real browser.

## What it costs

- The hash changes with each build, so `index.html` cannot be edited by hand.
- Styles inside the elements are still allowed, because the bars and the charts use them.
- An extension of the browser, or somebody with the device in their hands and the session open, can still read the key.

## When to change it

If other people use the app: then the keys go to a server, and each person signs in.
