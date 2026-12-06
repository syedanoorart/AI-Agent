"""
Modular Multi-Provider AI Client for SkillPilot Roadmap Adaptation (FastAPI)

Features:
- Primary Provider: Gemini (`GEMINI_API_KEY`, configurable `GEMINI_MODEL`, default `gemini-2.5-flash`)
- Configurable Fallback Provider: OpenAI-compatible chat completions (Groq, OpenRouter,
  OpenAI, or custom `AI_FALLBACK_BASE_URL` + `AI_FALLBACK_API_KEY` + `AI_FALLBACK_MODEL`)
- SHA-256 request caching with TTL to prevent redundant API calls
- Retries with exponential backoff + strict timeouts
- Honest, structured errors (429 rate-limit/quota, 503 provider unavailable, 504 timeout)
- NEVER fabricates mock AI outputs when providers fail
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import os
import time
from dataclasses import dataclass
from typing import Any, Dict, Optional, Tuple

import httpx


class ProviderError(Exception):
    def __init__(
        self,
        message: str,
        status_code: int = 503,
        code: str = "PROVIDER_UNAVAILABLE",
        retryable: bool = True,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.retryable = retryable


@dataclass
class FallbackProviderConfig:
    name: str
    api_key: str
    base_url: str
    model: str


class TTLCache:
    """In-memory bounded SHA-256 TTL cache to avoid redundant AI calls."""

    def __init__(self, ttl_seconds: int = 600, max_entries: int = 128) -> None:
        self._ttl = ttl_seconds
        self._max_entries = max_entries
        self._store: Dict[str, Tuple[float, Dict[str, Any]]] = {}

    def get(self, key: str) -> Optional[Dict[str, Any]]:
        entry = self._store.get(key)
        if not entry:
            return None
        expires_at, value = entry
        if time.time() > expires_at:
            self._store.pop(key, None)
            return None
        return value

    def set(self, key: str, value: Dict[str, Any]) -> None:
        if len(self._store) >= self._max_entries:
            oldest = next(iter(self._store), None)
            if oldest is not None:
                self._store.pop(oldest, None)
        self._store[key] = (time.time() + self._ttl, value)

    @property
    def size(self) -> int:
        return len(self._store)


_cache = TTLCache(ttl_seconds=600, max_entries=128)


def compute_payload_hash(payload: Dict[str, Any]) -> str:
    canonical = json.dumps(payload, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def resolve_fallback_config() -> Optional[FallbackProviderConfig]:
    explicit_provider = os.getenv("AI_FALLBACK_PROVIDER", "").strip().lower()
    explicit_key = os.getenv("AI_FALLBACK_API_KEY", "").strip()
    explicit_base = os.getenv("AI_FALLBACK_BASE_URL", "").strip().rstrip("/")
    explicit_model = os.getenv("AI_FALLBACK_MODEL", "").strip()

    if explicit_base and explicit_key:
        return FallbackProviderConfig(
            name=explicit_provider or "openai-compatible-fallback",
            api_key=explicit_key,
            base_url=explicit_base,
            model=explicit_model or "llama-3.3-70b-versatile",
        )
    if os.getenv("GROQ_API_KEY", "").strip():
        return FallbackProviderConfig(
            name="groq",
            api_key=os.getenv("GROQ_API_KEY", "").strip(),
            base_url="https://api.groq.com/openai/v1",
            model=explicit_model or "llama-3.3-70b-versatile",
        )
    if os.getenv("OPENROUTER_API_KEY", "").strip():
        return FallbackProviderConfig(
            name="openrouter",
            api_key=os.getenv("OPENROUTER_API_KEY", "").strip(),
            base_url="https://openrouter.ai/api/v1",
            model=explicit_model or "google/gemini-2.0-flash-001",
        )
    if os.getenv("OPENAI_API_KEY", "").strip():
        return FallbackProviderConfig(
            name="openai",
            api_key=os.getenv("OPENAI_API_KEY", "").strip(),
            base_url="https://api.openai.com/v1",
            model=explicit_model or "gpt-4o-mini",
        )
    return None


def get_provider_health() -> Dict[str, Any]:
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    gemini_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    fallback = resolve_fallback_config()
    return {
        "primaryProvider": {
            "name": "gemini",
            "model": gemini_model,
            "configured": bool(gemini_key and gemini_key != "MY_GEMINI_API_KEY"),
        },
        "fallbackProvider": (
            {"name": fallback.name, "model": fallback.model, "configured": True}
            if fallback
            else None
        ),
        "cacheEntries": _cache.size,
    }


def _strip_json_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


async def _call_gemini_json(
    system_instruction: str,
    user_prompt: str,
    timeout_seconds: float = 28.0,
    max_retries: int = 2,
) -> Tuple[Dict[str, Any], str]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "MY_GEMINI_API_KEY":
        raise ProviderError("GEMINI_API_KEY is not configured.", 503, "PROVIDER_UNAVAILABLE", False)

    primary_model = os.getenv("GEMINI_MODEL", "gemini-4-hydrogen").strip() or "gemini-4-hydrogen"
    secondary_model = os.getenv("GEMINI_FALLBACK_MODEL", "").strip()
    candidate_models = [primary_model]
    if secondary_model and secondary_model not in candidate_models:
        candidate_models.append(secondary_model)

    body = {
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {"responseMimeType": "application/json"},
    }

    last_error: Optional[ProviderError] = None
    async with httpx.AsyncClient(timeout=timeout_seconds) as client:
        for model in candidate_models:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            for attempt in range(max_retries + 1):
                try:
                    resp = await client.post(
                        url,
                        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                        json=body,
                    )
                    if resp.status_code == 429:
                        last_error = ProviderError(
                            "Gemini API rate limit or quota exceeded. Your existing roadmap was preserved.",
                            429,
                            "RATE_LIMITED",
                            True,
                        )
                        if attempt < max_retries:
                            await asyncio.sleep(1.0 * (2**attempt))
                            continue
                        break

                    if resp.status_code >= 500:
                        last_error = ProviderError(
                            f"Gemini API temporary server error (HTTP {resp.status_code}).",
                            503,
                            "PROVIDER_UNAVAILABLE",
                            True,
                        )
                        if attempt < max_retries:
                            await asyncio.sleep(0.8 * (2**attempt))
                            continue
                        break

                    if resp.status_code >= 400:
                        last_error = ProviderError(
                            f"Gemini API rejected request (HTTP {resp.status_code}).",
                            502,
                            "PROVIDER_UNAVAILABLE",
                            False,
                        )
                        break

                    data = resp.json()
                    candidates = data.get("candidates") or []
                    parts = (candidates[0].get("content") or {}).get("parts") or [] if candidates else []
                    text = parts[0].get("text", "") if parts else ""
                    if not text.strip():
                        raise ProviderError("Gemini returned an empty response.", 502, "INVALID_RESPONSE", True)
                    return json.loads(_strip_json_fences(text)), f"gemini:{model}"
                except httpx.TimeoutException:
                    last_error = ProviderError("Gemini API request timed out.", 504, "TIMEOUT", True)
                    if attempt < max_retries:
                        await asyncio.sleep(0.8 * (2**attempt))
                        continue
                    break
                except json.JSONDecodeError as exc:
                    raise ProviderError(
                        f"Gemini returned malformed JSON: {exc}", 502, "INVALID_RESPONSE", True
                    ) from exc

    raise last_error or ProviderError("Gemini provider failed.", 503, "PROVIDER_UNAVAILABLE", True)


async def _call_openai_compatible_json(
    cfg: FallbackProviderConfig,
    system_instruction: str,
    user_prompt: str,
    timeout_seconds: float = 28.0,
) -> Tuple[Dict[str, Any], str]:
    url = f"{cfg.base_url}/chat/completions"
    body = {
        "model": cfg.model,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_instruction},
            {"role": "user", "content": user_prompt},
        ],
    }

    async with httpx.AsyncClient(timeout=timeout_seconds) as client:
        try:
            resp = await client.post(
                url,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {cfg.api_key}",
                },
                json=body,
            )
            if resp.status_code == 429:
                raise ProviderError(
                    f"Fallback provider ({cfg.name}) rate-limited. Please retry shortly.",
                    429,
                    "RATE_LIMITED",
                    True,
                )
            if resp.status_code >= 400:
                raise ProviderError(
                    f"Fallback provider ({cfg.name}) returned HTTP {resp.status_code}.",
                    503,
                    "PROVIDER_UNAVAILABLE",
                    True,
                )
            data = resp.json()
            choices = data.get("choices") or []
            content = ((choices[0].get("message") or {}).get("content") or "") if choices else ""
            if not content.strip():
                raise ProviderError(
                    f"Fallback provider ({cfg.name}) returned an empty completion.",
                    502,
                    "INVALID_RESPONSE",
                    True,
                )
            return json.loads(_strip_json_fences(content)), f"{cfg.name}:{cfg.model}"
        except httpx.TimeoutException as exc:
            raise ProviderError(
                f"Fallback provider ({cfg.name}) timed out.", 504, "TIMEOUT", True
            ) from exc
        except json.JSONDecodeError as exc:
            raise ProviderError(
                f"Fallback provider ({cfg.name}) returned invalid JSON.", 502, "INVALID_RESPONSE", True
            ) from exc


async def generate_structured_json_with_fallback(
    cache_payload: Dict[str, Any],
    system_instruction: str,
    user_prompt: str,
    bypass_cache: bool = False,
) -> Tuple[Dict[str, Any], str, bool]:
    """
    Executes structured JSON generation with SHA-256 TTL caching, Gemini primary,
    and configurable OpenAI-compatible fallback. Never fabricates mock results.
    """
    cache_key = compute_payload_hash(cache_payload)
    if not bypass_cache:
        cached = _cache.get(cache_key)
        if cached is not None:
            return cached["data"], cached["providerUsed"], True

    errors = []

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if gemini_key and gemini_key != "MY_GEMINI_API_KEY":
        try:
            data, provider_used = await _call_gemini_json(system_instruction, user_prompt)
            _cache.set(cache_key, {"data": data, "providerUsed": provider_used})
            return data, provider_used, False
        except ProviderError as err:
            errors.append(err)

    fallback_cfg = resolve_fallback_config()
    if fallback_cfg is not None:
        try:
            data, provider_used = await _call_openai_compatible_json(
                fallback_cfg, system_instruction, user_prompt
            )
            _cache.set(cache_key, {"data": data, "providerUsed": provider_used})
            return data, provider_used, False
        except ProviderError as err:
            errors.append(err)

    if errors:
        raise errors[0]

    raise ProviderError(
        "No AI provider configured on FastAPI backend. Set GEMINI_API_KEY or a fallback key (GROQ_API_KEY / OPENAI_API_KEY / OPENROUTER_API_KEY).",
        503,
        "PROVIDER_UNAVAILABLE",
        False,
    )
