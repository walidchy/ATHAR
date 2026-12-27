# The trailer of ATHAR

A film of 76 seconds, made in code. The screens are recorded from the running application, the walls are drawn with its own geometry, the music is computed and the voice is synthesised on this machine. Nothing in it comes from a stock library, and nothing on screen is a mock-up.

This folder stands apart. It has its own packages, and the application does not know it exists. It reads three things from it: the colours, the pattern of the walls and the solved exercises.

## Make the film again

On Windows, double-click `Render-ATHAR-Video.bat`. Anywhere, with Node.js 20.9 or later:

```powershell
cd video
npm ci
npm run render      # about 40 minutes on a laptop without a graphics card
npm run check       # length, size, black pictures, loudness, subtitles
```

The films go to `out/`, which is not in git:

| File | For |
|---|---|
| `ATHAR-Official-Trailer.mp4` | 1920 x 1080, a page or a screen |
| `ATHAR-LinkedIn-Trailer.mp4` | 1080 x 1350, which fills more of a phone in a feed. It is laid out for that shape, not cropped |
| `ATHAR-Trailer-720p.mp4` | the small copy shown in the repository, as `docs/media/ATHAR-Trailer.mp4` |
| `ATHAR-Thumbnail.png` | the picture shown before the film plays |
| `ATHAR-Subtitles.en_US.srt` | the narration, also in `docs/media/`. The captions are already part of the picture: this file is for translating it, or for a player that draws its own |

The recordings of the application are the one thing that is missing after a clone: 130 MB, too heavy for git. `npm run film` makes them again.

## Change something

| To change | Look in | Then |
|---|---|---|
| A sentence, or when it is said | `sound/script.json` | `narration.py`, `listen.py`, render |
| The cut, the camera, a caption on screen | `src/scenes/` | `npm run studio` shows it at once |
| The colours or the pattern | `apps/web/src/lib/paint.ts` and `wall/`: the film follows the application | render |
| What the pointer does in the application | `capture/shots.mjs` | `npm run film -- wheel`, with the name of the shot |
| The music or a sound | `sound/music.py` | run it, then `npm run render -- --sound` |

`src/Trailer.tsx` says where each scene starts. The film runs at 90 beats a minute and a bar is 80 frames, so a cut on a multiple of 20 falls on a beat.

## How each part is made

**The screens.** `capture/film.mjs` starts an ATHAR of its own on an empty database, signs in with the demonstration accounts and does the work: lays the pieces, closes the stool, sends a recording, publishes the lesson, asks the mentor. The page's clock is held still between two pictures, so the recording is smooth on any machine. The pointer is drawn afterwards from where it really was. It needs `npm run build` in `apps/web`, the environment of the API with `requirements-speech.txt`, the speech model, and Microsoft Edge on Windows or `npx playwright install chromium` elsewhere.

**The recording that becomes a lesson** (`capture/demonstration.mp4`) is an animation with a synthetic voice, and says so on every frame. No practitioner has been filmed for ATHAR yet, and the film does not pretend otherwise. It is the composition `Demonstration`.

**The voice** is [Kokoro](https://github.com/hexgrad/kokoro), an open model under the Apache 2.0 licence, run on the processor:

```powershell
pip install kokoro-onnx soundfile numpy
python sound/narration.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin>
python sound/listen.py <folder of a faster-whisper model>
```

`listen.py` hears the voice back, stops if a word is not the one that was written, and notes when each is said. The captions follow it. Given a finished film, it does the same through the music.

**The music and the sounds** are written in `sound/music.py`: a score in D hijaz, and strings, drums, clay and wood computed from it with numpy.

**What is planned** is named at the end, under "Coming next", as stars of raw clay: the way ATHAR shows a craft nobody has recorded.

## Licences

The code is under the licence of the repository. [Remotion](https://www.remotion.dev/license) is free for one person and for small companies; a larger one needs its licence. Kufam and IBM Plex are under the SIL Open Font Licence.
