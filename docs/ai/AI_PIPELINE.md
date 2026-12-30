# From a recording to a lesson, and from a question to an answer

Three parts of ATHAR use machine learning or language processing: the road of a recording, the mentor, and the camera that reads a hand. The first two follow one rule. The machine arranges what a person said; it never adds to it, and a person approves the result. The third only says where a hand is.

Nothing here is trained on what people send. ATHAR retrieves and quotes.

## 1. The road of a recording

A practitioner sends a film, a sound recording or a written account, with a statement of rights. The worker then goes through seven stages (`app/services/ingestion/pipeline.py`).

| Stage | What it does | When it stops |
|---|---|---|
| `check_rights` | Reads the statement of rights | Processing is not allowed, or the recording was withdrawn |
| `inspect_media` | Opens the file and says what it really is. Its name and declared type are not trusted | Not a film or a sound, or too long |
| `make_playback` | Makes a copy every browser plays, 720 lines at most | The file cannot be read |
| `find_scenes` | Finds where the picture changes | |
| `transcribe` | Writes down what is said, with [faster-whisper](https://github.com/SYSTRAN/faster-whisper) on the processor of the server. Words the model makes up in a silence are dropped. A new line starts after a full stop or, in Arabic that comes back without any, where the speaker paused | No speech is heard. The words can then be typed by hand |
| `find_steps` | Cuts the words into gestures, finds the tools, materials and measures they name, picks a sharp still for each | |
| `draft_lesson` | Drafts a lesson, questions, and a bench where the gestures are put back in order | |

Each stage stores its result, so a job that was cut off starts again where it stopped. Asking twice for the same recording gives the same job.

There is no language model in this. The steps come from rules and from a lexicon of 57 craft words written by hand in three languages (`content/lexicon/craft_terms.json`). Warnings are kept word for word. The author corrects the words and the steps, and sends the lesson to a reviewer, who reads it beside the recording and ticks each point before it can be published. Later edits do not reach learners until the next review.

What it does badly: Darija and Tamazight, which the speech model writes as standard Arabic; people talking over one another; a gesture that nobody names aloud.

## 2. The mentor

### What it may read

Only three things are ever indexed (`app/services/retrieval/index.py`): the published version of a course, the published page of a craft, and the transcript of a recording whose rights and content were both approved. Quiz questions are left out, because they contain the answers.

### How it searches

Words are scored with BM25, meaning with vectors, and the two are added. Then a gate looks at the best passage and decides between three answers:

- **It answers the question**: the passage is quoted, with its link.
- **It is close**: the mentor says the lessons do not answer exactly, and shows the closest passage.
- **Neither**: the mentor says that it does not know.

If the embedding model does not reply, words alone can suggest a passage but never vouch for one.

| Setting | Embedding |
|---|---|
| `AI_EMBEDDING_PROVIDER=local` | Built in: hashed words and pieces of words, 512 numbers. It matches spelling, not meaning, and is called `local-hash-512` so that nobody mistakes it for a model |
| `auto` (default) | A model served by [Ollama](https://ollama.com) on the same machine when it answers, the built-in one otherwise |
| `ollama`, `openai_compatible` | The model you name. A new model needs its own thresholds: `EMBEDDING_GATE`, from an evaluation run |

### With and without a language model

By default there is none (`AI_LLM_PROVIDER=local`) and the mentor quotes, word for word. `anthropic` and `openai_compatible` let a model rephrase. It then receives the numbered passages and has to answer in JSON, with the numbers it used. An answer that points at no passage, or at one it was not given, is thrown away and the quote is shown. Every call is counted, with its cost, and stops at `AI_DAILY_BUDGET_USD`. A learner can refuse: their questions are then answered from the passages alone and never reach a model.

## 3. What was measured

`content/evaluation/questions.json` holds 49 questions written by hand in English, French and Arabic: 33 that the lessons answer, each with the page where the answer is, and 16 that they do not. Run it with:

```powershell
cd apps\api
..\..\.venv\Scripts\python -m app.cli evaluate
```

An administrator can also run it from the application, in the page about the mentor. The result is stored with its date and the name of the embedding model.

On 28 December 2026, on a freshly loaded database, with the built-in embedding:

| The 33 questions the lessons answer | |
|---|---|
| Right page first | 85 % |
| Right page among the first three | 100 % |
| Mean reciprocal rank | 0.92 |
| Answered with a passage from the right page | 39 % |
| Shown as the closest passage, from the right page | 36 % |
| Shown as the closest passage, from another page | 6 % |
| Turned away | 18 % |
| Answered with a passage from the wrong page | 0 % |

| The 16 questions they do not answer | |
|---|---|
| Turned away | 88 % |
| Shown a "closest passage" that does not help | 12 % |
| Answered | 0 % |

The search finds the right page almost every time. The gate is what is strict: with an embedding that only knows spelling, it prefers to say "I do not know" to a learner who could have been answered than to answer one who should not. A model that knows meaning moves that line, and has to be measured the same way before it is trusted.

The set is small and was written by the person who wrote the lessons. It shows a change for the worse when the code changes. It does not say how the mentor does with real learners.

## 4. The coach on the benches

The coach that comments a piece of work is not a model either. The engine of the bench measures, and the coach finds the sentence a person wrote for that measure (`content/simulations/coaching.json`). It cannot report something the engine did not see.

## 5. The hand before the camera

Six exercises are done with the hand alone. A model finds the hand in each picture of the camera and gives twenty-one points, in the learner's own browser: [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker), used as Google published it. Nothing was trained for it, and no picture leaves the device.

The model does not judge. The bench keeps the middle of the palm and its size, and the engine (`app/services/simulations/gesture.py`) cuts that path into blows, passes or turns, then compares them with one another: how many, how evenly in time, how alike in length, how straight, how round. A gesture is only ever compared with itself and with what the exercise asks. The limits of those six are ATHAR's own, and the page says so.

A practitioner can give a gesture under "Contribute". The same engine reads it, and its count, its pace and four fifths of its reach become what a learner is asked for (`app/services/simulations/example.py`). Nothing is learned from it and nothing is trained on it: it is one path, shown as its maker made it. None has been given yet.

At the zellige bench the same twenty-one points stand in for the mouse. A few rules written by hand (`src/lib/hands/grasp.ts`) say when thumb and index have closed on something, how far the wrist has turned it and when the fingers have let go. They were set on a drawn hand and are tested on one. The panel is judged by the engine of the bench, as it is when the pieces are laid with a mouse, and nothing about the hand leaves the page.

How well the hand is found was [measured on a hand drawn at known places](../../apps/web/src/lib/hands/README.md#what-was-measured). It was not measured on real people: not in poor light, not with a tool in the hand, not on hands of every age and colour. The model's own card should be read for what its makers found.
