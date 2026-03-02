"""
Dataset Validator

Post-generation quality checks: structural validation, deduplication,
content quality heuristics, and distribution analysis.
"""

import hashlib
import json
import re
from collections import Counter
from dataclasses import dataclass
from typing import Any


@dataclass
class ValidationReport:
    """Summary of validation results."""
    total_input: int = 0
    total_output: int = 0
    removed_malformed: int = 0
    removed_too_short: int = 0
    removed_too_long: int = 0
    removed_duplicates: int = 0
    removed_no_assistant: int = 0
    removed_calculation_leak: int = 0
    category_distribution: dict[str, int] | None = None

    def print_report(self):
        print("\n" + "=" * 60)
        print("VALIDATION REPORT")
        print("=" * 60)
        print(f"  Input examples:           {self.total_input}")
        print(f"  Output examples:          {self.total_output}")
        print(f"  Removed — malformed:      {self.removed_malformed}")
        print(f"  Removed — too short:      {self.removed_too_short}")
        print(f"  Removed — too long:       {self.removed_too_long}")
        print(f"  Removed — duplicates:     {self.removed_duplicates}")
        print(f"  Removed — no assistant:   {self.removed_no_assistant}")
        print(f"  Removed — calc leak:      {self.removed_calculation_leak}")
        retention = (self.total_output / self.total_input * 100) if self.total_input else 0
        print(f"  Retention rate:           {retention:.1f}%")

        if self.category_distribution:
            print("\n  Category distribution:")
            for cat, count in sorted(self.category_distribution.items(), key=lambda x: -x[1]):
                pct = count / self.total_output * 100 if self.total_output else 0
                print(f"    {cat:30s} {count:5d} ({pct:5.1f}%)")
        print("=" * 60)


def _content_hash(example: dict) -> str:
    """Generate a hash for deduplication based on user message content."""
    convos = example.get("conversations", [])
    # Hash the user messages (not system prompt, which is the same for all)
    user_msgs = " ".join(
        m["content"] for m in convos if m.get("role") == "user"
    )
    return hashlib.sha256(user_msgs.encode()).hexdigest()


def _has_valid_structure(example: dict) -> bool:
    """Check that example has the expected conversation format."""
    convos = example.get("conversations")
    if not isinstance(convos, list) or len(convos) < 2:
        return False

    # Must have at least one user and one assistant message
    roles = [m.get("role") for m in convos]
    if "user" not in roles or "assistant" not in roles:
        return False

    # All messages must have content
    for msg in convos:
        if not isinstance(msg.get("content"), str) or not msg["content"].strip():
            return False

    return True


def _has_assistant_response(example: dict) -> bool:
    """Verify assistant response exists and is non-trivial."""
    convos = example.get("conversations", [])
    for msg in convos:
        if msg.get("role") == "assistant":
            content = msg.get("content", "").strip()
            return len(content) > 30  # At least a sentence
    return False


def _response_length_ok(
    example: dict,
    min_chars: int = 50,
    max_chars: int = 3000,
) -> tuple[bool, str]:
    """Check assistant response length."""
    convos = example.get("conversations", [])
    for msg in convos:
        if msg.get("role") == "assistant":
            length = len(msg["content"])
            if length < min_chars:
                return False, "too_short"
            if length > max_chars:
                return False, "too_long"
            return True, "ok"
    return False, "no_assistant"


# Patterns that suggest the model is doing calculations instead of deferring
_CALCULATION_LEAK_PATTERNS = [
    r"(?:=\s*\$[\d,]+\.?\d*)",                      # = $1,234.56
    r"(?:\d+\s*[×x]\s*\d+\.?\d*\s*%?\s*=)",         # 100 × 10% =
    r"(?:the (?:tax|gst|super|withholding) (?:is|equals|comes to|amounts to)\s*\$[\d,]+)", 
    r"(?:you (?:owe|will pay|need to pay|should remit)\s*\$[\d,]+)",
    r"(?:total (?:tax|gst|super|liability|obligation)\s*(?:is|of|:)\s*\$[\d,]+)",
]
_CALC_RE = re.compile("|".join(_CALCULATION_LEAK_PATTERNS), re.IGNORECASE)


def _has_calculation_leak(example: dict) -> bool:
    """
    Check if the assistant is doing calculations instead of deferring
    to the calculation engine. We want the model to say
    "ClearCompliance will calculate..." not "the GST is $1,234".
    """
    convos = example.get("conversations", [])
    for msg in convos:
        if msg.get("role") == "assistant":
            if _CALC_RE.search(msg["content"]):
                return True
    return False


def validate_dataset(
    examples: list[dict[str, Any]],
    deduplicate: bool = True,
    check_calc_leaks: bool = True,
    min_response_chars: int = 50,
    max_response_chars: int = 3000,
) -> tuple[list[dict[str, Any]], ValidationReport]:
    """
    Run all validation checks and return filtered dataset + report.
    """
    report = ValidationReport(total_input=len(examples))
    seen_hashes: set[str] = set()
    valid: list[dict] = []

    for ex in examples:
        # 1. Structural check
        if not _has_valid_structure(ex):
            report.removed_malformed += 1
            continue

        # 2. Assistant response exists
        if not _has_assistant_response(ex):
            report.removed_no_assistant += 1
            continue

        # 3. Length check
        length_ok, reason = _response_length_ok(ex, min_response_chars, max_response_chars)
        if not length_ok:
            if reason == "too_short":
                report.removed_too_short += 1
            elif reason == "too_long":
                report.removed_too_long += 1
            else:
                report.removed_no_assistant += 1
            continue

        # 4. Deduplication
        if deduplicate:
            h = _content_hash(ex)
            if h in seen_hashes:
                report.removed_duplicates += 1
                continue
            seen_hashes.add(h)

        # 5. Calculation leak check
        if check_calc_leaks and _has_calculation_leak(ex):
            report.removed_calculation_leak += 1
            continue

        valid.append(ex)

    # Category distribution
    cat_counts: dict[str, int] = Counter()
    for ex in valid:
        cat = ex.get("metadata", {}).get("category", "unknown")
        cat_counts[cat] += 1

    report.total_output = len(valid)
    report.category_distribution = dict(cat_counts)
    return valid, report


def audit_dataset_file(filepath: str):
    """Quick audit of a JSONL dataset file."""
    with open(filepath) as f:
        examples = [json.loads(line) for line in f if line.strip()]

    print(f"\nAuditing: {filepath}")
    print(f"  Total examples: {len(examples)}")

    # Response length stats
    lengths = []
    for ex in examples:
        for msg in ex.get("conversations", []):
            if msg.get("role") == "assistant":
                lengths.append(len(msg["content"]))

    if lengths:
        print(f"  Response lengths: min={min(lengths)}, avg={sum(lengths)//len(lengths)}, max={max(lengths)}")

    # Category distribution
    cats = Counter(ex.get("metadata", {}).get("category", "unknown") for ex in examples)
    print("  Categories:")
    for cat, count in cats.most_common():
        print(f"    {cat}: {count}")

    # Check for common issues
    empty_user = sum(1 for ex in examples for m in ex.get("conversations", [])
                     if m.get("role") == "user" and len(m.get("content", "").strip()) < 10)
    print(f"  Very short user messages (<10 chars): {empty_user}")

    calc_leaks = sum(1 for ex in examples if _has_calculation_leak(ex))
    print(f"  Potential calculation leaks: {calc_leaks}")
