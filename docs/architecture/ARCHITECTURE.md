# Architecture

ATHAR is two programs and a folder of content: an API that holds the rules, a web app that shows them, and files that say what is taught. It is meant to run on an ordinary laptop with no other service, and to move to a server without being rewritten.

```mermaid
flowchart LR
  browser["Browser"]
  subgraph web["apps/web, port 3010"]
    pages["Pages, rendered on the server"]
    benches["Benches: the engines again, in TypeScript"]
  end
  subgraph api["apps/api, port 8010"]
    routes["Routes: who may do what"]
    engines["Engines: zellige, loom, joinery, the hand's own gesture, the order of gestures"]
    mentor["Search and mentor"]
    worker["Worker: from a recording to a draft lesson"]
  end
  content["content/: crafts, lessons, exercises, films"]
  db[("SQLite or PostgreSQL")]
  files[("Recordings and still pictures")]
  outside["Optional: language model, embedding model, YouTube Data API, mail server"]

  browser -->|"every request, one origin"| web
  web -->|"/api/v1 is passed on"| api
  content -->|"read when the API starts"| api
  api --> db
  worker --> db
  worker --> files
  api -.-> outside
```

The browser only ever talks to the web app, which passes `/api/v1` on to the API. The session cookie is therefore first-party, and nothing has to be opened across origins.

## The API

| Where | What it holds |
|---|---|
| `app/api/v1` | The routes, one file for each part of the product. They check who is asking, call a service, and return typed answers |
| `app/services/content.py` | Loads `content/` into the database, entry by entry and by hash. What a reviewer edited in the application is not overwritten |
| `app/services/simulations` | One engine for each bench and one for the gestures of the hand, a common verdict that can be read line by line, the pattern books, and the coach that finds the reviewed sentence for each line |
| `app/services/ingestion` | The road of a recording: seven stages, and the worker that runs them |
| `app/services/media` | What a file really is, playback copies, changes of scene, speech to text |
| `app/services/retrieval`, `ai`, `tutor.py` | What may be indexed, how it is searched, when an answer is allowed |
| `app/services/publishing.py` | Drafts, checks, numbered versions |
| `app/services/learning.py` | Progress, evidence and advice, all counted from stored results |
| `app/services/worlds.py`, `graph.py` | A craft seen as a place to learn, and how its lessons, words and benches hold together |
| `app/services/films.py`, `youtube.py` | Films published elsewhere: which are shown, and whether they are still there |
| `app/models/entities.py` | Every table. The schema changes through Alembic (`apps/api/migrations`) and is brought up to date at start |
| `app/core` | Settings, sessions, passwords, rate limits, mail, languages |

The tables fall into seven groups:

- **People**: users, roles, sessions, one-time tokens, the outbox of mail.
- **Crafts**: crafts, nominations, skills, knowledge entities and the relations between them.
- **Recordings**: sources, declarations of rights, media files, uploads in progress, transcripts and their segments, steps, jobs and their stages.
- **Teaching**: courses, modules, lessons, the numbered versions learners read, paths, quizzes and questions, the benches and the gestures practitioners gave them.
- **Learning**: enrolments, progress, attempts, evidence of a skill, bookmarks, notes, work on the benches.
- **Apprenticeships**: the places practitioners open, the requests for them, the lines of the notebooks two people keep, and the reports of a place.
- **Running it**: reviews, the log, what a language model cost, platform settings.

## The web app

| Where | What it holds |
|---|---|
| `src/app` | One folder for each address. Pages are rendered on the server with the visitor's session and language |
| `src/components` | Grouped by place: `atlas`, `world`, `learn`, `studio`, `record`, `beside`, `review`, `space`, `admin` |
| `src/lib` | What can be tested without a browser: the engines in TypeScript, the geometry of the wall, addresses, forms, uploads |
| `src/i18n` | The words, in English, French and Arabic side by side. A page receives only the ones it needs |
| `src/app/globals.css` | The tokens: colours, type, spacing, corners, both themes. A test forbids a colour written anywhere else |

## Decisions, and what they cost

**One API, not services.** Everything lives in one process, with one folder for each part. It is easy to run and to follow. The cost is that rate limits, the search index in memory and the worker belong to that process: a second copy of the API would need them moved out first.

**Jobs in the database, not in a queue server.** The worker claims a job with a conditional `UPDATE`, so two of them never run the same one, and every stage stores what it produced. A job that was cut off starts again at the stage that had not finished. The cost is that a heavy transcription shares the machine with the requests.

**SQLite by default, PostgreSQL by a setting.** The same tests run on both. Vectors are kept as bytes and compared with numpy in memory, which takes about three milliseconds for the 238 passages ATHAR starts with. Past some tens of thousands it would need an index in the database.

**Engines apart from the model and from the drawing.** A bench sends the state of the work, never a score, and the Python engine decides. Where the hand has to be answered while it moves, the rule is written a second time in TypeScript: the geometry of a panel, the crossings of a cloth, the measures of a frame, the strokes of a hand. Both are held to `content/simulations/golden`, 86 cases with their verdicts, and that is what makes writing it twice safe. Putting parts of wood together has no second engine: the bench asks the server after each move and draws what it answers. The cost is a request for each move.

**A pattern book is a recipe, not a picture.** `tools/patterns` holds the recipes of 48 panels, 36 cloths and 12 pieces of joinery, and `tools/build_models.py` writes them to `content/simulations/models`. Nothing is written before the engine of the bench has made the piece once and given it a full score. A cloth is a draft of shafts and treadles. A piece of joinery is parts and joints on a drawing board that cuts a tenon and its mortise from the same block, so that they always fit. The panels were found by a search that fills a frame from its centre outwards with the shapes of the bench, and chosen by eye. None is the copy of an old piece, and the book says so on its page. A model gives no star and proves no skill: it is there to practise.

**A gesture is a line of points, not a film.** The camera's picture is read in the browser, on a thread of its own, and dropped. What leaves the page is where the middle of the hand was at each moment, and how large its palm looked: a few kilobytes that `gesture.py` cuts into strokes and measures against one another. The model that finds the hand is Google's MediaPipe, served by ATHAR itself ([where it comes from, and what was measured](../../apps/web/src/lib/hands/README.md)). It says where the hand is; what the gesture is worth is a rule in the engine, like everywhere else. The cost is about 11 MB to fetch the first time, and a camera cannot see a weight, a sound or an edge: the bench says so beside every exercise. A mouse or a finger does the same exercises.

**A practitioner's gesture becomes an exercise, not a rule of its own.** What a practitioner shows to the camera is stored as the same line of points (`given_gestures`) and read by the same engine on the day it comes. From that reading `app/services/simulations/example.py` writes what every exercise of the hand already is: a count, a pace and a reach to keep. A learner is then measured against it by the code that measures everything else, and taking it back is one row less. It is turned away when nobody could follow it: too few movements, a hand that left the picture, no steady pace, or a line drawn with a pointer. A reviewer lets it in, and one that comes from a demonstration account is called a sample wherever it is shown. The cost is a margin: a learner is asked for four fifths of the reach, because two cameras never stand the same way.

**A hand at the bench is a pointer, not a judge.** At the zellige bench the points of the hand are turned into what a mouse does, in the page: taking a piece, turning it, laying it, pressing a button. The rules for that are a function of the looks at the hand and nothing else (`src/lib/hands/grasp.ts`), so they are tested without a browser, and one component (`BenchHand`) gives them to whatever bench stands around it. The engine never learns how a piece was laid. The cost is that the rules are set on a drawn hand: a picture is misread now and then, so a piece is held or let go only once two or three pictures agree, and a real hand may want other thresholds.

**ATHAR introduces two people, and stops there.** A practitioner opens a place (`openings`), a reviewer reads it before it is listed, a learner asks for it (`place_requests`) and the practitioner answers. Each learns how to reach the other with the yes and not before. Until then the way to reach a practitioner is sent to its owner and to the reviewers who read the place, and the form refuses a telephone number written into a field that everybody reads. The notebook the two then keep (`notebook_entries`) is answered to those two accounts only, and to a reviewer or an administrator the API says that it does not exist. A payment in it is a line one of them wrote and the other confirmed. No money goes through ATHAR, so none is ever shown as checked. The cost is that ATHAR cannot settle a disagreement between them: after a report a reviewer can take a place off the list, and nothing more.

**Learners read a snapshot.** Publishing copies a course into a numbered version. Drafts can be edited in peace, a version can be taken offline and put back, and what learners did on it is kept.

**Content as files.** Crafts, lessons and exercises are JSON under version control, so a correction is a diff with an author. What people send through the application lives in the database.

**An opaque cookie, not a token in the browser's storage.** The database holds an HMAC of the session token. A session can be ended at once, from the profile page or by an administrator, and a script on the page cannot read it.

**One construction for every star.** The wall on the home page, a learner's own wall, the brand and the film are laid by the same few functions (`src/lib/wall`), from the geometry of the eight-fold pattern. A colour or a joint changed there changes everywhere.

## What could go wrong

| Risk | What stands in its way |
|---|---|
| A recording is processed without the right to | The first stage reads the declaration on the server and stops there. The declaration is kept with who made it and when |
| The mentor invents something about a craft | It reads approved passages only, an answer has to point at them, and it says so when they are silent |
| A machine-made lesson reaches learners unread | A draft can only be published by a reviewer who ticked each point, and the log keeps who did |
| A warning is lost between the recording and the lesson | Warnings are kept word for word. None is written by a model |
| Somebody takes a score for a proof of skill | The benches say what they measured and what they did not, on the verdict itself |
| Text in a recording tries to give the mentor orders | It is passed as numbered passages. The answer is checked against them, and nothing it contains is run |
| A practitioner changes their mind | They withdraw the recording themselves: the lesson, the passages in the search and the files go with it |
| A place beside a practitioner is not what it says: money asked before the first day, a promise of work | A reviewer reads every place before a learner does. A learner reports it in a sentence, and a reviewer takes it off the list. Under its terms about money every place says that ATHAR checks nothing of them |
| A telephone number is gathered by somebody who only looks | It is told to the learners its owner said yes to, and to nobody before. An account waits for five answers at most |
