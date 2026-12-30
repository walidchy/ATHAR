# Contributing

Two kinds of help are welcome, and the first one matters more.

## If you know a craft, or somebody who does

ATHAR has the tools and very few voices. A craft that is missing can be named from the page "Contribute", without an account. A recording can be sent from the same place: a film from a phone is enough. The person who made it says what may be done with it, corrects the words, and can take it back at any time.

If a word is wrong, or a tradition is described the way an outsider would, open an issue. That is a bug.

## If you write code

[README.md](README.md#run-it) has what is needed to start. [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) says where things are and why.

Rules that are not up for discussion in a pull request:

1. Nothing pretends to work. A button does what it says, a number is counted from real data, a missing thing is shown as missing.
2. No invented artisan, testimony, figure or source, even as an example. What is made up for a test or a demonstration says so where it is seen.
3. Nothing is downloaded, transcribed or indexed without the right to do so.
4. A verdict on a piece of work comes from an engine that can be read, not from a model.
5. No screen says that somebody can do in a workshop what they did here.

How the code is kept:

- A rule of a bench is written in Python. When the browser needs it too, to answer the hand while it moves, it is written again in TypeScript, and a case is added to `content/simulations/golden`: both test suites read it.
- A model of a pattern book is a recipe in `tools/patterns`. `python tools/build_models.py` lets the engine make it, then writes the book.
- A gesture done before the camera is a recipe in `tools/patterns/gestures.py`, with hands that do it well and badly. `python tools/build_gestures.py` writes it once the good hand is given every point. Its limits are ours. A practitioner's own gesture does not come through this file: it is given in the application, under "Contribute", and `app/services/simulations/example.py` makes the exercise from what the engine read in it.
- Every word a visitor reads exists in English, French and Arabic. A test finds the ones that do not.
- Colours come from the tokens in `globals.css` or from `src/lib/paint.ts`. A test refuses the others.
- Comments say why, not what.
- A commit does one thing and leaves the project building. Its message says what changed for the person who uses it, and why.

Before a pull request:

```powershell
cd apps\web
npm run check
npm run build
npm run e2e

cd ..\api
..\..\.venv\Scripts\python -m ruff check --config pyproject.toml . ..\..\tools ..\..\video\sound
..\..\.venv\Scripts\python -m ruff format --check --config pyproject.toml . ..\..\tools ..\..\video\sound
..\..\.venv\Scripts\python -m pytest
```

The browser tests read a drawn hand with the graphics card when the computer has one. CI has none, and reads it on the processor, more slowly. To run them as CI does:

```powershell
$env:E2E_ARGS="--disable-gpu"
npm run e2e
```
