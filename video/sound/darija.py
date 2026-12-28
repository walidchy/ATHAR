"""The Moroccan voice: HADRA, an open model trained on Darija, on the graphics chip of a laptop.

It reads a text in the voice of a recording it is given: a few seconds of a person, and the words they say in it. The
heavy part of the model is written out once as an OpenVINO graph. The chip inside the processor runs it about eight
times as fast as the processor does, and a line takes half a minute. Without such a chip the processor runs the graph.
"""

from itertools import pairwise
from pathlib import Path

import numpy as np
import openvino
import soundfile
import torch
from encode import WORK
from f5_tts.infer.utils_infer import load_model, load_vocoder
from f5_tts.model import DiT, modules
from f5_tts.model.utils import get_epss_timesteps, list_str_to_idx
from torch import nn

#: The shape HADRA was trained in, and the sound it works with: samples in a second, and in one frame.
SHAPE = {"dim": 1024, "depth": 22, "heads": 16, "ff_mult": 2, "text_dim": 512, "conv_layers": 4}
RATE, HOP = 24_000, 256
#: The steps from noise to speech, and how strongly each of them follows the text.
STEPS, GUIDANCE = 16, 2.0
#: The longest silence left inside a line, in seconds.
REST = 0.5


def turned(t: torch.Tensor, freqs: torch.Tensor, _: float) -> torch.Tensor:
    """The positions of the frames, worked out so that a graph made with one length can run with another."""
    freqs = freqs[:, None]
    half = torch.stack((-t[..., 1::2], t[..., 0::2]), dim=-1).reshape(t.shape[0], t.shape[1], -1, t.shape[3])
    return t * freqs.cos() + half * freqs.sin()


def rested(sound: np.ndarray) -> np.ndarray:
    """Shortens the silences: the voice takes its time, and stops for more than a second between two phrases."""
    step, half = RATE // 100, int(REST * 50)
    level = np.sqrt(np.mean(sound[: len(sound) // step * step].reshape(-1, step) ** 2, axis=1))
    edges = np.flatnonzero(np.diff(np.concatenate([[False], level < 0.03 * level.max(), [False]]).astype(int)))
    keep = np.ones(len(sound), dtype=bool)
    for first, last in zip(edges[::2], edges[1::2], strict=True):
        # the silence before the first word goes, all but the soft start of its sound
        start, end = (first + half, last - half) if first else (0, last - 5)
        keep[start * step : max(start, end) * step] = False
    return sound[keep]


class Step(nn.Module):
    """One step from noise to speech, with the text and the voice, and without them."""

    def __init__(self, net: DiT):
        super().__init__()
        self.net = net

    def forward(self, x, voice, told, untold, time, freqs):
        net, time = self.net, self.net.time_embed(time)
        guided = net.input_embed(x, voice, told)
        free = net.input_embed(x, torch.zeros_like(voice), untold)
        h, time = torch.cat((guided, free)), torch.cat((time, time))
        for block in net.transformer_blocks:
            h = block(h, time, mask=None, rope=(freqs, 1.0))
        return net.proj_out(net.norm_out(h, time))


class Voice:
    def __init__(self, models: Path):
        weights, vocabulary = str(models / "model_ema.safetensors"), str(models / "vocab.txt")
        self.models = models
        self.model = load_model(DiT, SHAPE, weights, vocab_file=vocabulary, device="cpu")
        self.vocoder = load_vocoder("vocos", is_local=True, local_path=str(models / "vocos"), device="cpu")
        core = openvino.Core()
        chip = "GPU" if "GPU" in core.available_devices else "CPU"
        self.step = core.compile_model(self.graph(), chip)

    def graph(self) -> openvino.Model:
        path = WORK / "hadra.xml"
        if not path.exists():
            modules.apply_rotary_pos_emb = turned
            frames = torch.randn(1, 48, 100)
            given = (frames, frames.clone(), *self.told("سلام", 48), torch.tensor([0.5]), self.places(48))
            length = {1: torch.export.Dim("length", min=16, max=4096)}
            shapes = (length, length, length, length, None, length)
            step = torch.export.export(Step(self.model.transformer), given, dynamic_shapes=shapes)
            graph = openvino.convert_model(step)
            path.parent.mkdir(parents=True, exist_ok=True)
            openvino.save_model(graph, path)
        return openvino.Core().read_model(path)

    @torch.inference_mode()
    def told(self, text: str, frames: int) -> tuple[torch.Tensor, torch.Tensor]:
        letters = list_str_to_idx([list(text)], self.model.vocab_char_map)
        embed = self.model.transformer.text_embed
        return embed(letters, seq_len=frames).clone(), embed(letters, seq_len=frames, drop_text=True).clone()

    def places(self, frames: int) -> torch.Tensor:
        return self.model.transformer.rotary_embed.forward_from_seq_len(frames)[0].clone()

    def heard(self, clips: dict[str, str]) -> tuple[torch.Tensor, str]:
        """The recordings the voice is taken from, one after the other with a breath between them, and their words."""
        parts = []
        for name in clips:
            sound, rate = soundfile.read(self.models / f"{name}.wav", dtype="float32")
            assert rate == RATE, f"{name} has {rate} samples in a second, not {RATE}"
            loud = np.flatnonzero(np.abs(sound) > 0.03 * np.abs(sound).max())
            sound = sound[max(0, loud[0] - RATE // 50) : loud[-1] + RATE // 15]
            parts += [sound * 0.1 / np.sqrt(np.mean(sound**2)), np.zeros(RATE // 4, "float32")]
        parts[-1] = parts[-1][: RATE // 20]
        spectrum = self.model.mel_spec(torch.from_numpy(np.concatenate(parts))[None])
        return spectrum.permute(0, 2, 1), " ".join(f"{words}." for words in clips.values()) + " "

    @torch.inference_mode()
    def say(self, text: str, clips: dict[str, str], speed: float, take: int) -> np.ndarray:
        voice, words = self.heard(clips)
        known = voice.shape[1]
        # the sentences it learned from write a comma the Latin way
        text = text.replace("،", ",")
        # as many frames for a letter as the person takes; the chip prepares itself for each new length, so few are used
        frames = known + int(known * len(text.encode()) / len(words.encode()) / speed)
        frames = -(-frames // 16) * 16
        voice = nn.functional.pad(voice, (0, 0, 0, frames - known))
        fixed = [voice, *self.told(words + text, frames)]
        places = self.places(frames)
        torch.manual_seed(take)
        x = torch.randn(frames, 100)[None]
        # small steps at the start, where the sentence takes its shape, and larger ones towards the end
        times = 1 - torch.cos(torch.pi / 2 * get_epss_timesteps(STEPS, device="cpu", dtype=torch.float32))
        for now, then in pairwise(times):
            guided, free = torch.from_numpy(self.step([x, *fixed, now[None], places])[0])
            x = x + (then - now) * (guided + (guided - free) * GUIDANCE)
        return rested(self.vocoder.decode(x[:, known:].permute(0, 2, 1)).squeeze().numpy())
