# Roadmap

ATHAR grows by levels, each resting on the one before. The first two are built and working, and the third and the fourth have begun. Nothing of the last one exists yet, and the site says so on its [roadmap page](https://github.com/walidchy/ATHAR/blob/main/apps/web/src/app/roadmap/page.tsx).

| Level | What it is | State |
|---|---|---|
| 1. Keep what is known | Collect what a craft knows, put it in order, say where every sentence comes from | Built. The tools work; the recordings of practitioners are still to be made |
| 2. Learn by doing | Lessons, a mentor that shows its sources, benches where the hand is corrected at once | Built |
| 3. See the hands | A camera that knows the tool, follows the hands and says what a master would correct | Begun. A gesture is measured, a practitioner can give one of their own, and the zellige is laid with the hand itself; the tool is not recognised yet |
| 4. Bring masters and learners together | Finding a workshop, being taught by a practitioner, paying them for it | Begun. A practitioner opens a place in their workshop, a learner asks for it, and the two keep a notebook. No practitioner has opened one yet, and no money goes through ATHAR |
| 5. Join other countries | The same wall for the crafts of the world, in the languages of those who practise them | Not started |

## 1. Keep what is known

Works today:

- An atlas of 46 Moroccan crafts. Each one is a star on the wall, and its level says what is really there: only a name, public sources, an approved recording, or a lesson and a bench.
- Every fact of a craft's page carries its source. A visitor can propose a craft that is missing; a reviewer accepts or declines it.
- The road of a recording: upload that survives a cut connection, a statement of rights, a transcript made on the server's own processor, steps, a draft lesson with questions and an exercise, a reviewer's decision, publication, withdrawal at any time.
- Films about the crafts, played by YouTube's own player and never copied, chosen by an administrator through the official YouTube Data API.

Still to come:

- **A first recording with a practitioner.** Until then no craft is shown as recorded. This is the one thing code cannot provide.
- A guide for the person who records: what to ask a master so that a lesson can be built from the answers.
- The interface in Tamazight, and Darija in transcripts. The speech model writes standard Arabic today. An open one, [trained on Darija](https://huggingface.co/anaszil/whisper-large-v3-turbo-darija), heard 61 of the 63 words of the Moroccan trailer. It takes one and a half times the length of a recording on a laptop, and has not been tried on a craftsperson's voice.
- A second language for a recorded lesson, translated by a person.

## 2. Learn by doing

Works today:

- Three courses in English, French and Arabic, with figures to move and questions marked by the server.
- Three benches, one engine each: zellige (cut-tile geometry), the loom (drafts and cloth), joinery (parts put together dry in three dimensions, with a drawing where WebGL is missing). A fourth kind of bench is cut from a recording: putting its gestures back in order.
- A pattern book for each of the three: 48 panels, 36 cloths and 12 pieces of joinery to make once the exercises are done. They are practice, and count for no skill.
- A mentor that answers from approved passages only and shows them, with or without a language model.
- A wall per learner: a star for every lesson passed and every exercise solved, a next step worked out from what has been done, a public page that is off until its owner turns it on.

Still to come:

- One more bench for each craft that reaches the level "taught". The atlas already knows which crafts are closest to it.

## 3. See the hands

A camera that recognises the tool, follows the hands and says what a master would correct.

Works today:

- Six gestures, two in each studio, to make with an empty hand before the camera: blows that fall alike, a pace to keep, passes from edge to edge, turns, strokes along one line. Each stroke lays a tile, and the bench measures the gesture against itself: its rhythm, its length, its line.
- A practitioner can give a gesture of their own, under "Contribute": made before the camera, kept as a path and never as a film, looked at by a reviewer, then set at a bench where learners follow its count, its pace and its reach. Whoever gave it takes it back when they wish. None has been given yet: the six gestures above keep ATHAR's own limits, and each of them says so.
- At the zellige bench the hand does the work of the mouse. Thumb and index close on a piece, the wrist turns it, the fingers open to lay it, and the buttons are pressed the same way.
- The hand is found on the learner's own device. No picture leaves it. The path of a gesture is measured and forgotten, and of the hand at the zellige bench nothing is sent at all.
- A mouse, a finger or a pen does the same where there is no camera.

Still to come:

- The hand at the loom and at the joiner's bench, as at the zellige.
- The tool in the hand, recognised and named.
- A master's eye on a learner's real piece, from a photograph or a short film. It needs films of real gestures made with the consent of the people in them, and masters who say which gesture is right.

## 4. Bring masters and learners together

After the screen, the workshop: a learner beside a person who practises the craft, on terms both of them have read.

Works today:

- A practitioner opens a place in their workshop, from "Contribute" or from the page of their craft. They say what is taught, what is asked of the learner, when and for how long, in which languages, and whether money changes hands and in which direction. A reviewer reads the place before any learner does.
- A learner asks for a place with a few words about themselves, and the practitioner answers yes or no. Each learns how to reach the other with that yes, and not before.
- The two of them then keep a notebook: notes, pieces the learner made at a bench with the practitioner's remarks under them, and the sums they say were paid from hand to hand, each confirmed by the other. Nobody else reads it, reviewers included. It is in the export of each one's data, and is erased with either account.
- A learner who meets a problem reports the place in a sentence. A reviewer sets the report aside or takes the place off the list.
- ATHAR introduces two people and stops there. It is no party to what they agree, it employs nobody, and no money goes through it.

No practitioner has opened a place yet. The list is empty, or holds samples opened from a demonstration account, which say so.

Still to come:

- **A first place opened by a person who practises a craft.** Like the first recording, it is not something code can provide.
- A way to pay practitioners through ATHAR for what they pass on.
- A written agreement for the two, and these pages read by a lawyer against Moroccan law on apprenticeship and law 09-08 on personal data. Neither has been done.
- Places for learners under 18, once it is settled what protects them. For now a place is asked for by an adult, and ATHAR can only ask: it has no way to check an age.
- A practitioner who follows a learner from afar, for those who live far from any workshop.

## 5. Join other countries

Crafts beyond Morocco, and collections of words and gestures in several languages, shared only as far as those who gave them allow.

## Decided, and not open again

- ATHAR stands beside practitioners. It never says that an exercise on a screen proves a real skill.
- A verdict comes from rules that can be read, never from a language model.
- Nothing is published without a person's approval, and nothing is processed without the right to do so.
- No invented artisan, figure or testimony, even as an example.

What is being worked on, what was checked and what is still open is kept in [docs/product/PROGRESS.md](docs/product/PROGRESS.md).
