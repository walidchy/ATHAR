# Reading a hand

A picture of the camera goes in, twenty-one points of a hand come out, on the learner's own device. No picture leaves it.

| File                           | What it does                                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useHandCamera.ts`             | Turns the camera on when it is asked to and off in every other case; gives its pictures to the reader one at a time                                           |
| `reader.ts`, `hands.worker.ts` | The reader, on a thread of its own                                                                                                                            |
| `hand.ts`                      | Its answer in the measures of the bench: heights of the picture, seen as in a mirror, and the length of the palm                                              |
| `tiles.ts`, `draw.ts`          | The hand cut into tiles, on a canvas or on paper                                                                                                              |
| `demo.ts`                      | The hand that shows what an exercise asks for                                                                                                                 |
| `skin.ts`                      | A hand drawn as skin, which the reader has to find: to choose between the graphics card and the processor, and to test the whole of it without anybody's hand |

What a gesture is worth is decided elsewhere, from the points: `apps/api/app/services/simulations/gesture.py`, and its copy in `src/lib/gesture.ts`.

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
