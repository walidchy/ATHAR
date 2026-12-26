# ATHAR — progress notes

Last updated: 2026-12-26
Maintainer: Walid Chyboub (`chyboubwalid@gmail.com` — https://walidchyboub.com/)

This file says what exists, what was checked and how, and what is still open.
It is kept current while work is in progress, so it can be read cold.

## Where the product stands

| Area | State |
|---|---|
| Atlas of crafts (`/crafts`) | Works. 46 crafts, each at one of four levels: named, sourced, recorded, taught. Map, search, filters. |
| Craft worlds (`/crafts/[slug]`) | Works. One environment per craft, with its paths, lessons, studio, sources, knowledge graph and search. |
| Lessons (`/courses`, `/learn/...`) | Works. Three editorial courses in English, French and Arabic, interactive figures, quizzes marked by the server, notes, bookmarks, the mentor beside the lesson. |
| Studios (`/workshops/[slug]`) | Works. Zellige (cut-tile geometry), loom (drafts), joinery (3D stool with a 2D fallback), and a bench cut from a recording. Every verdict comes from a deterministic engine, mirrored on the server. |
| Mentor (`/tutor`) | Works. Answers only from approved lessons and recordings, shows the passages, says when they are silent. Quotes word for word when no language model is connected. |
| Learner space (`/dashboard`, `/paths`, `/profile`, `/portfolio/[slug]`) | Works. |
| Accounts | Works. Cookie session, e-mail confirmation, password reset, list of devices, export and deletion of one's data. |
| Recording pipeline (API) | Works, tested end to end: upload, rights statement, transcript, steps, draft lesson, review, publication, withdrawal. |
| Contributor, reviewer and administrator screens | **Missing.** The API is complete, the pages are not built. See F01, F02. |
| Project and rules pages | About, mission, roadmap, contact, privacy, terms, content and rights: written in three languages. Accessibility: not written until its claims are checked again. |

## Checks run on 2026-12-26, before the finishing pass

| Check | Result |
|---|---|
| `pytest` (API) | 262 passed |
| `vitest run` (web) | 245 passed, 9 files |
| `tsc --noEmit`, `eslint` | clean |
| `next build` | passes; 103 kB of shared script, heaviest page 145 kB |
| `npm audit --audit-level=high` | 0 vulnerabilities |
| Production build, 31 screens in 7 combinations of language, theme and width (390, 1440, 2200 px) | 217 loads, none failed, no sideways overflow, no control or field without a name, one `h1` on every page |
| Keyboard only, bad input, a brand-new account | see F07 and F09; empty states and error messages are in place |

## Finishing pass

Started 2026-12-26. Goal: from "it works" to finished.
Weight says how much a finding matters to someone who opens the product or the repository.

### What is wrong

| # | Finding | Where | Weight | Status |
|---|---|---|---|---|
| F01 | Links that lead to a missing page: Contribute (header, footer, landing, craft pages), About, Mission, Roadmap, Contact, Privacy, Terms, Content and rights, Accessibility, and Studio, Review, Admin in the account menu | 12 routes | high | About, Mission, Roadmap, Contact in `49b3851`; Privacy, Terms, Content and rights in `60367ca`; Accessibility, Contribute, Studio, Review, Admin still open |
| F02 | No screen to send a recording and prepare its lesson, none to review, none to administer: the pipeline can only be driven through the API | web | high | open |
| F03 | `Start-ATHAR.bat` runs a module that no longer exists (`app.seed`), starts the API on port 8000 and prints the wrong addresses | launcher | high | fixed in `a70f766`, run on Windows 11 |
| F04 | `docker-compose.yml`: the API image cannot see `content/`, the web image is built with a variable the app no longer reads, Redis is started and never used | compose, Dockerfiles | high | fixed in `38d269e`; CI builds and starts the containers (`e68b3b5`) |
| F05 | README, ROADMAP and the documents under `docs/` describe the application as it was before the rebuild | docs | high | open |
| F06 | CI runs on `main` only, so this branch has never been through it, and it does not run the web unit tests | `.github/workflows/ci.yml` | high | fixed in `db1a10b` |
| F07 | Phone menu: Escape does not close it, it does not take the focus, Tab walks out behind it. The language and account menus are announced as menus and ignore the arrow keys | `Header.tsx` | medium | fixed in `00663ff` |
| F08 | `public/sw.js` and `public/offline.html` are shipped but nothing registers the worker; the offline page has the old look and one language | web | medium | open |
| F09 | After a wrong password the focus is lost, because the button is disabled while it works | door forms | medium | fixed in `cf1cee8` |
| F10 | Two elements share an id on every page (the logo is drawn twice); `studio` twice on a craft page | `Logo.tsx`, `WorldPage.tsx` | low | fixed in `0e6b8df` |
| F11 | Text smaller than 12 px in a few labels (10.4 to 11.5 px) | studios, craft page, course page | low | open |
| F12 | Muted text at 4.2:1 on the panel of the recording bench, light theme | `ProcessBench.tsx` | low | open |
| F13 | A missing page carries the home page's title, and its sign-in links bring the visitor back to the missing page | `not-found.tsx`, `Header.tsx` | low | fixed in `d9b4cee` |
| F14 | Heading levels skip a step | `/dashboard`, recording bench | low | open |
| F15 | In Arabic, craft cards print the Arabic name twice | `WorldCard.tsx` | low | open |
| F16 | No `robots.txt`, no sitemap, no `favicon.ico`; the web manifest still carries the old description | web | low | open |
| F17 | Phone: the piece counter of the zellige tray is clipped, and a long skill name runs off the recording bench. Arabic: a measurement overlaps its label in the joinery figure | studios | low | open |
| F18 | The page title repeats the name when a lesson and its course share it | lesson page | low | open |
| R01 | Dependencies nobody imports: `framer-motion`, `@testing-library/*`, `jsdom`, `openapi-typescript`. `@playwright/test` is installed and no end-to-end test exists | `apps/web/package.json` | medium | packages removed in `f571868`; end-to-end tests still open |
| R02 | ESLint 8 is out of support | web | medium | fixed in `f571868` |
| R03 | No formatter. 1,600 lines of TypeScript run past 120 characters and 260 past 200; the same habit in Python | whole repository | medium | fixed in `b1713c8` (web) and `740e0dd` (API) |
| R04 | The API has no linter configured | `apps/api/pyproject.toml` | low | fixed in `5a18740` |
| F19 | Copying `.env.example` to `.env`, as the file says to, gave the API an empty database address, an empty session secret and an empty storage folder | `app/core/config.py` | high | fixed in `f60f243`, with a test |
| F20 | Behind a proxy the API believed the first entry of `X-Forwarded-For`, which the visitor writes: the limits on sign-in and registration could be stepped around | `app/core/deps.py` | high | fixed in `1f15f1a`, with a test |
| F21 | The dependency audit fails on an advisory published 2026-12-22 for Pillow (GHSA-rr9w-vmjp-9cg9). No release fixes it; the API does not use the affected function | CI | low | named exception in `41ab1a0`, to remove when Pillow publishes a fix |
| F22 | A button with cut corners showed no focus ring at all: the cut clips the outline. In Arabic the outlined button lost its border on one corner | `globals.css` | high | fixed in `cda2009` |
| F23 | An install set to an OpenAI-compatible provider with no address was reported as using a language model while every answer was a quotation; nothing told a signed-out visitor either way | API | medium | fixed in `6135178` |
| F24 | The outbox kept the whole text of a message after sending it, with its single-use link, while the token itself is stored as a hash | `app/core/mailer.py` | medium | fixed in `5764744` |
| F25 | The landing page printed the date of the programme's figures as stored: "as of 2026-06" | landing | low | fixed in `ef4a9ba` |
| F26 | The mark under the current page was dark green on charcoal in the dark theme | header, tabs | low | fixed in `49b3851` |
| D01 | Small labels in tracked capitals above most headings and panels; arrows appended to link texts | most screens | medium | open |
| D02 | Colours written inside components instead of tokens (25 files); no scale for spacing, radius, shadow or motion | web | medium | scales named in `d1eddfc`; components still to move onto them |
| D03 | The sentence under the landing headline could be about any product | landing | low | open |

### What was already right, and stays

The zellige wall of the landing page and the studios are the screens with the most character: the rest is brought up to them, not replaced.
Cut corners instead of rounding, the warm palette, Kufam for display and IBM Plex Sans for text, one environment colour per craft.

### Needs Walid

1. **History of this branch.** The commits pushed to `redesign/the-wall` before 2026-12-26 are not all recorded under the name and address used since. Making the history uniform means either rewriting pushed commits (a force-push) or squashing the branch when it is merged into `main`. Nothing was rewritten: pushed history stays as it is until you choose.
2. **Merging into `main`, deployment, the public address.** Not done. They are yours to decide.

### Ideas, not built

Filled in as the pass goes on.

### Cannot be checked from this machine

Filled in as the pass goes on, with the steps to check each item.
