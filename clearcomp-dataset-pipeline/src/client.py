"""
Anthropic API Client Wrapper

Handles rate limiting, retries, JSON parsing, and error recovery
for synthetic data generation.
"""

import json
import time
import re
from typing import Any

import anthropic

from .config import ANTHROPIC_MODEL, MAX_TOKENS, TEMPERATURE, RATE_LIMIT_RPM, BATCH_DELAY_SEC


class GenerationClient:
    """Thin wrapper around the Anthropic client with rate limiting and retry."""

    def __init__(self, model: str = ANTHROPIC_MODEL, max_tokens: int = MAX_TOKENS):
        self.client = anthropic.Anthropic()  # Uses ANTHROPIC_API_KEY env var
        self.model = model
        self.max_tokens = max_tokens
        self._call_count = 0
        self._window_start = time.time()

    def _rate_limit(self):
        """Simple sliding-window rate limiter."""
        self._call_count += 1
        elapsed = time.time() - self._window_start
        if elapsed < 60 and self._call_count >= RATE_LIMIT_RPM:
            sleep_time = 60 - elapsed + 1
            print(f"  Rate limit: sleeping {sleep_time:.1f}s")
            time.sleep(sleep_time)
            self._call_count = 0
            self._window_start = time.time()
        elif elapsed >= 60:
            self._call_count = 1
            self._window_start = time.time()

    def generate(self, prompt: str, retries: int = 3) -> list[dict[str, Any]]:
        """
        Send a prompt, parse the JSON array response.
        Returns a list of conversation dicts.
        Retries on transient failures or malformed JSON.
        """
        for attempt in range(retries):
            try:
                self._rate_limit()

                response = self.client.messages.create(
                    model=self.model,
                    max_tokens=self.max_tokens,
                    temperature=TEMPERATURE,
                    messages=[{"role": "user", "content": prompt}],
                )

                raw_text = response.content[0].text.strip()
                parsed = self._parse_json_array(raw_text)

                if parsed:
                    time.sleep(BATCH_DELAY_SEC)
                    return parsed

                print(f"  Empty result on attempt {attempt + 1}, retrying...")

            except anthropic.RateLimitError:
                wait = 30 * (attempt + 1)
                print(f"  API rate limit hit, waiting {wait}s...")
                time.sleep(wait)

            except anthropic.APIError as e:
                print(f"  API error on attempt {attempt + 1}: {e}")
                if attempt < retries - 1:
                    time.sleep(5 * (attempt + 1))

            except Exception as e:
                print(f"  Unexpected error on attempt {attempt + 1}: {e}")
                if attempt < retries - 1:
                    time.sleep(3)

        print("  All retries exhausted, returning empty list")
        return []

    def _parse_json_array(self, text: str) -> list[dict[str, Any]]:
        """
        Robustly parse a JSON array from model output.
        Handles markdown fences, preamble text, and minor formatting issues.
        """
        # Strip markdown code fences
        text = re.sub(r"```json\s*", "", text)
        text = re.sub(r"```\s*$", "", text)
        text = text.strip()

        # Find the JSON array boundaries
        start = text.find("[")
        end = text.rfind("]")

        if start == -1 or end == -1 or end <= start:
            print(f"  Could not find JSON array in response (len={len(text)})")
            return []

        json_str = text[start:end + 1]

        try:
            parsed = json.loads(json_str)
            if isinstance(parsed, list):
                return parsed
            print(f"  Parsed JSON is not a list: {type(parsed)}")
            return []
        except json.JSONDecodeError as e:
            # Try to fix common issues
            # Trailing commas
            fixed = re.sub(r",\s*([}\]])", r"\1", json_str)
            try:
                parsed = json.loads(fixed)
                if isinstance(parsed, list):
                    return parsed
            except json.JSONDecodeError:
                pass

            print(f"  JSON parse error: {e}")
            # Log first 200 chars for debugging
            print(f"  Start of text: {json_str[:200]}...")
            return []
