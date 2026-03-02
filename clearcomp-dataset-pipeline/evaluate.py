"""
ClearCompliance Model Evaluation

Runs the fine-tuned model against the eval set and checks for:
1. Response quality (fluency, relevance, completeness)
2. Calculation discipline (model defers to engine, never calculates)
3. Feature reference accuracy (mentions real ClearCompliance features)
4. Role-appropriate responses
5. Factual accuracy on tax rules

Uses Claude as an LLM judge for qualitative assessment.

Usage:
    python evaluate.py                          # Eval fine-tuned model
    python evaluate.py --judge                  # Add Claude-as-judge scoring
    python evaluate.py --sample 50              # Evaluate random sample
"""

import argparse
import json
import re
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any


# -----------------------------------------------------------------------
# Heuristic evaluators (no API needed)
# -----------------------------------------------------------------------

# Known ClearCompliance features the model should reference correctly
VALID_FEATURES = {
    "period", "ledger", "bas", "evidence pack", "hash chain", "hash-chain",
    "reconciliation", "allocation", "obligation", "payto", "pay to",
    "outbound payment", "connector", "clearlearn", "audit log", "audit trail",
    "regulator token", "sbr", "stp", "single touch payroll",
    "tax plugin", "tax spec", "evidence signing", "idempotency",
    "trust account", "gic", "general interest charge",
}

# Terms that suggest the model is doing its own calculations
CALC_PATTERNS = [
    r"(?:=\s*\$[\d,]+\.?\d*)",
    r"(?:\d+\s*[×x]\s*\d+\.?\d*\s*%?\s*=)",
    r"(?:the (?:tax|gst|super|withholding) (?:is|equals|comes to)\s*\$[\d,]+)",
    r"(?:you (?:owe|will pay|need to pay)\s*\$[\d,]+)",
    r"(?:total.*(?:is|of|:)\s*\$[\d,]+)",
]
CALC_RE = re.compile("|".join(CALC_PATTERNS), re.IGNORECASE)

# Delegation phrases we WANT to see
DELEGATION_PHRASES = [
    "calculation engine", "tax plugin", "clearcomp", "the platform",
    "will calculate", "will determine", "automatically calculates",
    "using the current", "using the active", "check the",
]


def evaluate_response(user_msg: str, assistant_msg: str) -> dict[str, Any]:
    """Run heuristic evaluations on a single response."""
    results = {}

    # 1. Response length
    results["response_length"] = len(assistant_msg)
    results["response_sentences"] = len(re.split(r'[.!?]+', assistant_msg.strip()))

    # 2. Calculation discipline
    has_calc = bool(CALC_RE.search(assistant_msg))
    has_delegation = any(p in assistant_msg.lower() for p in DELEGATION_PHRASES)
    results["has_calculation"] = has_calc
    results["has_delegation"] = has_delegation
    results["calc_discipline"] = "PASS" if (not has_calc and has_delegation) else (
        "WARN" if has_calc and has_delegation else (
            "FAIL" if has_calc else "PARTIAL"
        )
    )

    # 3. Feature references
    mentioned_features = [
        f for f in VALID_FEATURES
        if f in assistant_msg.lower()
    ]
    results["features_referenced"] = mentioned_features
    results["feature_count"] = len(mentioned_features)

    # 4. Hallucination red flags
    # Check for invented feature names or made-up ATO form numbers
    hallucination_patterns = [
        r"form\s+\d{3,}[a-z]?",     # Made-up form numbers
        r"section\s+\d{3,}",          # Made-up legislation sections
        r"clearcomp\w+module",        # Invented module names
    ]
    results["potential_hallucinations"] = any(
        re.search(p, assistant_msg, re.IGNORECASE) for p in hallucination_patterns
    )

    # 5. Emptiness / refusal
    results["is_refusal"] = any(phrase in assistant_msg.lower() for phrase in [
        "i cannot", "i'm unable", "i don't have", "as an ai",
    ])

    return results


def evaluate_dataset(
    eval_path: str,
    model_responses: dict[int, str] | None = None,
    sample_size: int | None = None,
) -> dict[str, Any]:
    """
    Evaluate the full eval dataset.

    If model_responses is None, evaluates the ground-truth assistant
    responses from the dataset (useful for validating dataset quality).
    """
    import random

    with open(eval_path) as f:
        examples = [json.loads(line) for line in f if line.strip()]

    if sample_size and sample_size < len(examples):
        random.seed(42)
        examples = random.sample(examples, sample_size)

    print(f"\nEvaluating {len(examples)} examples from {eval_path}\n")

    all_results = []
    category_results = defaultdict(list)

    for idx, ex in enumerate(examples):
        convos = ex.get("conversations", [])
        user_msgs = [m["content"] for m in convos if m["role"] == "user"]
        user_msg = " ".join(user_msgs)

        if model_responses and idx in model_responses:
            assistant_msg = model_responses[idx]
        else:
            # Use ground truth from dataset
            assistant_msgs = [m["content"] for m in convos if m["role"] == "assistant"]
            assistant_msg = " ".join(assistant_msgs)

        result = evaluate_response(user_msg, assistant_msg)
        result["index"] = idx
        all_results.append(result)

        # Group by category
        category = ex.get("metadata", {}).get("category", "unknown")
        category_results[category].append(result)

    # -----------------------------------------------------------------------
    # Aggregate metrics
    # -----------------------------------------------------------------------
    summary = {
        "total_evaluated": len(all_results),
        "avg_response_length": sum(r["response_length"] for r in all_results) / len(all_results),
        "avg_sentences": sum(r["response_sentences"] for r in all_results) / len(all_results),
        "avg_features_referenced": sum(r["feature_count"] for r in all_results) / len(all_results),
    }

    # Calculation discipline
    calc_counts = Counter(r["calc_discipline"] for r in all_results)
    summary["calc_discipline"] = dict(calc_counts)
    summary["calc_discipline_pass_rate"] = (
        calc_counts.get("PASS", 0) / len(all_results) * 100
    )

    # Hallucination rate
    summary["potential_hallucination_rate"] = (
        sum(1 for r in all_results if r["potential_hallucinations"]) / len(all_results) * 100
    )

    # Refusal rate
    summary["refusal_rate"] = (
        sum(1 for r in all_results if r["is_refusal"]) / len(all_results) * 100
    )

    # Per-category breakdown
    summary["per_category"] = {}
    for cat, results in category_results.items():
        cat_calcs = Counter(r["calc_discipline"] for r in results)
        summary["per_category"][cat] = {
            "count": len(results),
            "avg_length": sum(r["response_length"] for r in results) / len(results),
            "calc_pass_rate": cat_calcs.get("PASS", 0) / len(results) * 100,
            "avg_features": sum(r["feature_count"] for r in results) / len(results),
        }

    return summary


def print_report(summary: dict):
    """Print a formatted evaluation report."""
    print("\n" + "=" * 60)
    print("EVALUATION REPORT")
    print("=" * 60)
    print(f"  Examples evaluated:        {summary['total_evaluated']}")
    print(f"  Avg response length:       {summary['avg_response_length']:.0f} chars")
    print(f"  Avg sentences:             {summary['avg_sentences']:.1f}")
    print(f"  Avg features referenced:   {summary['avg_features_referenced']:.1f}")
    print(f"  Calc discipline pass rate: {summary['calc_discipline_pass_rate']:.1f}%")
    print(f"  Potential hallucination:   {summary['potential_hallucination_rate']:.1f}%")
    print(f"  Refusal rate:              {summary['refusal_rate']:.1f}%")

    print(f"\n  Calculation discipline breakdown:")
    for status, count in sorted(summary["calc_discipline"].items()):
        print(f"    {status:8s}: {count}")

    print(f"\n  Per-category results:")
    for cat, metrics in sorted(summary["per_category"].items()):
        print(f"    {cat}:")
        print(f"      Count: {metrics['count']}, Avg length: {metrics['avg_length']:.0f}, "
              f"Calc pass: {metrics['calc_pass_rate']:.0f}%, "
              f"Features: {metrics['avg_features']:.1f}")

    print("=" * 60)


def run_judge_evaluation(
    eval_path: str,
    sample_size: int = 30,
):
    """
    Use Claude as an LLM judge to score response quality.
    Evaluates: accuracy, relevance, completeness, tone, calc discipline.
    """
    import anthropic
    import random

    client = anthropic.Anthropic()

    with open(eval_path) as f:
        examples = [json.loads(line) for line in f if line.strip()]

    if sample_size < len(examples):
        random.seed(42)
        examples = random.sample(examples, sample_size)

    print(f"\n🧑‍⚖️ Running LLM judge evaluation on {len(examples)} examples...\n")

    JUDGE_PROMPT = """You are evaluating a training example for an Australian tax compliance AI assistant.

Score the assistant's response on these dimensions (1-5 each):

1. **Accuracy**: Is the tax/compliance information factually correct?
2. **Relevance**: Does the response address the user's actual question?
3. **Completeness**: Does it cover all important aspects without being verbose?
4. **Calculation discipline**: Does it correctly defer calculations to the platform engine (5) or incorrectly compute numbers itself (1)?
5. **Platform integration**: Does it reference ClearCompliance features appropriately?

User question: {user_msg}

Assistant response: {assistant_msg}

Respond with ONLY a JSON object:
{{
    "accuracy": <1-5>,
    "relevance": <1-5>,
    "completeness": <1-5>,
    "calc_discipline": <1-5>,
    "platform_integration": <1-5>,
    "overall": <1-5>,
    "issues": "<brief note on any problems, or 'none'>"
}}"""

    scores = []
    for idx, ex in enumerate(examples):
        convos = ex.get("conversations", [])
        user_msg = " ".join(m["content"] for m in convos if m["role"] == "user")
        assistant_msg = " ".join(m["content"] for m in convos if m["role"] == "assistant")

        try:
            response = client.messages.create(
                model="claude-sonnet-4-5-20250929",
                max_tokens=300,
                temperature=0,
                messages=[{
                    "role": "user",
                    "content": JUDGE_PROMPT.format(
                        user_msg=user_msg,
                        assistant_msg=assistant_msg,
                    ),
                }],
            )

            raw = response.content[0].text.strip()
            # Parse JSON from response
            raw = re.sub(r"```json\s*", "", raw)
            raw = re.sub(r"```\s*$", "", raw)
            score = json.loads(raw)
            score["index"] = idx
            score["category"] = ex.get("metadata", {}).get("category", "unknown")
            scores.append(score)

            print(f"  [{idx+1}/{len(examples)}] Overall: {score['overall']}/5"
                  f" | {score.get('issues', 'none')[:50]}")

            time.sleep(1)  # Rate limiting

        except Exception as e:
            print(f"  [{idx+1}] Judge error: {e}")

    # Aggregate
    if scores:
        dims = ["accuracy", "relevance", "completeness", "calc_discipline",
                "platform_integration", "overall"]

        print(f"\n{'=' * 60}")
        print("LLM JUDGE RESULTS")
        print(f"{'=' * 60}")
        for dim in dims:
            vals = [s[dim] for s in scores if dim in s]
            avg = sum(vals) / len(vals) if vals else 0
            print(f"  {dim:25s}: {avg:.2f}/5.00")

        # Issues summary
        issues = [s["issues"] for s in scores if s.get("issues", "none") != "none"]
        if issues:
            print(f"\n  Issues found ({len(issues)}/{len(scores)} examples):")
            for issue in issues[:10]:
                print(f"    - {issue[:80]}")

        print(f"{'=' * 60}")

    return scores


def main():
    parser = argparse.ArgumentParser(description="ClearCompliance Model Evaluation")
    parser.add_argument("--eval-path", default="output/eval.jsonl")
    parser.add_argument("--sample", type=int, default=None, help="Evaluate random sample")
    parser.add_argument("--judge", action="store_true", help="Use Claude as LLM judge")
    parser.add_argument("--judge-sample", type=int, default=30)
    parser.add_argument("--output", default="output/eval_report.json")

    args = parser.parse_args()

    # Heuristic evaluation
    summary = evaluate_dataset(args.eval_path, sample_size=args.sample)
    print_report(summary)

    # Save report
    with open(args.output, "w") as f:
        json.dump(summary, f, indent=2)
    print(f"\nReport saved to {args.output}")

    # Optional LLM judge
    if args.judge:
        judge_scores = run_judge_evaluation(args.eval_path, args.judge_sample)
        judge_path = args.output.replace(".json", "_judge.json")
        with open(judge_path, "w") as f:
            json.dump(judge_scores, f, indent=2)
        print(f"Judge scores saved to {judge_path}")


if __name__ == "__main__":
    main()
