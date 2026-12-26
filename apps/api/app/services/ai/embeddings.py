"""Sentence embeddings behind one small interface.

``local`` is built in: hashed words and character n-grams. It matches spelling,
not meaning, and says so in its name. ``ollama`` and ``openai_compatible`` use a
real multilingual model when the operator has one.
"""

from __future__ import annotations

import hashlib
import logging
import math
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass, replace
from threading import Lock
from typing import Protocol

import httpx
import numpy as np

from app.core.config import get_settings
from app.services.retrieval.text import tokens

log = logging.getLogger("athar.ai")


@dataclass(frozen=True)
class Gate:
    """How much evidence a passage needs. Set per model from `python -m app.cli evaluate`."""

    certain: float  # cosine that is enough without a single shared word
    strong: tuple[float, float]  # (cosine, share of the question's words): together they make an answer
    fair: tuple[float, float]  # (cosine, share): worth showing as the closest passage, not as an answer


class Embedder(Protocol):
    name: str
    gate: Gate

    def embed(self, texts: Sequence[str], *, query: bool = False) -> np.ndarray: ...


def _unit(matrix: np.ndarray) -> np.ndarray:
    norms = np.linalg.norm(matrix, axis=1, keepdims=True)
    return (matrix / np.where(norms == 0, 1, norms)).astype(np.float32)


class LocalHashEmbedder:
    name = "local-hash-512"
    gate = Gate(certain=0.60, strong=(0.33, 0.30), fair=(0.22, 0.40))
    dim = 512

    def embed(self, texts: Sequence[str], *, query: bool = False) -> np.ndarray:
        out = np.zeros((len(texts), self.dim), dtype=np.float32)
        for row, text in enumerate(texts):
            bag: Counter[str] = Counter()
            for tok in tokens(text):
                bag[tok] += 3
                padded = f"_{tok}_"
                for n in (3, 4):
                    for i in range(len(padded) - n + 1):
                        bag["#" + padded[i : i + n]] += 1
            for feature, count in bag.items():
                digest = hashlib.blake2b(feature.encode(), digest_size=8).digest()
                slot = int.from_bytes(digest[:4], "little") % self.dim
                out[row, slot] += (1 if digest[4] & 1 else -1) * (1 + math.log(count))
        return _unit(out)


class OllamaEmbedder:
    # measured with qwen3-embedding:0.6b; another model needs its own run
    gate = Gate(certain=0.60, strong=(0.60, 0.0), fair=(0.45, 0.25))

    def __init__(self, url: str, model: str) -> None:
        self.url, self.model = url.rstrip("/"), model
        self.name = f"ollama:{model}"

    def embed(self, texts: Sequence[str], *, query: bool = False) -> np.ndarray:
        if query and "qwen3-embedding" in self.model:
            task = "Given a learner's question, retrieve the lesson passage that answers it"
            texts = [f"Instruct: {task}\nQuery: {t}" for t in texts]
        response = httpx.post(
            f"{self.url}/api/embed", json={"model": self.model, "input": list(texts), "truncate": True}, timeout=120
        )
        response.raise_for_status()
        return _unit(np.asarray(response.json()["embeddings"], dtype=np.float32))


class OpenAICompatibleEmbedder:
    # unmeasured: cautious until EMBEDDING_GATE is set from an evaluation run
    gate = Gate(certain=0.65, strong=(0.55, 0.40), fair=(0.40, 0.30))

    def __init__(self, base_url: str, api_key: str, model: str) -> None:
        self.base, self.key, self.model = base_url.rstrip("/"), api_key, model
        self.name = f"api:{model}"

    def embed(self, texts: Sequence[str], *, query: bool = False) -> np.ndarray:
        headers = {"Authorization": f"Bearer {self.key}"} if self.key else {}
        response = httpx.post(
            f"{self.base}/embeddings", json={"model": self.model, "input": list(texts)}, headers=headers, timeout=60
        )
        response.raise_for_status()
        rows = sorted(response.json()["data"], key=lambda d: d["index"])
        return _unit(np.asarray([r["embedding"] for r in rows], dtype=np.float32))


_lock = Lock()
_current: Embedder | None = None


def _ollama_ready(url: str, model: str) -> bool:
    try:
        tags = httpx.get(f"{url.rstrip('/')}/api/tags", timeout=1.5).json().get("models", [])
        return any(t.get("name") == model or t.get("model") == model for t in tags)
    except (httpx.HTTPError, ValueError):
        return False


def get_embedder() -> Embedder:
    global _current
    with _lock:
        if _current is None:
            s = get_settings()
            if s.ai_embedding_provider == "openai_compatible" and s.embedding_api_base_url and s.embedding_model:
                _current = OpenAICompatibleEmbedder(s.embedding_api_base_url, s.embedding_api_key, s.embedding_model)
            elif s.ai_embedding_provider in ("auto", "ollama") and _ollama_ready(
                s.ollama_url, s.ollama_embedding_model
            ):
                _current = OllamaEmbedder(s.ollama_url, s.ollama_embedding_model)
            else:
                if s.ai_embedding_provider not in ("auto", "local"):
                    log.warning("embedding provider %s is not reachable; using the local one", s.ai_embedding_provider)
                _current = LocalHashEmbedder()
            if s.embedding_gate:
                try:
                    c, sc, sv, fc, fv = (float(x) for x in s.embedding_gate.split(","))
                    _current.gate = replace(_current.gate, certain=c, strong=(sc, sv), fair=(fc, fv))  # type: ignore[misc]
                except ValueError:
                    log.warning(
                        "EMBEDDING_GATE must be five numbers: certain,strong_cos,strong_words,fair_cos,fair_words"
                    )
            log.info("embeddings: %s", _current.name)
        return _current


def reset_embedder() -> None:
    global _current
    with _lock:
        _current = None
