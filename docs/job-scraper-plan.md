# Job Scraper: plan

Status: approved 2026-12-13. Checkpoint 7 is in progress.

## Goal

Every morning, find new internships and entry-level jobs in AI automation, backend and
full-stack that are open to someone in India. Score how well each one fits, keep them in a
Google Sheet, and show them in the hub with a direct apply link.

Not included: applying to jobs automatically, LinkedIn, Naukri, Indeed or any site without an
official feed, and anything that needs a paid key.

## How it works

```
n8n, daily 06:00                                   Google Sheet            Hub
company boards ─┐
                ├─ filter ─ drop known jobs ─ score ──> Jobs tab <──> n8n webhook <──> Jobs page
Himalayas ──────┘                        (Ollama)
```

1. **Collect.** Read the career boards (Greenhouse, Lever, Ashby) listed in the sheet, and the
   Himalayas search feed for India. One failing source does not stop the others.
2. **Filter by rules.** Role, level and location are matched in code, not by the AI. This is fast
   and predictable, and it cuts about a thousand jobs to a few dozen.
3. **Drop known jobs.** Each job has a fixed id, so running twice never adds duplicates.
4. **Score.** `qwen3:4b` reads the description, lists the skills it asks for and pairs each with a
   skill from the Profile tab, or none. Code drops any skill the ad does not mention, works out the
   match and writes the reason, so it can never claim a skill that is not in the profile. Code then
   adds points for internships, Bangalore and remote.
5. **Save.** New rows go to the sheet. Jobs that left their source are marked closed, not deleted.
6. **Report.** A failed source or run posts an event to the hub's existing event feed.

Scoring takes roughly 25 to 65 seconds per job, with the model's thinking mode off. The workflow
scores at most 25 jobs per run (under 20 minutes), internships first, and leaves the rest for the
next run.

## The Google Sheet

| Tab | What it holds |
|---|---|
| Jobs | id, found, title, company, location, remote, level, source, link, salary, posted, tags, fit score, reason, status, last seen |
| Companies | Board type and company name. Add or remove a row to follow or drop a company. |
| Profile | Your skills, used for scoring. Only rows named "... skills" or "... tools" count, separated by commas. |

`status` is `new`, `saved`, `applied`, `hidden` or `closed`. It can be changed in the sheet or in
the hub; the scraper only ever sets `new` and `closed`, and never closes a job marked `applied` or `hidden`.

The Companies tab starts with 33 boards that had India jobs when tested.

## Changing the workflow

The rules live in `n8n/job-scraper/rules.js` and are tested with `npm test`. `node
n8n/job-scraper/build.mjs` prints the workflow with the rules inlined. n8n does not read this repo,
so a change to the rules must also be put into the workflow's Code nodes.

## How the hub reads the sheet

| Option | Trade-off |
|---|---|
| **Through an n8n webhook (chosen)** | The Google key stays in n8n only. No new dependency. Needs n8n running, which the hub already monitors. |
| Hub calls Google directly | Works while n8n is down, but puts a second copy of the Google key on the hub and adds sign-in code. |
| Sheet published to the web | Simplest, but makes the data public. Breaks the rule against public exposure. |

The webhook is the n8n workflow "Hub: list jobs" (source: `n8n/hub-jobs.src.js`). It requires the
secret header `X-Hub-Secret`. The hub keeps that secret in `.env` as `JOBS_WEBHOOK_SECRET` and never
sends it to the browser. The same workflow changes a row's status when a button is pressed in the
hub. Answers are cached for five minutes.

This replaces the older idea in CLAUDE.md of keeping jobs in SQLite: the sheet is the only copy.

## The Jobs app in the hub

Replaces the Placeholder app, using the existing plug-in pattern.

- List sorted by fit score, showing title, company, location, level, score, reason and age.
- Filters: level, source, status and a text search.
- Actions: Apply (opens the source), Save, Applied, Hide.
- A visible link back to Himalayas on its jobs, as its terms ask.

## The pipeline log in the hub

Automations lists every run of every workflow. A run's page shows its steps and each request it sent:
where to, the result and the time. The hub reads this from n8n, which already records it, and sends
the browser only a summary: no keys, code or answers. While a run is going, n8n reports only that it
is running; the steps appear when it ends.

## Checkpoints

| # | Checkpoint | Done when |
|---|---|---|
| 7 | Google setup, sheet and n8n workflow | A manual run adds real, scored jobs to the sheet, and a second run adds no duplicates |
| 8 | Jobs app in the hub, read only | Jobs, filters and apply links work at `http://homelab:4000` on Mac and phone |
| 9 | Save, Applied and Hide from the hub, then switch on the daily schedule | A change in the hub shows in the sheet, and the 06:00 run adds jobs by itself |

## Needed from the user

A Google service account, its key added to n8n, and the sheet shared with it. The normal Google
sign-in is not an option here: Google only accepts `https` or `localhost` return addresses, and
n8n runs at `http://homelab:5678`.
