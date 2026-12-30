# Where ATHAR stands

Last updated: 2026-12-30

What exists, what was checked and how, and what is still open. To be read first when coming back to the project. What is planned is in the [roadmap](../../ROADMAP.md); how it is built is in [the architecture](../architecture/ARCHITECTURE.md).

## What exists

| Part | State |
|---|---|
| Home, the atlas and its 46 crafts | Works. Each craft is at one of four levels: named, sourced, recorded, taught. Today 33 are only named, 10 are sourced, none is recorded and 3 are taught |
| Courses and lessons | Works. Three courses, fourteen lessons, in English, French and Arabic, with figures to move, questions marked by the server, notes and bookmarks |
| Benches | Works. Zellige, loom and joinery: seventeen exercises, three projects, and a pattern book for each with 48 panels, 36 cloths and 12 pieces of joinery. One engine each, in Python. A fourth kind is cut from a recording |
| Gestures | Works. Two in each studio, to make with an empty hand before a camera, or with a mouse, a finger or a pen. The hand is found on the learner's own device. ATHAR set their limits itself |
| A practitioner's own gesture | Works, and none has been given yet. Under "Contribute" a gesture is shown to the camera, read back to its maker, sent with their two statements, and let in or declined by a reviewer. It is then an exercise of its studio that asks for the maker's count, pace and reach. Its maker takes it back and deletes it. What a demonstration account gives is called a sample wherever it is shown |
| The hand at the zellige bench | Works with a drawn hand; no real hand has tried it. The hand before the camera points, takes a piece between thumb and index, turns it with the wrist and lays it, and presses the buttons the same way. Nothing about the hand is sent. The loom and the joiner's bench are worked with the pointer and the keys only |
| A place beside a practitioner | Works, and no practitioner has opened one yet. A practitioner says what they teach, when, and whether money changes hands; a reviewer reads the place before it is listed; a learner asks for it and is answered yes or no. Each learns how to reach the other with the yes. A place opened from a demonstration account is called a sample wherever it is shown. ATHAR is no party to what the two agree |
| A notebook for two | Works. Notes, pieces the learner kept at a bench with the practitioner's remarks under them, and the sums they say were paid from hand to hand, each confirmed by the other. Only the two of them read it. No money goes through ATHAR |
| The mentor | Works. Answers from approved passages and shows them. Quotes when no language model is connected |
| Films | Works. 67 films on YouTube for 42 of the 46 crafts, played by YouTube's own player. An administrator finds more from the application |
| A learner's space | Works. A wall of stars, a next step, a portfolio that is closed until its owner opens it, an export of everything, the deletion of the account |
| The road of a recording | Works. Upload that survives a cut connection, statement of rights, words, steps, draft lesson, review, publication, withdrawal |
| Review and administration | Works. The queue, which also holds the places that wait and the reports about a place and begins with a line that counts what waits in each of its five lists, and the desk; accounts, sources and rights, catalogue, search quality, preparations, the installation, the log |
| Pages about the project and its rules | Written in three languages. Nobody has reviewed the ones about privacy and terms as legal texts |
| The trailer | In Moroccan Arabic, a later cut of 1:11, and in English, 1:16. [`video/`](../../video/README.md) holds the code of the film they come from |

## What was checked

On the last commit before this page was updated, on Windows 11, in Microsoft Edge:

| Check | Result |
|---|---|
| The tests of the API (`pytest`) | 609 passed, in one process as CI runs them, on SQLite and again on PostgreSQL 18. One more is skipped here: it needs the speech model on the computer |
| The tests of the web app (`vitest`) | 693 passed |
| The tests in a browser (`playwright`) | 33 passed. The 20 that read a hand, stand at a bench or follow a place passed again without the graphics card, as CI runs them. A learner's first lesson, the three benches with the mouse and with the keyboard alone, the zellige bench with a drawn hand, a model of each pattern book, a gesture before a false camera and with the mouse, a gesture given, let in, followed and taken back, a recording from its upload to its lesson, a place from its opening to the end of its notebook, a report that takes a place off the list, the header's links at four widths, the ways to contribute on a phone, every page of the site map on a phone in three languages |
| The camera, given a film of a drawn hand | Each kind of gesture was done and passed. A reading takes about a tenth of a second here, with the graphics card and without it. When the reader is held up for six seconds the gesture is not judged, and when it stops for good the camera goes off |
| The hand that takes a piece, drawn at a few thousand known places | With the graphics card, an open hand has thumb and index read 0.86 palms apart in half of the places, and under half a palm in 17 of 1500. A closed one is never read wider than 0.20 upright, and 0.39 leaning on the processor. The rules of the grasp take their thresholds from [these numbers](../../apps/web/src/lib/hands/README.md#what-was-measured) |
| Linters, formatters, types, in both languages | Clean |
| Every kind of page, every lesson and bench, as the account it belongs to, in eleven combinations of language, theme, width and size of the letters | 792 loads. No control and no field without a name, one title on every page, the first press of Tab leads to the content, nothing moves when the reader asked for less of it |
| What that walk found | A lesson 19 pixels too wide at 320 pixels, pages that did not fold with letters twice as large on a phone, and a request lost now and then between the web app and the API. All three were repaired, and the pages concerned opened again |
| A place and its notebook, as a visitor, a learner, a practitioner and a reviewer: in English, French and Arabic, on a desktop and on a phone, and in the dark theme in Arabic | Fifteen screens each time. No error in the console, and no page wider than its window |
| What that walk found | A telephone number drawn with its groups in reverse inside Arabic words. A header whose seven links did not fit a 1024 pixel window in French. A fourth way to contribute out of sight on a phone. Telephone numbers in the tests that somebody could own. All four were repaired, and the screens looked at again |
| What the first run of CI on the fourth level found | The API's tests had only been run here in four parts at once, to go faster. In one process one of them failed: a test opened a place from the demonstration reviewer, which is a contributor from then on, and the test of the sign-in page, run after it, read a role that the page did not list. The test now makes its own reviewer, the sign-in page lists the roles a demonstration account holds now, and the suite is run here in one process |
| A gesture given, at the states met less often, with a drawn hand before a false camera: too few movements, a hand that leaves the picture, no steady pace, a hand that goes for good, a camera that stalls, an account that is full, a gesture the server does not take, a decline with a note, a reviewer's own gesture | Sixteen screens, in English. Each said what had happened and what to do next |
| What that walk found | What was said of a gesture that lacked something stayed on the page while the next one was made, under a notice about that next one. At a bench, what the page says for a moment lay for four seconds on the bar of Undo, Start over and the check, and took the presses meant for them: two buttons on a wide screen, all four at 1024 pixels and on a phone. In full screen it was not drawn at all, so a star earned there was earned in silence. All three were repaired, and a browser test holds each |
| What a bench says for a moment, measured in windows from 320 to 1440 pixels wide, on the three benches, in three languages, and in full screen | It stands above the bar, on one row or folded on two, lies on none of its buttons, and lets a press through. A page without such a bar says it at its lower edge, as before |
| 768 requests that leave as a connection is being closed | All answered. Seventeen were lost before the repair |
| The first film of the trailer, in each language | Length, sizes, loudness, no black and no frozen picture, 18 subtitles that can be read in time. Over the music, a speech model heard 60 of the 63 Moroccan words as written, and 65 of the 66 English ones. The later Moroccan cut did not go through these checks |
| The packages of the web app and of the trailer (`npm audit`) | No known vulnerability |

[CI](../../.github/workflows/ci.yml) runs the linters, both test suites, the API on PostgreSQL, the browser tests, the audits of the dependencies and the checks of the trailer's code, and starts the containers, on every push.

## What could not be checked here

| What | How to check it |
|---|---|
| A recording made on a real phone, of a real voice, in Darija | Sign in as `artisan@athar.example`, open `/studio/new`, send 30 seconds as "Arabic or Darija". The workbench should show a line for each sentence, mark those the model doubted, and cut at least two steps |
| A real hand before a real camera. The tests film a drawn one | Open `/workshops`, choose "The even blow" under "With your hand alone", press "Use the camera", and strike the air twelve times. The hand on the screen should lie on yours, the count should follow, and the coach should speak of the blows you know were uneven. Try it again in the evening, by the light of a lamp |
| A real hand at the zellige bench | Open `/workshops/zellige`, press "With your hand", then "Use the camera". Hold your hand open over a piece of the tray, bring thumb and index together, carry the piece over the panel, lean your wrist to turn it, and open your fingers. The piece should follow without trembling and lie where you let go. Try a small hand, a left hand and the light of a lamp: the thresholds were set on a drawn hand |
| A gesture given by a person who practises the craft | Sign in with an account of your own, open `/contribute?tab=gesture`, show the camera as many blows as the form asks for and send them. Sign in as `reviewer@athar.example`, let it in under "Review", and follow it at the bench. From the account `artisan@athar.example` the same road ends in a sample, and says so |
| A place opened by a person who teaches, and a learner who goes | With two accounts of your own: open `/apprenticeships/open` from the first, let the place in as `reviewer@athar.example` under "Review", ask for it from the second, say yes from the first, and write in the notebook from both. From `artisan@athar.example` the same road ends in a sample, and says so |
| A mail that tells somebody an answer waits | No mail server is set on this machine: the mails are written to the outbox, where a test reads their words. Set `SMTP_HOST` and its neighbours in `.env`, ask for a place, and read what arrives: a sentence and a link, nothing of what was written |
| An upload over a slow, real connection | On a phone, send a film of 100 MB, switch to airplane mode for a minute, switch back. The form should say that the connection was lost and go on from where the server has it |
| A screen reader | The order of the focus, the names and what is announced were checked by script. With NVDA or VoiceOver, walk through `/studio/new` and one exercise of the zellige |
| Films and sounds heard by a person | The trailer was measured and heard back by a speech model. Nobody has judged its voices and its music by ear |

## Known, and left as it is

- The search built in knows spelling, not meaning. Nearly one question in five that the lessons answer is turned away. [What was measured](../ai/AI_PIPELINE.md#3-what-was-measured).
- Four crafts have no film: `tataoui`, `horse-bits`, `taouka` and `cherbil-khenifra`. Nothing on YouTube was really about them.
- The dependency audit skips one advisory for Pillow, for a function the API does not call. The exception in the workflow goes when Pillow publishes a fix.
- The camera sees an empty hand. No tool is recognised, and nothing is said about a real piece of work.
- The rules that read a hand at a bench were set on a drawn hand. The reader misreads that drawing in one to three places out of a hundred, so a piece is taken or let go only once two or three pictures agree.
- ATHAR cannot check who opens a place, nor the age a learner states. A reviewer reads every place before it is listed, and a learner can report one.
- What a bench says for a moment stands above its bar of buttons, where it covers the line under the bench and the edge of "With your hand" for four seconds. A press goes through it.
- Below 1120 pixels the links of the header are in the drawer. Seven of them and the two ways in do not fit a narrower row in French.
- What is missing on the side of security is listed in [SECURITY.md](../../SECURITY.md).

## Still open

1. **The YouTube key.** It is read from `.env`, which git ignores. Before ATHAR goes online it has to be restricted to "YouTube Data API v3" in Google Cloud, so that it is worth nothing to anybody who finds it.
2. **Going online.** Where to host it, under which address, and who answers a practitioner who asks for a recording to be taken down. [What the code asks for](../deployment/DEPLOYMENT.md#on-a-server).
3. **A first recording with a practitioner.** It is the one thing code cannot provide, and the most valuable. The same visit can give the first real gesture: until then the bench has only ATHAR's own limits to offer.
4. **Recognising the tool in the hand.** It needs pictures of the tools. Either openly licensed photographs are fetched from Wikimedia Commons with a small model that compares pictures on the learner's own device, each photograph with its author and its licence, or the photographs are taken with practitioners. Nothing was fetched without a yes, so nothing is built, and the roadmap says that the tool is not recognised.
5. **Paying a practitioner through ATHAR.** Today the two write down what was paid from hand to hand, and no money goes through ATHAR. Carrying a payment needs a provider that pays out in Morocco, a decision on who bears its cost, and an answer on what ATHAR owes when the two disagree. Nothing of it is built, and no page pretends otherwise.
6. **A lawyer's reading of the apprenticeship pages.** Moroccan law on apprenticeship says who may take an apprentice and on what contract. The pages say that ATHAR introduces two people and is no party to what they agree; whether that is enough is not for code to decide. Until it is read, the roadmap and the privacy page say that it has not been.
7. **Learners under 18.** A place is asked for by an adult, and ATHAR can only ask. Opening places to younger learners needs a decision on what protects them: a parent's account, a meeting in a public place, a check of the workshop. The safer choice was kept.

## Ideas, not built

| Idea | Why | What it needs |
|---|---|---|
| Moments to watch: "at 2:10 the master starts the glazing", beside a film of YouTube | A learner gets to the gesture without searching for it | A person who watches the films. The times cannot be taken from the captions, which ATHAR has no right to read |
| Change the answer about training after sending | Consent should be as easy to take back as to give. Today it means withdrawing the recording | A decision on what taking it back means once something has been trained |
| Move the start of a line by listening, on a drawing of the sound | Typed words get their times by estimate | A few days |
| A second language for a recorded lesson | Recordings are published in the language they are spoken in | A person who translates, and a place to do it |
| A loom among the pieces of the joiner's book | The one thing in the atlas that a joiner makes for a weaver | The measures of a real one |
| The hand at the loom and at the joiner's bench | The zellige is the only bench a hand can work | What throwing a shuttle and pushing a tenon home look like to a camera. The component that reads the hand is ready for any bench |
| The places of a town on the map of the atlas | A learner looks for a workshop near them before they look for a craft | Enough real places for a map to mean something |
| Say who stopped a preparation | The bench says "by you or by an administrator". The log knows, the job does not | Small |
