# 1. The memory is files in GitHub, without a server

**Status:** accepted, December 2026.

## Problem

One person studies on a phone, a tablet and a computer, and also with a tutor that reads text files in Obsidian. The progress must be the same everywhere, be private, and cost nothing.

## Decision

The progress is text files, one record per line, in a private repository. The app reads them with the GitHub API. It never edits them: each round is a **new file** in an inbox, and a scheduled job adds it to the progress.

## What it gives

- Two devices never write the same file, so there are no conflicts.
- Every change has a date and can be undone.
- Obsidian, the scripts and the app use the same files.

## What it costs

- The app downloads whole files. This is fine for one person and thousands of records, not for many users.
- A round takes a moment to be counted, because a job has to run.
- The person needs a GitHub key.

## When to change it

If the app gets slow to open, or if other people use it. Only `src/services/memory.js`, `outbox.js` and `github.js` know that the data is in GitHub, and `coach-team.js` gives it to the agents.
