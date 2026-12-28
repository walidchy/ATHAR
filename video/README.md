# The trailer of ATHAR

| Watch | Duration | Subtitles |
|---|---|---|
| [بالدارجة المغربية](https://cdn.jsdelivr.net/gh/walidchy/ATHAR@7c45d68dbe35cd44756af3c68eeb3ab5f68a91ee/docs/media/ATHAR-Trailer.ar.mp4) | 1:11 | [Darija](../docs/media/ATHAR-Trailer.ar.srt) |
| [English](https://cdn.jsdelivr.net/gh/walidchy/ATHAR@7c45d68dbe35cd44756af3c68eeb3ab5f68a91ee/docs/media/ATHAR-Trailer.en.mp4) | 1:16 | [English](../docs/media/ATHAR-Trailer.en.srt) |

The Darija trailer is the 1080 × 1350 LinkedIn edit. The copy in `docs/media/` is compressed for browser playback. When replacing a video, update the playback links here and in the main README to the commit that contains the new file.

This folder renders the original 76-second film in Moroccan Arabic and English. The screens are recorded from the running application, the walls are drawn with its own geometry, the music is computed and the voices are synthesised on this machine. Nothing in it comes from a stock library, and nothing on screen is a mock-up.

This folder stands apart. It has its own packages, and the application does not know it exists. It reads three things from it: the colours, the pattern of the walls and the solved exercises.

## Make the film again

On Windows, double-click `Render-ATHAR-Video.bat`. Anywhere, with Node.js 20.9 or later:

```powershell
cd video
npm ci
npm run render -- ar      # about half an hour on a laptop without a graphics card
npm run check -- ar       # length, size, black pictures, loudness, subtitles
```

`ar` or `en` after a command names the language. Without it, both are made.

The films go to `out/`, which is not in git:

| File | For |
|---|---|
| `ATHAR-Official-Trailer.ar.mp4` | 1920 x 1080, a page or a screen |
| `ATHAR-LinkedIn-Trailer.ar.mp4` | 1080 x 1350, which fills more of a phone in a feed. It is laid out for that shape, not cropped |
| `ATHAR-Trailer-720p.ar.mp4` | the 720p copy of the original film |
| `ATHAR-Thumbnail.ar.png` | the picture shown before the film plays |
| `ATHAR-Subtitles.ar_AE.srt` | the narration of the original film for translation or playback |

The recordings of the application are the one thing that is missing after a clone: 130 MB for each language, too heavy for git. `npm run film -- ar` makes them again.

## Change something

| To change | Look in | Then |
|---|---|---|
| A sentence, or when it is said | `sound/script.ar.json`, `sound/script.en.json` | `narration.py`, `listen.py`, render |
| A word on the screen | `src/words.ts` | `npm run studio` shows it at once |
| The cut, or the camera | `src/scenes/` | `npm run studio` shows it at once |
| The colours or the pattern | `apps/web/src/lib/paint.ts` and `wall/`: the film follows the application | render |
| What the pointer does in the application | `capture/shots.mjs` | `npm run film -- ar wheel`, with the name of the shot |
| The music or a sound | `sound/music.py` | run it, then `npm run render -- ar --sound` |

`src/Trailer.tsx` says where each scene starts. The film runs at 90 beats a minute and a bar is 80 frames, so a cut on a multiple of 20 falls on a beat.

Arabic is read from the right. The application turns its pages over for it, and the film follows: the camera, the plates and the way a scene comes in are mirrored. Where a page is not the exact mirror of the other, a view says where to look in Arabic.

## How each part is made

**The screens.** `capture/film.mjs` starts an ATHAR of its own on an empty database, signs in with the demonstration accounts and does the work: lays the pieces, closes the stool, sends a recording, publishes the lesson, asks the mentor. The page's clock is held still between two pictures, so the recording is smooth on any machine. The pointer is drawn afterwards from where it really was. It needs `npm run build` in `apps/web`, the environment of the API with `requirements-speech.txt`, the speech models (`python -m app.cli fetch-speech-model --size small` for Arabic, `base` for English), and Microsoft Edge on Windows or `npx playwright install chromium` elsewhere.

**The recording that becomes a lesson** (`capture/demonstration.ar.mp4`) is an animation with a synthetic voice, and says so on every frame. No practitioner has been filmed for ATHAR yet, and the film does not pretend otherwise. It is the composition `Demonstration-ar`.

**The voices are not people.** They are three open models run on this machine:

| Model | Speaks | Its folder holds |
|---|---|---|
| [HADRA](https://huggingface.co/Jip7e/habibi-tts-doda-darija) | the Arabic film, in Darija, the Arabic of Morocco | `model_ema.safetensors`, `vocab.txt`, the files of [Vocos](https://huggingface.co/charactr/vocos-mel-24khz) in `vocos/`, and the two recordings below |
| [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) | the demonstration recording in standard Arabic, the Arabic that ATHAR reads and writes | the model as it is published |
| [Kokoro](https://github.com/hexgrad/kokoro) | both in English | `kokoro-v1.0.onnx`, `voices-v1.0.bin` |

```powershell
pip install f5-tts openvino supertonic kokoro-onnx soundfile numpy
python sound/narration.py ar hadra <folder>
python sound/narration.py ar supertonic <folder>
python sound/narration.py en kokoro <folder>
python sound/listen.py ar <folder of a faster-whisper model>
```

HADRA reads in the voice of a short recording. The film uses two sentences of a woman from [DODa](https://huggingface.co/datasets/Jip7e/doda-darija-cosyvoice2), a collection whose contributors agreed to its publication. `script.ar.json` names both and writes down their words. They are not in git: save them from the collection as `doda_007655.wav` and `doda_007710.wav`.

In a script, `text` is what the captions show. `said` stands beside it where the voice needs another spelling to say the line well. The two Arabic voices never read a line twice alike: `take` is the reading that was kept, the one in which the words are heard best.

`listen.py` hears the voice back, stops if a word is not the one that was written, and notes when each is said. The captions follow it. Given a finished film, it does the same through the music. For Arabic it needs the `small` model or a larger one. Darija has no one spelling, so there a word counts when it shares three letters in four with the one that was written.

**The music and the sounds** are written in `sound/music.py`: a score in D hijaz, and strings, drums, clay and wood computed from it with numpy.

**What is planned** is named at the end, under "Coming next" ("شنو جاي"), as stars of raw clay: the way ATHAR shows a craft nobody has recorded.

## Licences

The code is under the licence of the repository. [Remotion](https://www.remotion.dev/license) is free for one person and for small companies; a larger one needs its licence. Kufam and IBM Plex are under the SIL Open Font Licence. HADRA, the Moroccan model of [Habibi-TTS](https://huggingface.co/SWivid/Habibi-TTS) it was trained from, and Kokoro are under Apache 2.0. The recordings of DODa are under CC BY 4.0. Supertonic 3 is under OpenRAIL-M, which asks that a synthetic voice is not passed off as a person.
