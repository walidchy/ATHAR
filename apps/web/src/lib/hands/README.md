# Reading a hand

A picture of the camera goes in, twenty-one points of a hand come out, on the learner's own device. No picture leaves it.

| File                           | What it does                                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useHandCamera.ts`             | Turns the camera on when it is asked to and off in every other case; gives its pictures to the reader one at a time                                           |
| `reader.ts`, `hands.worker.ts` | The reader, on a thread of its own                                                                                                                            |
| `hand.ts`                      | Its answer in the measures of the bench: heights of the picture, seen as in a mirror, and the length of the palm                                              |
| `tiles.ts`, `draw.ts`          | The hand cut into tiles, on a canvas or on paper                                                                                                              |
| `demo.ts`                      | The hand that shows what an exercise asks for                                                                                                                 |
| `grasp.ts`                     | What a hand does at a bench, from one look to the next: it points, takes a piece between thumb and index, turns it with the wrist, and lets go                |
| `skin.ts`                      | A hand drawn as skin, which the reader has to find: to choose between the graphics card and the processor, and to test the whole of it without anybody's hand |

What a gesture is worth is decided elsewhere, from the points: `apps/api/app/services/simulations/gesture.py`, and its copy in `src/lib/gesture.ts`. What a hand does to the pieces of a bench is shown by `src/components/studio/BenchHand.tsx`, and the bench decides what that means.

## What was not written here

Two things made by Google for [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker), both under the [Apache 2.0 licence](LICENSE-APACHE-2.0.txt):

- `hand_landmarker.task`, the model, as published at `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`. It is not changed. 7,819,105 bytes, SHA-256 `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`.
- `@mediapipe/tasks-vision`, the program that runs it, from npm. Its version is fixed at 0.10.35 on purpose: a later one reports how it is used to an address of Google's. `tests/unit/hands.test.ts` fails if an address appears in it.

Both are served by ATHAR itself, about 11 MB the first time a hand is read, and the browser keeps them.

## What was measured

On a hand drawn at known places, 640 by 480, striking every 750 ms, on a laptop with an Intel UHD graphics processor:

|                                                  | Pictures where the hand is found | One picture | Error, half of them under | 95 % under |
| ------------------------------------------------ | -------------------------------- | ----------- | ------------------------- | ---------- |
| Graphics card, each picture on its own           | 88 of 88                         | 50 ms       | 1.5 px                    | 3.9 px     |
| Graphics card, following from picture to picture | 81 of 104                        | 34 ms       | 2.8 px                    | 17.8 px    |
| Processor, each picture on its own               | 39 of 39                         | 148 ms      | 1.8 px                    | 6.5 px     |
| Processor, following from picture to picture     | 32 of 52                         | 84 ms       | -                         | -          |

Hence the first line, and the third where there is no card. A drawn hand is easier than a real one: with real hands, in poor light, in gloves or holding a tool, nothing has been measured yet.

A browser whose graphics are switched off altogether has no WebGL 2, and the reader cannot run in it. `camera.ts` finds that out first: the bench says so before the camera is asked for and before anything is fetched, and a mouse or a finger still does the exercises.

For the hand that takes a piece, the same drawn hand was read at random places of the picture, upright or within 9 degrees of it: open and then closed, at 1500 places with the graphics card and at 1000 on the processor.

|                                                | Graphics card | Processor  |
| ---------------------------------------------- | ------------- | ---------- |
| Open, thumb to index in palms: half of them at | 0.86          | 0.87       |
| Open: read under half a palm                   | 17 of 1500    | 26 of 1000 |
| Open: the smallest                             | 0.37          | 0.25       |
| Open: no hand found                            | 5 of 1500     | 1 of 1000  |
| Closed: half of them under                     | 0.13          | 0.12       |
| Closed: 95 % under                             | 0.16          | 0.15       |
| Closed: the largest                            | 0.20          | 0.19       |

Closed and leaning as far as 50 degrees either way, at 300 places, it was never read wider than 0.39 palms. Its lean was off by less than 4.2 degrees in 95 % of them, and by 7.3 at the worst.

`grasp.ts` takes its thresholds from this: closed under 0.3, open over 0.5. Two pictures have to agree before a hand has closed, unless its tips touch, and three before it has opened. The closed hand is drawn with its fingers folded over the palm, as a camera sees one. Drawn with thumb and index meeting beside the palm, the reader found them at least 0.3 palms apart in 64 places of 1500.

A hand comes upright as its fingers open, and it begins to before the reader sees them move. So a turn counts as meant once it has lasted longer than fingers take to open, 300 ms, and a piece is laid as it was turned before the hand began to come upright. A hand that comes upright and holds on takes its turn back. `tests/unit/grasp.test.ts` plays both, at 33, 80 and 330 ms a picture.

The open hand is the weak side of the drawing: in one to three places out of a hundred the reader takes its long fingers for bent ones. A real hand is never still to the pixel, so a picture misread is followed by one that is not. A drawn hand is that still, and would be misread where it is for ever. So the hand of the tests does what a person does when the page has not seen their fingers: it moves a little and does it again (`tests/e2e/held.ts`).
