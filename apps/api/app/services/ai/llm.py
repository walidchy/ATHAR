"""Optional language model. ATHAR works without one: the tutor then quotes the
lessons instead of rephrasing them.

Whatever the provider, it receives numbered passages and must answer in JSON with
the numbers it used. Callers verify those numbers; nothing is trusted blindly.
"""

from __future__ import annotations

import json
import logging
import time
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.clock import utcnow
from app.core.config import get_settings
from app.models.entities import AIUsageRecord

log = logging.getLogger("athar.ai")

# USD per million tokens (input, output), Anthropic first-party list price, Dec 2026.
ANTHROPIC_PRICES = {
    "claude-opus-5-6": (4.0, 20.0),
    "claude-sonnet-5-6": (2.0, 10.0),
    "claude-haiku-5-5": (0.1, 0.5),
}


class LLMError(RuntimeError):
    """The model gave nothing usable; the caller falls back to quoting."""


class BudgetExceeded(LLMError):
    pass


@dataclass
class Completion:
    data: dict[str, Any]
    model: str
    input_tokens: int = 0
    output_tokens: int = 0


class OpenAICompatibleLLM:
    provider = "openai_compatible"

    def __init__(self) -> None:
        s = get_settings()
        self.base, self.key, self.model = s.llm_api_base_url.rstrip("/"), s.llm_api_key, s.llm_model
        self.price = (s.llm_input_usd_per_mtok, s.llm_output_usd_per_mtok)

    def complete(self, system: str, user: str, schema: dict[str, Any]) -> Completion:
        payload = {
            "model": self.model,
            "messages": [
                {
                    "role": "system",
                    "content": f"{system}\nReply with one JSON object matching this schema: {json.dumps(schema)}",
                },
                {"role": "user", "content": user},
            ],
            "response_format": {"type": "json_object"},
            "temperature": 0.2,
            "max_tokens": 1200,
        }
        headers = {"Authorization": f"Bearer {self.key}"} if self.key else {}
        try:
            response = httpx.post(f"{self.base}/chat/completions", json=payload, headers=headers, timeout=60)
            response.raise_for_status()
            body = response.json()
            data = json.loads(body["choices"][0]["message"]["content"])
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
            raise LLMError(type(exc).__name__) from exc
        usage = body.get("usage") or {}
        return Completion(data, self.model, int(usage.get("prompt_tokens", 0)), int(usage.get("completion_tokens", 0)))


class AnthropicLLM:
    provider = "anthropic"

    def __init__(self) -> None:
        import anthropic  # optional dependency, see requirements-anthropic.txt

        s = get_settings()
        self._sdk = anthropic
        self.client = (
            anthropic.Anthropic(api_key=s.anthropic_api_key, timeout=60.0)
            if s.anthropic_api_key
            else anthropic.Anthropic(timeout=60.0)
        )
        self.model = s.anthropic_model
        self.price = ANTHROPIC_PRICES.get(self.model, (s.llm_input_usd_per_mtok, s.llm_output_usd_per_mtok))

    def complete(self, system: str, user: str, schema: dict[str, Any]) -> Completion:
        a = self._sdk
        try:
            response = self.client.beta.messages.create(
                model=self.model,
                max_tokens=16000,
                system=system,
                messages=[{"role": "user", "content": user}],
                output_config={"effort": "low", "format": {"type": "json_schema", "schema": schema}},
                # a declined request is retried by the API on the model it recommends
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
            )
        except a.AuthenticationError as exc:
            raise LLMError("authentication") from exc
        except a.RateLimitError as exc:
            raise LLMError("rate_limited") from exc
        except a.APIStatusError as exc:
            raise LLMError(f"status_{exc.status_code}") from exc
        except a.APIConnectionError as exc:
            raise LLMError("connection") from exc
        # refusal, max_tokens and schema_enforcement_failed all mean: no usable JSON
        if response.stop_reason != "end_turn":
            raise LLMError(str(response.stop_reason))
        text = "".join(block.text for block in response.content if block.type == "text")
        try:
            data = json.loads(text)
        except ValueError as exc:
            raise LLMError("invalid_json") from exc
        return Completion(data, response.model, response.usage.input_tokens, response.usage.output_tokens)


def model_configured() -> bool:
    """Whether this install may hand a question to a language model.

    People are told this before they type (the privacy page, their profile), so it may only be
    wrong in one direction: it is false only when `get_llm` cannot return a model.
    """
    s = get_settings()
    if s.ai_llm_provider == "openai_compatible":
        return bool(s.llm_api_base_url and s.llm_model)
    return s.ai_llm_provider == "anthropic"


def get_llm() -> OpenAICompatibleLLM | AnthropicLLM | None:
    s = get_settings()
    if s.ai_llm_provider == "openai_compatible" and s.llm_api_base_url and s.llm_model:
        return OpenAICompatibleLLM()
    if s.ai_llm_provider == "anthropic":
        try:
            return AnthropicLLM()
        except Exception as exc:  # missing package or credentials: keep serving, say why
            log.warning("Anthropic provider unavailable: %s", type(exc).__name__)
    return None


def spent_today(db: Session) -> float:
    since = utcnow() - timedelta(hours=24)
    return float(
        db.scalar(select(func.coalesce(func.sum(AIUsageRecord.cost_usd), 0.0)).where(AIUsageRecord.created_at >= since))
        or 0
    )


def ask_llm(
    db: Session, operation: str, system: str, user: str, schema: dict[str, Any], user_id: str | None = None
) -> Completion | None:
    """One metered call. ``None`` when no model is configured."""
    llm = get_llm()
    if llm is None:
        return None
    if spent_today(db) >= get_settings().ai_daily_budget_usd:
        raise BudgetExceeded("daily budget reached")
    started = time.perf_counter()
    done: Completion | None = None
    try:
        done = llm.complete(system, user, schema)
        return done
    finally:
        tokens_in, tokens_out = (done.input_tokens, done.output_tokens) if done else (0, 0)
        record_usage(
            db,
            llm.provider,
            done.model if done else llm.model,
            operation,
            started,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            cost=(tokens_in * llm.price[0] + tokens_out * llm.price[1]) / 1e6,
            ok=done is not None,
            user_id=user_id,
        )


def record_usage(
    db: Session,
    provider: str,
    model: str,
    operation: str,
    started: float,
    *,
    tokens_in: int = 0,
    tokens_out: int = 0,
    cost: float = 0.0,
    ok: bool = True,
    user_id: str | None = None,
) -> None:
    db.add(
        AIUsageRecord(
            user_id=user_id,
            provider=provider,
            model=model,
            operation=operation,
            duration_ms=int((time.perf_counter() - started) * 1000),
            input_tokens=tokens_in,
            output_tokens=tokens_out,
            cost_usd=round(cost, 6),
            success=ok,
        )
    )
