# JudgeCraft — منصة سقراط الذكي للبرمجة التنافسية

A rebuild of the JudgeCraft training platform, written from scratch for the BATU ICPC
hackathon (December 2026). Arabic-first, right-to-left, with a real judge for Python and
C++ and a coach that refuses to hand over the answer.

## What is in this build

- **Home** (`/`) — hero, live counts from the database, latest problems, topics.
- **Problems** (`/problems`) — server-rendered list with search, difficulty and topic
  filters. Every filter is a URL, so it works without JavaScript and is crawlable.
- **Problem workspace** (`/problems/[slug]`) — statement, limits, samples, per-language
  starter code, editor, custom-input run, submit, verdict panel, and the Socrates panel.
- **Judge** — compiles C++ with `g++ -O2 -std=c++17` and runs Python 3, one test at a time,
  stopping at the first failure. Verdicts: AC, WA, TLE, RTE, CE, OLE.
- **Socrates** — an OpenAI-compatible provider chain (primary plus optional fallback) with a
  deterministic guard that runs on every reply. No key, a provider outage, or a reply that
  leaks code all degrade to a labelled canned question instead of an empty panel.
- **Health** (`/api/health`) — `{status, judge_ready, languages, runner, load}`.

Not built yet: accounts, contests, leaderboard, boxes/materials, the admin panel, the
weakness map, translation, and the general assistant. The data model keeps room for them.

## Stack

Next.js 15 (App Router, TypeScript) · React 19 · SQLite through `better-sqlite3` ·
hand-written CSS design system (navy and gold, RTL) · one Node process, one port.

The judge and the site share the process on purpose: no second service, no proxy, nothing to
drift out of sync on a free host.

## Security notes

- Student code runs as the unprivileged container user, in a throwaway directory, with a
  minimal environment (no server variables, so no API key can leak into a submission).
- `runner/jcrun.c` applies `RLIMIT_AS` / `RLIMIT_CPU` / `RLIMIT_NOFILE` / `RLIMIT_FSIZE`,
  sets `PR_SET_NO_NEW_PRIVS`, and installs a seccomp filter that returns `EPERM` for every
  socket syscall. Verified: `socket.socket()` and DNS lookups fail inside judged code.
- The judge is rate limited per visitor, per IP and globally, and runs at most
  `JUDGE_MAX_CONCURRENT` jobs; extra submissions get `429` instead of queueing.
- Hidden tests and reference solutions never leave the server: the problem page ships only
  the visible samples.

## Running locally

```bash
npm install
npm run seed      # optional: seeds happen automatically on first request
npm run dev
```

Environment variables are documented in `.env.example`. Nothing is required to browse and
judge; `MODEL_API_KEY` / `MODEL_BASE_URL` / `MODEL_NAME` turn on the real coach.

## Problem bank

Twelve hand-written problems in `src/lib/content/problems.ts`, each with Arabic statement,
constraints, starter code for both languages and a reference solution. Expected outputs are
frozen into `src/lib/content/tests.generated.json` by `npm run freeze`, which also
cross-checks that the Python and C++ references agree.
