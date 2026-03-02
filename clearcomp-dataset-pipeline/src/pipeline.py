"""
ClearCompliance Dataset Generation Pipeline — Main Orchestrator

Coordinates all generators, validates output, splits into train/eval,
and writes final JSONL files.

Usage:
    python -m src.pipeline                    # Full pipeline
    python -m src.pipeline --category tax     # Single category
    python -m src.pipeline --dry-run          # Show plan without generating
    python -m src.pipeline --validate-only output/all_examples.jsonl
"""

import argparse
import json
import random
import sys
import time
from pathlib import Path

from .config import (
    DOCS_DIR, OUTPUT_DIR, CATEGORY_CONFIG, TRAIN_RATIO, SYSTEM_PROMPT,
)
from .client import GenerationClient
from .chunker import chunk_corpus
from .generators import (
    DocGroundedGenerator,
    TaxScenarioGenerator,
    PlatformUsageGenerator,
    ErrorEdgeCaseGenerator,
    RoleDifferentiatedGenerator,
    WorkflowGuidanceGenerator,
    ObligationTriageGenerator,
)
from .validator import validate_dataset, ValidationReport


def _write_jsonl(examples: list[dict], filepath: Path):
    """Write examples to JSONL, stripping metadata for training files."""
    filepath.parent.mkdir(parents=True, exist_ok=True)
    with open(filepath, "w") as f:
        for ex in examples:
            f.write(json.dumps(ex, ensure_ascii=False) + "\n")
    print(f"  Written {len(examples)} examples to {filepath}")


def _write_training_jsonl(examples: list[dict], filepath: Path):
    """
    Write training-format JSONL (conversations only, no metadata).
    This is the format consumed by fine-tuning tools.
    """
    filepath.parent.mkdir(parents=True, exist_ok=True)
    with open(filepath, "w") as f:
        for ex in examples:
            # Strip metadata for training — keep only conversations
            training_ex = {"conversations": ex["conversations"]}
            f.write(json.dumps(training_ex, ensure_ascii=False) + "\n")
    print(f"  Written {len(examples)} training examples to {filepath}")


def _split_dataset(
    examples: list[dict],
    train_ratio: float = TRAIN_RATIO,
    seed: int = 42,
) -> tuple[list[dict], list[dict]]:
    """Deterministic train/eval split."""
    shuffled = list(examples)
    random.seed(seed)
    random.shuffle(shuffled)
    split_idx = int(len(shuffled) * train_ratio)
    return shuffled[:split_idx], shuffled[split_idx:]


def show_plan():
    """Display the generation plan without executing."""
    cfg = CATEGORY_CONFIG
    print("\n" + "=" * 60)
    print("CLEARCOMP DATASET GENERATION PLAN")
    print("=" * 60)
    print(f"  Doc-Grounded Q&A:      {cfg.doc_grounded_qa:>6}")
    print(f"  Tax Scenario Advisory:  {cfg.tax_scenario_advisory:>6}")
    print(f"  Platform Usage:         {cfg.platform_usage:>6}")
    print(f"  Error / Edge Cases:     {cfg.error_edge_cases:>6}")
    print(f"  Role-Differentiated:    {cfg.role_differentiated:>6}")
    print(f"  Workflow Guidance:       {cfg.workflow_guidance:>6}")
    print(f"  Obligation Triage:      {cfg.obligation_triage:>6}")
    print(f"  {'─' * 40}")
    print(f"  TOTAL TARGET:           {cfg.total:>6}")
    print(f"\n  Train split: {TRAIN_RATIO:.0%}")
    print(f"  Eval split:  {1 - TRAIN_RATIO:.0%}")
    print(f"\n  Output directory: {OUTPUT_DIR}")

    # Estimate API calls and cost
    avg_pairs_per_call = 2.5  # Conservative estimate
    est_calls = cfg.total / avg_pairs_per_call
    # Claude Sonnet input ~$3/MTok, output ~$15/MTok; rough per-call estimate
    est_cost_usd = est_calls * 0.015  # ~$0.015 per call average
    print(f"\n  Estimated API calls: ~{est_calls:.0f}")
    print(f"  Estimated cost:      ~${est_cost_usd:.2f} USD")
    print(f"  Estimated time:      ~{est_calls * 2 / 60:.0f} minutes")
    print("=" * 60)


def run_pipeline(
    categories: list[str] | None = None,
    skip_docs: bool = False,
):
    """
    Execute the full generation pipeline.

    Args:
        categories: If set, only generate these categories.
                    Options: doc, tax, platform, error, role, workflow, triage
        skip_docs: If True, skip doc-grounded generation (useful if no docs dir).
    """
    cfg = CATEGORY_CONFIG
    client = GenerationClient()
    all_examples: list[dict] = []
    run_all = categories is None

    start_time = time.time()
    print("\n🚀 Starting ClearCompliance dataset generation...\n")

    # -----------------------------------------------------------------------
    # 1. Document-Grounded Q&A
    # -----------------------------------------------------------------------
    if (run_all or "doc" in categories) and not skip_docs:
        print("\n[1/7] Document-Grounded Q&A")
        print("-" * 40)
        try:
            chunks = chunk_corpus(DOCS_DIR)
            gen = DocGroundedGenerator(client, pairs_per_chunk=3)
            examples = gen.generate_batch(chunks, cfg.doc_grounded_qa)
            all_examples.extend(examples)
            print(f"  Generated {len(examples)} doc-grounded examples")
        except FileNotFoundError as e:
            print(f"  ⚠ Skipping doc-grounded: {e}")
            print(f"    Create {DOCS_DIR} and add your documentation files.")
    elif run_all and skip_docs:
        print("\n[1/7] Document-Grounded Q&A — SKIPPED (--skip-docs)")

    # -----------------------------------------------------------------------
    # 2. Tax Scenario Advisory
    # -----------------------------------------------------------------------
    if run_all or "tax" in categories:
        print("\n[2/7] Tax Scenario Advisory")
        print("-" * 40)
        gen = TaxScenarioGenerator(client, pairs_per_call=3)
        examples = gen.generate_batch(cfg.tax_scenario_advisory)
        all_examples.extend(examples)
        print(f"  Generated {len(examples)} tax scenario examples")

    # -----------------------------------------------------------------------
    # 3. Platform Usage Guidance
    # -----------------------------------------------------------------------
    if run_all or "platform" in categories:
        print("\n[3/7] Platform Usage Guidance")
        print("-" * 40)
        gen = PlatformUsageGenerator(client, pairs_per_call=3)
        examples = gen.generate_batch(cfg.platform_usage)
        all_examples.extend(examples)
        print(f"  Generated {len(examples)} platform usage examples")

    # -----------------------------------------------------------------------
    # 4. Error & Edge Cases
    # -----------------------------------------------------------------------
    if run_all or "error" in categories:
        print("\n[4/7] Error & Edge Cases")
        print("-" * 40)
        gen = ErrorEdgeCaseGenerator(client, pairs_per_call=2)
        examples = gen.generate_batch(cfg.error_edge_cases)
        all_examples.extend(examples)
        print(f"  Generated {len(examples)} error/edge case examples")

    # -----------------------------------------------------------------------
    # 5. Role-Differentiated
    # -----------------------------------------------------------------------
    if run_all or "role" in categories:
        print("\n[5/7] Role-Differentiated Responses")
        print("-" * 40)
        gen = RoleDifferentiatedGenerator(client, pairs_per_call=2)
        examples = gen.generate_batch(cfg.role_differentiated)
        all_examples.extend(examples)
        print(f"  Generated {len(examples)} role-differentiated examples")

    # -----------------------------------------------------------------------
    # 6. Workflow Guidance
    # -----------------------------------------------------------------------
    if run_all or "workflow" in categories:
        print("\n[6/7] Workflow Guidance")
        print("-" * 40)
        gen = WorkflowGuidanceGenerator(client, pairs_per_call=2)
        examples = gen.generate_batch(cfg.workflow_guidance)
        all_examples.extend(examples)
        print(f"  Generated {len(examples)} workflow guidance examples")

    # -----------------------------------------------------------------------
    # 7. Obligation Triage
    # -----------------------------------------------------------------------
    if run_all or "triage" in categories:
        print("\n[7/7] Obligation Triage")
        print("-" * 40)
        gen = ObligationTriageGenerator(client, pairs_per_call=2)
        examples = gen.generate_batch(cfg.obligation_triage)
        all_examples.extend(examples)
        print(f"  Generated {len(examples)} obligation triage examples")

    # -----------------------------------------------------------------------
    # Validation
    # -----------------------------------------------------------------------
    print("\n\nValidating dataset...")
    validated, report = validate_dataset(all_examples)
    report.print_report()

    # -----------------------------------------------------------------------
    # Write outputs
    # -----------------------------------------------------------------------
    print("\nWriting output files...")

    # Full dataset with metadata (for analysis)
    _write_jsonl(validated, OUTPUT_DIR / "all_examples_with_metadata.jsonl")

    # Train/eval split (training format — no metadata)
    train, eval_set = _split_dataset(validated)
    _write_training_jsonl(train, OUTPUT_DIR / "train.jsonl")
    _write_training_jsonl(eval_set, OUTPUT_DIR / "eval.jsonl")

    # System prompt reference
    (OUTPUT_DIR / "system_prompt.txt").write_text(SYSTEM_PROMPT)
    print(f"  Written system prompt to {OUTPUT_DIR / 'system_prompt.txt'}")

    # Summary
    elapsed = time.time() - start_time
    print(f"\n✅ Pipeline complete in {elapsed / 60:.1f} minutes")
    print(f"   Train: {len(train)} examples")
    print(f"   Eval:  {len(eval_set)} examples")
    print(f"   Total: {len(validated)} examples")
    print(f"   Output: {OUTPUT_DIR}/")


def validate_only(filepath: str):
    """Validate an existing JSONL file."""
    from .validator import audit_dataset_file
    audit_dataset_file(filepath)

    with open(filepath) as f:
        examples = [json.loads(line) for line in f if line.strip()]

    validated, report = validate_dataset(examples)
    report.print_report()

    # Write cleaned version
    clean_path = filepath.replace(".jsonl", "_validated.jsonl")
    _write_jsonl(validated, Path(clean_path))


def main():
    parser = argparse.ArgumentParser(
        description="ClearCompliance Dataset Generation Pipeline"
    )
    parser.add_argument(
        "--category",
        nargs="+",
        choices=["doc", "tax", "platform", "error", "role", "workflow", "triage"],
        help="Generate only specific categories",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Show generation plan without executing",
    )
    parser.add_argument(
        "--skip-docs",
        action="store_true",
        help="Skip document-grounded generation",
    )
    parser.add_argument(
        "--validate-only",
        type=str,
        help="Validate an existing JSONL file",
    )

    args = parser.parse_args()

    if args.dry_run:
        show_plan()
        return

    if args.validate_only:
        validate_only(args.validate_only)
        return

    run_pipeline(
        categories=args.category,
        skip_docs=args.skip_docs,
    )


if __name__ == "__main__":
    main()
