# Where ATHAR stands

Last updated: 2026-12-28

What exists, what was checked and how, and what is still open. To be read first when coming back to the project. What is planned is in the [roadmap](../../ROADMAP.md); how it is built is in [the architecture](../architecture/ARCHITECTURE.md).

## What exists

| Part | State |
|---|---|
| Home, the atlas and its 46 crafts | Works. Each craft is at one of four levels: named, sourced, recorded, taught. Today 33 are only named, 10 are sourced, none is recorded and 3 are taught |
| Courses and lessons | Works. Three courses, fourteen lessons, in English, French and Arabic, with figures to move, questions marked by the server, notes and bookmarks |
| Benches | Works. Zellige, loom and joinery: seventeen exercises, three projects, and a pattern book for each with 48 panels, 36 cloths and 12 pieces of joinery. One engine each, in Python. A fourth kind is cut from a recording |
| Gestures | Works. Two in each studio, to make with an empty hand before a camera, or with a mouse, a finger or a pen. The hand is found on the learner's own device. ATHAR set their limits itself: no practitioner has given one yet |
| The mentor | Works. Answers from approved passages and shows them. Quotes when no language model is connected |
| Films | Works. 67 films on YouTube for 42 of the 46 crafts, played by YouTube's own player. An administrator finds more from the application |
| A learner's space | Works. A wall of stars, a next step, a portfolio that is closed until its owner opens it, an export of everything, the deletion of the account |
| The road of a recording | Works. Upload that survives a cut connection, statement of rights, words, steps, draft lesson, review, publication, withdrawal |
| Review and administration | Works. The queue and the desk; accounts, sources and rights, catalogue, search quality, preparations, the installation, the log |
| Pages about the project and its rules | Written in three languages. Nobody has reviewed the ones about privacy and terms as legal texts |
| The trailer | In Moroccan Arabic, a later cut of 1:11, and in English, 1:16. [`video/`](../../video/README.md) holds the code of the film they come from |

## What was checked

On the last commit before this page was updated, on Windows 11, in Microsoft Edge:

| Check | Result |
|---|---|
| The tests of the API (`pytest`) | 561 passed |
| The tests of the web app (`vitest`) | 625 passed |
| The tests in a browser (`playwright`) | 25 passed. A learner's first lesson, the three benches with the mouse and with the keyboard alone, a model of each pattern book, a gesture before a false camera and with the mouse, a recording from its upload to its lesson, every page of the site map on a phone in three languages |
| The camera, given a film of a drawn hand | Each kind of gesture was done and passed. A reading takes about a tenth of a second here, with the graphics card and without it. When the reader is held up for six seconds the gesture is not judged, and when it stops for good the camera goes off |
| Linters, formatters, types, in both languages | Clean |
| Every kind of page, every lesson and bench, as the account it belongs to, in eleven combinations of language, theme, width and size of the letters | 792 loads. No control and no field without a name, one title on every page, the first press of Tab leads to the content, nothing moves when the reader asked for less of it |
| What that walk found | A lesson 19 pixels too wide at 320 pixels, pages that did not fold with letters twice as large on a phone, and a request lost now and then between the web app and the API. All three were repaired, and the pages concerned opened again |
| 768 requests that leave as a connection is being closed | All answered. Seventeen were lost before the repair |
| The first film of the trailer, in each language | Length, sizes, loudness, no black and no frozen picture, 18 subtitles that can be read in time. Over the music, a speech model heard 60 of the 63 Moroccan words as written, and 65 of the 66 English ones. The later Moroccan cut did not go through these checks |
| The packages of the web app and of the trailer (`npm audit`) | No known vulnerability |

[CI](../../.github/workflows/ci.yml) runs the linters, both test suites, the API on PostgreSQL, the browser tests, the audits of the dependencies and the checks of the trailer's code, and starts the containers, on every push.

## What could not be checked here

| What | How to check it |
|---|---|
| A recording made on a real phone, of a real voice, in Darija | Sign in as `artisan@athar.example`, open `/studio/new`, send 30 seconds as "Arabic or Darija". The workbench should show a line for each sentence, mark those the model doubted, and cut at least two steps |
| A real hand before a real camera. The tests film a drawn one | Open `/workshops`, choose "The even blow" under "With your hand alone", press "Use the camera", and strike the air twelve times. The hand on the screen should lie on yours, the count should follow, and the coach should speak of the blows you know were uneven. Try it again in the evening, by the light of a lamp |
| An upload over a slow, real connection | On a phone, send a film of 100 MB, switch to airplane mode for a minute, switch back. The form should say that the connection was lost and go on from where the server has it |
| A screen reader | The order of the focus, the names and what is announced were checked by script. With NVDA or VoiceOver, walk through `/studio/new` and one exercise of the zellige |
| Films and sounds heard by a person | The trailer was measured and heard back by a speech model. Nobody has judged its voices and its music by ear |

## Known, and left as it is

- The search built in knows spelling, not meaning. Nearly one question in five that the lessons answer is turned away. [What was measured](../ai/AI_PIPELINE.md#3-what-was-measured).
- Four crafts have no film: `tataoui`, `horse-bits`, `taouka` and `cherbil-khenifra`. Nothing on YouTube was really about them.
- The dependency audit skips one advisory for Pillow, for a function the API does not call. The exception in the workflow goes when Pillow publishes a fix.
- What is missing on the side of security is listed in [SECURITY.md](../../SECURITY.md).

## Still open

1. **The YouTube key.** It is read from `.env`, which git ignores. Before ATHAR goes online it has to be restricted to "YouTube Data API v3" in Google Cloud, so that it is worth nothing to anybody who finds it.
2. **Going online.** Where to host it, under which address, and who answers a practitioner who asks for a recording to be taken down. [What the code asks for](../deployment/DEPLOYMENT.md#on-a-server).
3. **A first recording with a practitioner.** It is the one thing code cannot provide, and the most valuable.

## Ideas, not built

| Idea | Why | What it needs |
|---|---|---|
| Moments to watch: "at 2:10 the master starts the glazing", beside a film of YouTube | A learner gets to the gesture without searching for it | A person who watches the films. The times cannot be taken from the captions, which ATHAR has no right to read |
| Change the answer about training after sending | Consent should be as easy to take back as to give. Today it means withdrawing the recording | A decision on what taking it back means once something has been trained |
| Move the start of a line by listening, on a drawing of the sound | Typed words get their times by estimate | A few days |
| A second language for a recorded lesson | Recordings are published in the language they are spoken in | A person who translates, and a place to do it |
| A loom among the pieces of the joiner's book | The one thing in the atlas that a joiner makes for a weaver | The measures of a real one |
| Say who stopped a preparation | The bench says "by you or by an administrator". The log knows, the job does not | Small |
