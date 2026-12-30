# ATHAR أثر

**ATHAR keeps the crafts of Morocco from disappearing. It writes down what a craft knows, says where every sentence comes from, and lets anyone practise it on a bench that measures the work.**

[![ATHAR أثر — Watch the trailer in Moroccan Darija](docs/media/trailer.ar.jpg)](https://cdn.jsdelivr.net/gh/walidchy/ATHAR@7c45d68dbe35cd44756af3c68eeb3ab5f68a91ee/docs/media/ATHAR-Trailer.ar.mp4)

**[▶ بالدارجة المغربية · 1:11](https://cdn.jsdelivr.net/gh/walidchy/ATHAR@7c45d68dbe35cd44756af3c68eeb3ab5f68a91ee/docs/media/ATHAR-Trailer.ar.mp4)** &nbsp; · &nbsp; **[▶ English · 1:16](https://cdn.jsdelivr.net/gh/walidchy/ATHAR@7c45d68dbe35cd44756af3c68eeb3ab5f68a91ee/docs/media/ATHAR-Trailer.en.mp4)**

Both trailers include captions and synthetic narration.

When the last person who knows a gesture stops, the gesture is gone. There are 46 Moroccan crafts on the wall of ATHAR. For most of them the honest answer today is "only a name", and the application says so.

## What you can do in it

<table>
<tr>
<td width="50%"><img src="docs/media/atlas.webp" alt="The atlas of crafts: a map of Morocco with one star for each craft"></td>
<td width="50%"><img src="docs/media/zellige.webp" alt="The zellige bench: a finished star of forty-nine glazed pieces, beside the drawing it was made from"></td>
</tr>
<tr>
<td><b>Walk through the crafts.</b> Each star shows what is really there: a name, public sources, an approved recording, or lessons and a bench.</td>
<td><b>Practise.</b> Zellige whose pieces must close without a gap, a loom with its treadles, joinery in three dimensions. Each bench has its own engine, and says what it measured.</td>
</tr>
<tr>
<td colspan="2"><img src="docs/media/books.webp" alt="A page of each pattern book: stars of zellige, cloths that come from the way the warp is threaded, doors and a chest with framed panels"></td>
</tr>
<tr>
<td colspan="2"><b>Make something.</b> Three pattern books: 48 panels, 36 cloths and 12 pieces of joinery. They were drawn for ATHAR from the rules its exercises teach, and the engine that will judge yours has passed each of them.</td>
</tr>
<tr>
<td><img src="docs/media/joinery.webp" alt="The joinery bench: a chair drawn apart, seventeen parts with their tenons and mortises"></td>
<td><img src="docs/media/mentor.webp" alt="The mentor answers a question and shows the two passages it used"></td>
</tr>
<tr>
<td><b>Think in the right order.</b> A tenon needs room to enter and a panel has to be there before its frame closes. A move that cannot be made is refused, with the reason.</td>
<td><b>Learn, and ask.</b> Three courses, fourteen lessons with figures to move and questions marked by the server. The mentor answers from approved lessons and recordings, and shows the passage. When they do not say, it says that.</td>
</tr>
<tr>
<td><img src="docs/media/recording.webp" alt="A recording beside what is said in it, line by line, and the first of its steps"></td>
<td><img src="docs/media/wall.webp" alt="A learner's wall: one star for each lesson passed and each exercise solved"></td>
</tr>
<tr>
<td><b>Hand something down.</b> Send a film, a sound recording or a written account. ATHAR writes down the words, finds the steps and drafts a lesson with questions. Its author corrects it, a reviewer decides, and the author can take it back at any time. A gesture can be handed down too: shown to the camera and let in by a reviewer, it becomes an exercise that learners follow.</td>
<td><b>See what you know.</b> A wall of your own: one star for every lesson passed and every exercise solved, and a next step worked out from what you have done.</td>
</tr>
<tr>
<td><img src="docs/media/place.webp" alt="A place beside a practitioner, marked as a sample: what is learned there, what is asked of the learner, when, and a panel to ask for it"></td>
<td><img src="docs/media/notebook.webp" alt="The notebook of a learner and a practitioner: a note, a woven piece with the practitioner's remark under it, and how the two reach each other"></td>
</tr>
<tr>
<td><b>Go to a workshop.</b> A practitioner opens a place and says what is taught, when, and whether money changes hands. A reviewer reads it first, a learner asks for it, and the practitioner answers. The place in the picture is a sample from a demonstration account: no practitioner has opened one yet.</td>
<td><b>Keep a notebook together.</b> Notes, pieces made at a bench with the practitioner's remarks under them, and the sums the two say were paid from hand to hand, each confirmed by the other. Nobody else reads it, and no money goes through ATHAR.</td>
</tr>
</table>

In English, French and Arabic, with the whole page turned round for Arabic. By day and by night, on a phone or a wide screen, with a mouse, a finger or the keyboard alone.

## Run it

You need Python 3.11 or later and Node.js 20.9 or later. No key, no paid service and no database server.

```powershell
git clone https://github.com/walidchy/ATHAR.git
cd ATHAR
python -m venv .venv
.venv\Scripts\python -m pip install -r apps\api\requirements.txt
cd apps\web
npm ci
cd ..\..
.\Start-ATHAR.bat
```

Open http://localhost:3010. `Stop-ATHAR.bat` stops the two programs that were started, and nothing else.

On macOS and Linux the environment is in `.venv/bin`, and the two programs are started by hand:

```bash
cd apps/api && ../../.venv/bin/python -m app.cli serve
cd apps/web && npm run dev          # in a second terminal
```

With Docker, `docker compose up --build` does all of it, with PostgreSQL.

The first start creates the database, loads the content and opens four accounts to look around with. They exist on a development machine only: in production the API refuses to start with them.

| Account | Password | Look at |
|---|---|---|
| `learner@athar.example` | `AtharLearn!2026` | the lessons, the benches, "My wall", asking for a place under "Apprenticeships" |
| `artisan@athar.example` | `AtharCraft!2026` | "Contribute": sending a recording and turning it into a lesson, giving a gesture, opening a place for a learner (both shown as samples, because the account is a demonstration) |
| `reviewer@athar.example` | `AtharReview!2026` | "Review": publishing a lesson or sending it back, letting a gesture in, reading a place before learners do |
| `admin@athar.example` | `AtharAdmin!2026` | sources and their rights, films, search quality, the log |

To have recordings written down, fetch the speech model once. It runs on the processor of your machine, and nothing is sent anywhere:

```powershell
.venv\Scripts\python -m pip install -r apps\api\requirements-speech.txt
cd apps\api
..\..\.venv\Scripts\python -m app.cli fetch-speech-model     # about 150 MB
```

For recordings in Arabic, take the next size: `fetch-speech-model --size small`, about 480 MB, and `STT_MODEL=small`. It is slower and mishears far less.

Every other setting has a default. They are listed, with what they do, in [.env.example](.env.example).

## Find your way

```text
apps/api    FastAPI and SQLAlchemy: accounts, rights, the road of a recording, search, the mentor, the engines,
            places beside a practitioner
apps/web    Next.js and React: every page, the benches, the words in three languages
content     what ATHAR teaches, as files: crafts, lessons, exercises, films, the words of each trade
video       the trailer, made in code from the running application
tools       the Windows launcher, and what draws the brand, the map, the exercises and the pattern books
docs        how it works, what was measured, rights and privacy, deployment, progress
```

## Five decisions that shape it

**A verdict never comes from a language model.** Each bench has an engine in Python that computes what fits and what does not, and the server has the last word. Where the hand has to be answered while it moves, the browser runs the same rule in TypeScript, and 86 recorded cases keep the two from drifting apart.

**Nothing is processed without the right to do so.** Every recording and every source carries a statement of rights. The first stage of the pipeline reads it on the server and stops there when it does not allow the rest. Films published on YouTube are played by YouTube's own player and never copied.

**The mentor reads only what a person has approved, and shows it.** Search joins words and vectors, then a gate decides whether the best passage is really about the question. Without a language model the mentor quotes. With one, an answer that points at no passage is thrown away in favour of the quote.

**Publishing freezes a version.** Learners read a numbered snapshot, never the working copy. A correction reaches them after the next review.

**It runs on an ordinary laptop.** SQLite, a search that is built in and a speech model on the processor. PostgreSQL, a better embedding model or a language model are a setting away, and nothing breaks when they are missing.

On 49 questions written by hand, with the built-in search: the right passage came first for 85 % of the questions the lessons can answer, and among the first three for all of them. Of the 16 questions they cannot answer, none was given an answer. The price is caution: nearly one question in five that the lessons do answer was turned away. The method, the other figures and how to run it again are in [docs/ai/AI_PIPELINE.md](docs/ai/AI_PIPELINE.md).

## Check it

```powershell
cd apps\web
npm run check                # lint, types, format, unit tests
npm run build
$env:E2E_CHANNEL="msedge"    # or once: npx playwright install chromium
npm run e2e                  # a real browser over the whole application, on a database of its own

cd ..\api
..\..\.venv\Scripts\python -m pip install -r requirements-dev.txt
..\..\.venv\Scripts\python -m pytest
```

[CI](.github/workflows/ci.yml) runs all of this on every push, on SQLite and on PostgreSQL, then builds the containers and signs in to them.

## What it does not do yet

- No practitioner has been recorded. The English trailer uses a synthetic demonstration. The Moroccan Arabic one announces the camera that follows a hand: it was made before that worked.
- An exercise on a screen shows that a rule was understood. It does not prove that a hand can do it, and ATHAR never says it does.
- The speech model writes standard Arabic. Darija and Tamazight have to be corrected by hand.
- The API is one process: the rate limits, the search index and the worker live inside it.
- Nobody has reviewed it against Moroccan law 09-08 on personal data. That has to happen before it is opened to the public.
- The camera follows an empty hand. It measures how even a gesture is, and at the zellige bench it lets that hand lay the pieces. It sees no tool, no weight and no sound. A practitioner can give a gesture for learners to follow, and none has yet: the limits of the six gestures that are there are ATHAR's own.
- A practitioner can open a place in their workshop and a learner can ask for it, and none has yet. ATHAR introduces the two and stops there: no money goes through it, it writes no contract, it can ask for an age but not check it, and no lawyer has read these pages against Moroccan law on apprenticeship. What is missing is in the [roadmap](ROADMAP.md#4-bring-masters-and-learners-together).

## Read more

[Architecture](docs/architecture/ARCHITECTURE.md), [the pipeline, the mentor and their measurements](docs/ai/AI_PIPELINE.md), [rights and privacy](docs/security/SOURCE_RIGHTS_AND_PRIVACY.md), [deployment](docs/deployment/DEPLOYMENT.md), [progress notes](docs/product/PROGRESS.md), [contributing](CONTRIBUTING.md), [security](SECURITY.md).

Made by [Walid Chyboub](https://walidchyboub.com). MIT licence, see [LICENSE](LICENSE).
