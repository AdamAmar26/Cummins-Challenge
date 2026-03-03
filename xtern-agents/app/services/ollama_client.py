import os
import time
import requests
from dotenv import load_dotenv

load_dotenv()

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "mistral")


class OllamaError(RuntimeError):
    pass


def generate(
    prompt: str,
    format_schema: dict | None = None,
    temperature: float = 0.0,
    num_predict: int = 512,
) -> str:
    """
    Calls the Ollama /api/generate endpoint.

    Args:
        prompt:        The full prompt string.
        format_schema: Optional JSON Schema dict.  When supplied, Ollama
                       constrains output to that schema (structured output).
                       Pass ``MyPydanticModel.model_json_schema()`` here.
        temperature:   Sampling temperature (0 = deterministic).
        num_predict:   Maximum tokens to generate.

    Returns:
        Raw text response from the model (JSON string when format_schema is set).
    """
    url = f"{OLLAMA_BASE_URL}/api/generate"
    payload: dict = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": temperature,
            "num_predict": num_predict,
        },
    }
    if format_schema is not None:
        payload["format"] = format_schema

    try:
        r = requests.post(url, json=payload, timeout=300)
        r.raise_for_status()
        data = r.json()
        return data.get("response", "").strip()
    except Exception as exc:
        raise OllamaError(f"Ollama call failed: {exc}") from exc


def is_ollama_ready(timeout: int = 5) -> bool:
    """Best-effort readiness probe for local Ollama daemon."""
    try:
        r = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=timeout)
        r.raise_for_status()
        return True
    except Exception:
        return False


def warmup_ollama(timeout: int = 45) -> tuple[bool, int]:
    """
    Warm up model execution path. Returns (ollama_ok, warmup_ms).
    This is intentionally tolerant for demo environments.
    """
    start = time.perf_counter()
    ok = False
    try:
        _ = generate(
            prompt="Return a compact JSON object with field ok=true.",
            format_schema={"type": "object", "properties": {"ok": {"type": "boolean"}}, "required": ["ok"]},
            temperature=0.0,
            num_predict=32,
        )
        ok = True
    except Exception:
        ok = False
    elapsed = int((time.perf_counter() - start) * 1000)
    # If generate failed quickly, still report readiness probe result.
    if not ok:
        ok = is_ollama_ready(timeout=max(1, min(timeout, 10)))
    return ok, elapsed
