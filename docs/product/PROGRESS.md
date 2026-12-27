# ATHAR — progress notes

Last updated: 2026-12-27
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
| Contributor screens (`/contribute`, `/studio`, `/studio/new`, `/studio/[id]`) | Works. Name a craft, send a film, a sound recording or a written account with its statement of rights, follow the preparation, correct the words and the steps, send the lesson to a reviewer, withdraw or delete. Driven in a browser with real films, see the checks of 2026-12-27. |
| Reviewer screens (`/review`, `/review/[id]`) | Works. The queue of lessons waiting, the crafts named by visitors (accepted into a family or declined in place) and the lessons decided lately; the desk where a lesson is read against its recording, then published, sent back with a note or refused. A published lesson can be reopened with a note; an administrator can take one offline and put it back. Driven in a browser, see the checks of 2026-12-27 on the reviewer screens. |
| Administrator screens (`/admin` and seven pages under it) | Works. What is waiting for someone; accounts and roles; sources and their rights, with links to films and pages published elsewhere; the catalogue of crafts, studios and lessons; what the mentor can cite and how well it is found; the preparations; the install and what it costs; the log. Driven in a browser, see the checks of 2026-12-27 on the administrator screens. |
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

## Checks run on 2026-12-27, on the contributor screens

| Check | Result |
|---|---|
| `pytest` (API) | 288 passed |
| `ruff check`, `ruff format --check` | clean |
| `npm run check` (web: eslint, tsc, prettier, vitest) | clean; 337 tests, 13 files |
| `next build` | passes; 103 kB of shared script, heaviest page 145 kB, the workbench 127 kB |
| A film in English, sent and prepared in a browser | stopped, started again, six lines and two steps; a corrected line marks the steps as behind the words, cutting them again clears it; withdrawn, deleted, its address answers 404 |
| A film with no sound | stops with "Nobody is heard speaking", leads to the box for the words; typed, saved, prepared into a step; deleted |
| A written account | untimed lines, steps moved with the keyboard and saved; publication held back, then allowed in place with the focus on "Not now" first; sent to a reviewer; deleted |
| A film that was only kept | "Kept, not prepared", one button; allowed, prepared into six lines and two steps; deleted |
| The draft's page in English, French and Arabic, light and dark, at 390, 768 and 1440 px | no sideways overflow, no console error |
| The draft's page with the keyboard only | 70 stops in reading order, a visible ring on each |

## Checks run on 2026-12-27, on the reviewer screens

| Check | Result |
|---|---|
| `pytest` (API) | 291 passed |
| `ruff check`, `ruff format --check` | clean |
| `npm run check` (web: eslint, tsc, prettier, vitest) | clean; 352 tests, 14 files |
| `next build` | passes; 103 kB of shared script, `/review` 118 kB, `/review/[id]` 140 kB, heaviest page 146 kB |
| Every commit of the series, checked out on its own | API: lint and the tests of the pipeline and of administration pass at each; web: types, lint and unit tests pass at each |
| A lesson decided from the queue, in a browser, with the keyboard | publishing with nothing ticked puts the focus on the first point and says why; sending back with no note puts it on the note; refusing asks twice with the focus on "keep it", Escape answers no. Sent back, read by its author on the workbench, sent again, published as version 1, reopened with a note, published as version 2, taken offline by an administrator, put back |
| A craft named by a visitor | declined with a note; another accepted into a family, its page then answers 200 and the queue says no craft is waiting |
| Someone else decides while the lesson is open | the page says so, shows where the lesson stands and takes the form away |
| A reviewer opens a lesson made from their own recording | told that someone else has to review it, no decision offered, the API answers 403 when forced; an administrator is offered the decision |
| A lesson written by the editorial team, on the desk | figures in the reader's language, every kind of question with its answer in words, one column |
| The queue and the desk in English, French and Arabic, light and dark, at 390, 768 and 1440 px | no sideways overflow, no console error |
| The desk with the keyboard only | 32 stops in reading order, a visible ring on each |

## Checks run on 2026-12-27, on the administrator screens

| Check | Result |
|---|---|
| `pytest` (API) | 294 passed |
| `ruff check`, `ruff format --check` | clean |
| `npm run check` (web: eslint, tsc, prettier, vitest) | clean; 385 tests, 15 files |
| `next build`, from the committed state in a separate checkout | passes; 103 kB of shared script, the administration pages 107 to 119 kB, heaviest page 146 kB |
| Who gets in | a visitor is sent to sign in and comes back to the page asked for; a learner and a reviewer are told the page is for administrators, see no link to it, and the API answers 403; the pages are marked `noindex` |
| Accounts, with the keyboard | found by name; a role given and taken away, the account closed ("May not sign in") and reopened; a save with nothing changed sends nothing; one's own administrator access and own account are disabled and the API answers 409 when forced |
| Sources and rights | an empty form puts the focus on the first of four field errors; a private address and a YouTube video marked public domain are refused in words; a page is registered, its status changed after the sentence that says what the change does, and deleted after a question that puts the focus on "keep it"; a source from the content files carries no button |
| A link, from the form to the craft's page | a film appears at once; a page registered as waiting for review appears once cleared; both leave when kept out and when deleted |
| What a status does to a published recording | held for review: the lesson stays online without the film, the film answers 404, its bench closes; shown only: all of it is back; kept out: the lesson goes offline. Now an API test |
| Catalogue | a craft hidden (its page answers 404) and shown again; a studio closed and opened; a studio whose recording may not be shown is refused in a sentence under its row; search ignores accents |
| Knowledge | the measure runs on 49 questions and lists every miss; the index is rebuilt (242 passages) with a busy label; questions that found nothing are listed |
| Preparations | a preparation started from a contributor's bench appears by itself within 20 s; stopped with the keyboard, the focus goes to its title; started again, it ends as "Prepared, 2 attempts" |
| Log | a hundred entries, then the rest, with the focus on the count; filtered by area; each entry names its subject |
| The server stops answering | a save keeps the question open with its ticks and says why; the form to register a link keeps what was typed; every list says it could not be read. With the API really stopped, the page says "That did not work." and "Try again" brings it back once the API runs |
| The eight pages in English, French and Arabic, light and dark, at 320, 390, 768 and 1440 px | no sideways overflow; tables scroll inside their own box, which takes the keyboard |

## Finishing pass

Started 2026-12-26. Goal: from "it works" to finished.
Weight says how much a finding matters to someone who opens the product or the repository.

### What is wrong

| # | Finding | Where | Weight | Status |
|---|---|---|---|---|
| F01 | Links that lead to a missing page: Contribute (header, footer, landing, craft pages), About, Mission, Roadmap, Contact, Privacy, Terms, Content and rights, Accessibility, and Studio, Review, Admin in the account menu | 12 routes | high | About, Mission, Roadmap, Contact in `49b3851`; Privacy, Terms, Content and rights in `60367ca`; Contribute in `80273fc`; Studio in `766cc83`; Review in `089ac02` and `0a4d6c1`; Admin in `fd8faee` and the seven commits after it; Accessibility still open |
| F02 | No screen to send a recording and prepare its lesson, none to review, none to administer: the pipeline can only be driven through the API | web | high | contributor screens built (`766cc83`, `a04c9c1`, `41ea51a`, on the rules of `58cb798`); reviewer screens built (`089ac02`, `0a4d6c1`, on the rules of `da062a2`); administration built (`fd8faee` to `39ff6f7`, on the rules of `59930be`) |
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
| F27 | An upload that was opened and never finished stayed on the disk and counted against its owner for ever: after three of them nobody could send anything | API | medium | fixed in `5007047`, with a test |
| F28 | The trail at the top of a page was announced as "Breadcrumb" in every language | `ui.tsx` | low | fixed in `1f3a1b0` |
| F29 | An address that points inside a page (`#rights`) scrolled its target under the fixed header | `globals.css` | low | fixed in `c8918f9` |
| F30 | Every form said what stopped it in its own way, and half of them showed the API's English sentence | door, profile, contribute | medium | fixed in `16a0c78` and `a919cd7` |
| F31 | A recording had to leave in one request: a cut connection lost the whole file, and a line that went quiet hung without ever saying so | web, API | high | resumable upload in `07f9bb9`; pieces of 1 MiB that halve after a failure and give up after 90 s of silence in `b306daf`, with tests. Cut and resumed in a browser |
| F32 | A contributor could not read what the reviewer wrote, nor know before sending whether the server can write down speech. An account that sent a recording was not shown the way back to it | API | medium | fixed in `fb09658` and `8b26dde` |
| F33 | Saving a corrected transcript erased the machine's doubt on the lines nobody had touched | API | medium | fixed in `21da8ad`, with a test |
| F34 | A sentence about a field stayed on screen after the field was put right | every form | medium | fixed in `eb0964c`; the studio screens are written the same way |
| F35 | The speech model handed back 28 seconds of English as one segment: one caption, one line, one step. It also wrote "This is" into the silence after the last sentence | `speech.py` | high | cut into sentences timed by their own words in `0ac238f`; words put into a silence left out in `3d29325`. Both with tests, and measured on two real films: six lines each |
| F36 | A film with no sound track stopped with "The sound of this recording could not be read", or blamed a missing speech model | pipeline | medium | fixed in `f67e561`, with a test; the workbench then leads to the box for the words instead of offering the same request again |
| F37 | Dates were written in the time zone of whoever drew the page: a server in UTC and a reader in Morocco disagree about the day late in the evening, and always about the hour, which React reports as hydration errors. In Arabic the date was all figures (27/12/2026) | `format.ts` | medium | fixed in `534bddf`: UTC on both sides, month in words in the three languages. The test changes the machine's time zone itself |
| F38 | A statement of rights could never be widened: a draft made without the permission to publish could not be sent to a reviewer, and a recording sent without the permission to draft stayed "kept" for good | API, workbench | high | fixed in `77dbbd0` (API, only the holder, the earlier statement kept and closed) and `9ca8d45` (asked in place) |
| F39 | A lesson waiting for a decision showed its exercise as a link, and the exercise only opens with publication: a reviewer who followed it met a missing page | lesson blocks | medium | shown closed until publication, in `0a4d6c1` |
| F40 | A lesson taken offline had no way back: the only road to "published" was a new review, which a lesson written by the editorial team cannot have | API | high | `POST /review/courses/{id}/restore` in `4986c88`, with a test; never for a lesson that was refused or withdrawn |
| F41 | Reopening a published lesson wrote "Reopened after publication." as the note its author reads, in English, whatever the reason | API | medium | the reviewer's own note is kept, in `65eaf82`; the desk asks for it |
| F42 | A reviewer learned that a recording was their own from a 403 after ticking every point. Neither that rule nor taking a lesson offline had a test | API | medium | the lesson says so before a decision is offered, in `2721805`; both tested |
| F43 | The expected answer of a matching question was printed as "[object Object]", several right answers were numbered as if their order mattered, and an angle was written "45 °" | workbench, desk, quiz | medium | fixed in `ee68a36` (web), `2721805` and `3bf70ba` (API), with tests |
| F44 | Breadcrumb links and the "Go to 0:13" buttons were 20 px tall, under the 24 px a pointer target needs | web | low | fixed in `e793fe7` |
| F45 | Each question asked in place (take back, allow, refuse) drew its own panel and moved the keyboard its own way | web | low | one shared part in `5f38879` |
| F46 | A link registered by an administrator was shown nowhere when it was a page, and as a card that led nowhere when it was a video. A video kept out stayed on its craft's page. A link registered as waiting for review, or as public domain, could never be shown | API, craft page | high | fixed in `f60c17e` (API, with tests) and `d2344a6` (the craft page lists them under "Published elsewhere") |
| F47 | The status of a source that comes from the content files could be changed through the API, and the content loader wrote the old one back at the next start: a source kept out came back without a word | API | medium | refused like its deletion, in `e2f2719`, with a test |
| F48 | A refused link came back as an English sentence only, which a French or Arabic screen could only repeat. "Last asked" in the list of unanswered questions left the server without a time zone | API | low | fixed in `f225a5f` and `d440b86` |
| F49 | The log gave an action, a person and an id: "Account changed" did not say whose. A quality measure was logged as a block nested three deep | API | medium | each entry carries today's name of its subject, in `0529d10`; the measure keeps four figures, in `7338505` |
| F50 | A page whose data could not be read was a notice with no heading and no way to ask again. A page that broke blamed the server whatever had failed. Four dead ends, four layouts | web | medium | one form and a "Try again" that asks in place, in `0237776` |
| F51 | After an action whose button leaves the page (a job stopped, a craft shown again), the keyboard fell back to the top of the page | web | medium | fixed in `08f16d2`; seen in a browser on both |
| F52 | A contributor whose preparation an administrator stopped read "You stopped the preparation" | workbench | low | fixed in `57cfd70` |
| F53 | On a phone, a page of the project or rules group opened with its own tab off the screen | `DocPage.tsx` | low | fixed in `8b86e90` |
| F54 | A table wider than the screen scrolled inside a box that the keyboard could not reach | web | low | fixed in `4ce367d` |
| D01 | Small labels in tracked capitals above most headings and panels; arrows appended to link texts | most screens | medium | open |
| D02 | Colours written inside components instead of tokens (25 files); no scale for spacing, radius, shadow or motion | web | medium | scales named in `d1eddfc`; components still to move onto them |
| D03 | The sentence under the landing headline could be about any product | landing | low | open |

### Still to tidy

- The names of languages live twice in the dictionaries (`learn.language`, `review.crafts.language`). One list should serve both.
- Footer links are 20 px tall: under the 24 px a pointer target needs.
- 38 links are still written as a pair of underline utilities instead of `.link`.
- The figures of the retrieval measure in the README have to come from a freshly seeded database: the development one holds test recordings.

### Left in the development database

Not in git, and harmless, but it explains what a local run shows: two test recordings and their lessons ("essai", "brouillon d'essai"), a test craft that is hidden, about ten test accounts, and their entries in the log and the outbox. With the API stopped, deleting `apps/api/athar.db` starts again from the content files: the next start creates the tables and loads them. The films sent during the tests are under `apps/api/storage/`.

### What was already right, and stays

The zellige wall of the landing page and the studios are the screens with the most character: the rest is brought up to them, not replaced.
Cut corners instead of rounding, the warm palette, Kufam for display and IBM Plex Sans for text, one environment colour per craft.

### Needs Walid

1. **History of this branch.** The commits pushed to `redesign/the-wall` before 2026-12-26 are not all recorded under the name and address used since. Making the history uniform means either rewriting pushed commits (a force-push) or squashing the branch when it is merged into `main`. Nothing was rewritten: pushed history stays as it is until you choose.
2. **Merging into `main`, deployment, the public address.** Not done. They are yours to decide.

### Ideas, not built

| Idea | Why | Size |
|---|---|---|
| Change the answer about training after sending, in both directions | Consent should be as easy to take back as to give; today the only way to narrow a statement is to withdraw the recording. It needs a decision on what narrowing means once a model has been trained | small in code, a decision first |
| Let a contributor move the start of a line by listening, with a waveform under the film | Typed transcripts get their times by estimate | medium |
| A second language for the same lesson, translated by a person from the first | Recordings are published in the language they are spoken in | large |
| Record who stopped a preparation | The bench can only say "by you or by an administrator"; the log knows, the job does not | small |

### Cannot be checked from this machine

| What | How to check it |
|---|---|
| A recording made with a real phone, of a real voice in Darija or Arabic | The films used here carry synthetic French and English voices. Record 30 seconds on a phone, sign in as `artisan@athar.example`, open `/studio/new`, send it with "Arabic or Darija". The workbench should show one line per sentence, mark the lines the model doubted, and cut at least two steps |
| An upload over a slow, real connection | It was cut and throttled in the browser's own tools. On a phone, start sending a film of 100 MB or more from `/studio/new`, switch to airplane mode for a minute, switch back: the form should say the connection was lost and continue from where the server has it |
| A screen reader | Focus order, names and live regions were checked by script. With NVDA or VoiceOver, walk `/studio/new` and a draft at `/studio/[id]`: every field should be announced with its label and its help, an error with its field, and a saved change by the toast |
| `docker compose up` | Docker Desktop was not running. CI builds and starts the containers on every push |

