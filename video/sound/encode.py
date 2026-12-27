"""Turns a sound written on this computer into the small file the film plays."""

import subprocess
from pathlib import Path

VIDEO = Path(__file__).resolve().parent.parent
SOUND = VIDEO / "public" / "sound"
WORK = VIDEO / ".work" / "sound"


def ffmpeg() -> str:
    """The one Remotion brings with it: nothing else has to be installed."""
    find = "import { ffmpeg } from './scripts/tools.mjs'; process.stdout.write(ffmpeg())"
    asked = ["node", "--input-type=module", "-e", find]
    return subprocess.run(asked, cwd=VIDEO, capture_output=True, text=True, check=True).stdout


def encode(tool: str, raw: Path, made: Path, bitrate: str) -> None:
    made.parent.mkdir(parents=True, exist_ok=True)
    quiet = [tool, "-y", "-loglevel", "error"]
    subprocess.run([*quiet, "-i", str(raw), "-c:a", "libmp3lame", "-b:a", bitrate, str(made)], check=True)
