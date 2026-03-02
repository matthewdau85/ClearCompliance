"""
Dataset Generators

Each generator produces training examples for a specific category.
They compose prompts from templates, call the API, and yield validated examples.
"""

import random
from typing import Any, Iterator

from .client import GenerationClient
from .chunker import DocChunk
from .config import (
    TAX_TYPES, ROLES, ROLE_DESCRIPTIONS, WORKFLOWS,
    LEDGER_ENTRY_TYPES, PERIOD_STATES, BAS_STATES,
    OBLIGATION_TYPES, SYSTEM_PROMPT,
)
from . import prompts


# ---------------------------------------------------------------------------
# Shared utilities
# ---------------------------------------------------------------------------

def _inject_system_prompt(examples: list[dict], force: bool = False) -> list[dict]:
    """
    Ensure each example has the ClearCompliance system prompt.
    Skip if a system message already exists (e.g., role-differentiated).
    """
    for ex in examples:
        convos = ex.get("conversations", [])
        if convos and convos[0].get("role") != "system":
            convos.insert(0, {"role": "system", "content": SYSTEM_PROMPT})
        elif force and convos:
            convos[0] = {"role": "system", "content": SYSTEM_PROMPT}
    return examples


def _attach_metadata(examples: list[dict], extra: dict) -> list[dict]:
    """Merge extra metadata into each example."""
    for ex in examples:
        meta = ex.get("metadata", {})
        meta.update(extra)
        ex["metadata"] = meta
    return examples


# ---------------------------------------------------------------------------
# 1. Document-Grounded Q&A Generator
# ---------------------------------------------------------------------------

class DocGroundedGenerator:
    """Generates Q&A pairs grounded in documentation chunks."""

    def __init__(self, client: GenerationClient, pairs_per_chunk: int = 3):
        self.client = client
        self.pairs_per_chunk = pairs_per_chunk

    def generate_from_chunk(self, chunk: DocChunk) -> list[dict]:
        prompt = prompts.DOC_GROUNDED_QA.format(
            source_file=chunk.source_file,
            section_heading=chunk.section_heading,
            category=chunk.category,
            content=chunk.content,
            n_pairs=self.pairs_per_chunk,
        )
        examples = self.client.generate(prompt)
        examples = _inject_system_prompt(examples)
        return examples

    def generate_batch(
        self,
        chunks: list[DocChunk],
        target_count: int,
    ) -> list[dict]:
        """Generate up to target_count examples from a list of chunks."""
        results = []
        # Shuffle chunks for diversity
        shuffled = list(chunks)
        random.shuffle(shuffled)

        for chunk in shuffled:
            if len(results) >= target_count:
                break

            print(f"  DocQA: {chunk.context_label} ({len(results)}/{target_count})")
            batch = self.generate_from_chunk(chunk)
            results.extend(batch)

        return results[:target_count]


# ---------------------------------------------------------------------------
# 2. Tax Scenario Advisory Generator
# ---------------------------------------------------------------------------

BUSINESS_CONTEXTS = [
    "sole trader (tradesperson)",
    "small retail shop with 3 employees",
    "freelance IT consultant",
    "café owner with casual staff",
    "online e-commerce business",
    "property management company",
    "transport/logistics business",
    "medical practice",
    "construction subcontractor",
    "farming/agricultural business",
    "wine producer and retailer",
    "car dealership",
    "accounting firm (BAS agent)",
    "not-for-profit organisation",
    "startup tech company with ESOP",
]

COMPLEXITIES = ["simple", "medium", "complex"]


class TaxScenarioGenerator:
    """Generates tax scenario advisory examples."""

    def __init__(self, client: GenerationClient, pairs_per_call: int = 3):
        self.client = client
        self.pairs_per_call = pairs_per_call

    def generate_batch(self, target_count: int) -> list[dict]:
        results = []
        combos = [
            (tax, complexity, biz)
            for tax in TAX_TYPES
            for complexity in COMPLEXITIES
            for biz in BUSINESS_CONTEXTS
        ]
        random.shuffle(combos)

        for tax_type, complexity, business in combos:
            if len(results) >= target_count:
                break

            print(f"  TaxScenario: {tax_type}/{complexity}/{business[:30]} ({len(results)}/{target_count})")
            prompt = prompts.TAX_SCENARIO_ADVISORY.format(
                tax_type=tax_type,
                complexity=complexity,
                business_context=business,
                n_pairs=self.pairs_per_call,
            )
            batch = self.client.generate(prompt)
            batch = _inject_system_prompt(batch)
            results.extend(batch)

        return results[:target_count]


# ---------------------------------------------------------------------------
# 3. Platform Usage Generator
# ---------------------------------------------------------------------------

FEATURE_AREAS = [
    ("Periods", "Period Lifecycle"),
    ("BAS", "BAS Lifecycle"),
    ("Ledger", "Posting and querying ledger entries"),
    ("Reconciliation", "Reconciliation Engine"),
    ("Evidence", "Evidence Pack Generation"),
    ("PayTo", "PayTo Mandate Lifecycle"),
    ("Payments", "Outbound Payment Pipeline"),
    ("Connectors", "Connector Sync"),
    ("Onboarding", "8-step startup wizard"),
    ("Accounts", "Chart of accounts setup"),
    ("Allocations", "Tax allocation calculation"),
    ("Obligations", "Obligation tracking and GIC"),
    ("AI Features", "Anomaly detection and forecasting"),
    ("ClearLearn", "Education courses and certificates"),
    ("Team Management", "Inviting users and managing roles"),
    ("Desktop App", "Electron app with embedded PostgreSQL"),
    ("Mobile App", "iOS/Android Capacitor app"),
    ("Regulator Access", "Regulator tokens and read-only portal"),
    ("Search", "Global and natural language search"),
    ("Audit Log", "Hash-chained audit trail queries"),
]


class PlatformUsageGenerator:
    """Generates platform usage guidance examples."""

    def __init__(self, client: GenerationClient, pairs_per_call: int = 3):
        self.client = client
        self.pairs_per_call = pairs_per_call

    def generate_batch(self, target_count: int) -> list[dict]:
        results = []
        features = list(FEATURE_AREAS) * (target_count // len(FEATURE_AREAS) + 1)
        random.shuffle(features)

        for feature_area, workflow in features:
            if len(results) >= target_count:
                break

            print(f"  Platform: {feature_area} ({len(results)}/{target_count})")
            prompt = prompts.PLATFORM_USAGE.format(
                feature_area=feature_area,
                workflow=workflow,
                n_pairs=self.pairs_per_call,
            )
            batch = self.client.generate(prompt)
            batch = _inject_system_prompt(batch)
            results.extend(batch)

        return results[:target_count]


# ---------------------------------------------------------------------------
# 4. Error & Edge Case Generator
# ---------------------------------------------------------------------------

ERROR_SCENARIOS = [
    ("reconciliation_variance", "Period reconciliation variance exceeds 1% threshold"),
    ("bas_rejected", "BAS rejected by ATO after SBR submission"),
    ("payto_failed", "PayTo payment failed or reversed"),
    ("connector_error", "Connector sync failure — OAuth expired or rate limited"),
    ("locked_period_entry", "Attempted to post a ledger entry on a LOCKED period"),
    ("idempotency_duplicate", "Request rejected as duplicate by idempotency layer"),
    ("force_lock_implications", "Force-locked a period with unresolved variance"),
    ("hash_chain_break", "Hash chain integrity verification failed"),
    ("evidence_signature_invalid", "Evidence pack signature verification failed"),
    ("gic_accrual", "GIC accruing on overdue obligations"),
    ("stp_dead_letter", "STP submission stuck in DEAD_LETTER status"),
    ("outbound_payment_failed", "Outbound payment to ATO failed — insufficient trust balance"),
    ("mfa_lockout", "User locked out after 5 failed MFA attempts"),
    ("connector_mapping_mismatch", "Xero account mapping doesn't match internal chart"),
    ("super_deadline_missed", "Super guarantee payment deadline missed — SGC applies"),
    ("bas_field_override_conflict", "Manual BAS override conflicts with ledger totals"),
]


class ErrorEdgeCaseGenerator:
    """Generates error and edge case troubleshooting examples."""

    def __init__(self, client: GenerationClient, pairs_per_call: int = 2):
        self.client = client
        self.pairs_per_call = pairs_per_call

    def generate_batch(self, target_count: int) -> list[dict]:
        results = []
        scenarios = list(ERROR_SCENARIOS) * (target_count // len(ERROR_SCENARIOS) + 1)
        random.shuffle(scenarios)

        for error_cat, context in scenarios:
            if len(results) >= target_count:
                break

            print(f"  Error: {error_cat} ({len(results)}/{target_count})")
            prompt = prompts.ERROR_EDGE_CASES.format(
                error_category=error_cat,
                context=context,
                n_pairs=self.pairs_per_call,
            )
            batch = self.client.generate(prompt)
            batch = _inject_system_prompt(batch)
            results.extend(batch)

        return results[:target_count]


# ---------------------------------------------------------------------------
# 5. Role-Differentiated Generator
# ---------------------------------------------------------------------------

ROLE_TOPICS = [
    "BAS lodgement deadline approaching",
    "reconciliation variance on PAYGW account",
    "setting up a new PayTo agreement",
    "reviewing evidence packs for a quarter",
    "understanding a GIC charge on overdue super",
    "onboarding a new employee for STP",
    "connecting Xero to ClearCompliance",
    "interpreting an AI anomaly alert",
    "period lock failure",
    "ATO refund verification status",
    "hash chain integrity of ledger entries",
    "managing multi-org access as a tax agent",
    "force-locking a period with variance",
    "BAS field manual overrides",
    "outbound payment routing to ATO",
]

ACTIVE_ROLES = [r for r in ROLES if r != "SYSTEM"]  # Exclude SYSTEM


class RoleDifferentiatedGenerator:
    """Generates role-aware response examples."""

    def __init__(self, client: GenerationClient, pairs_per_call: int = 2):
        self.client = client
        self.pairs_per_call = pairs_per_call

    def generate_batch(self, target_count: int) -> list[dict]:
        results = []
        combos = [
            (topic, role)
            for topic in ROLE_TOPICS
            for role in ACTIVE_ROLES
        ]
        random.shuffle(combos)

        for topic, role in combos:
            if len(results) >= target_count:
                break

            print(f"  Role: {role}/{topic[:40]} ({len(results)}/{target_count})")
            prompt = prompts.ROLE_DIFFERENTIATED.format(
                topic=topic,
                role=role,
                role_description=ROLE_DESCRIPTIONS[role],
                n_pairs=self.pairs_per_call,
            )
            batch = self.client.generate(prompt)
            # Don't inject system prompt — these have role-specific system messages
            # But prepend a base instruction
            for ex in batch:
                convos = ex.get("conversations", [])
                if convos and convos[0].get("role") == "system":
                    # Prepend the main system prompt, keep role context
                    role_msg = convos[0]["content"]
                    convos[0]["content"] = f"{SYSTEM_PROMPT}\n\n{role_msg}"
            results.extend(batch)

        return results[:target_count]


# ---------------------------------------------------------------------------
# 6. Workflow Guidance Generator
# ---------------------------------------------------------------------------

WORKFLOW_STAGES = {
    "Period Lifecycle": ["OPEN", "locking preconditions", "LOCKED", "ARCHIVED", "reopening"],
    "BAS Lifecycle": ["DRAFT preparation", "field auto-population", "manual overrides", "LODGED via SBR", "PAID", "REJECTED handling"],
    "PayTo Mandate Lifecycle": ["PENDING creation", "ACTIVE after authorisation", "payment submission", "SUSPENDED", "REVOKED"],
    "Outbound Payment Pipeline": ["PENDING_BALANCE_CHECK", "HELD", "routing selection", "SUBMITTED", "SETTLED", "FAILED retry"],
    "Evidence Pack Generation": ["entry collection", "snapshot creation", "hash chaining", "manifest generation", "ED25519 signing", "CLI verification"],
    "Reconciliation Engine": ["expected allocation calculation", "actual balance comparison", "variance flagging", "lock gate", "force lock"],
    "SBR Submission": ["QUEUED", "SUBMITTING", "SUBMITTED", "ACCEPTED", "REJECTED", "DEAD_LETTER"],
    "Connector Sync": ["PENDING_AUTHORIZATION", "OAuth flow", "CONNECTED", "sync execution", "ERROR recovery", "re-authorisation"],
}


class WorkflowGuidanceGenerator:
    """Generates workflow walkthrough examples."""

    def __init__(self, client: GenerationClient, pairs_per_call: int = 2):
        self.client = client
        self.pairs_per_call = pairs_per_call

    def generate_batch(self, target_count: int) -> list[dict]:
        results = []
        combos = [
            (workflow, stage)
            for workflow, stages in WORKFLOW_STAGES.items()
            for stage in stages
        ]
        random.shuffle(combos)

        for workflow, stage in combos:
            if len(results) >= target_count:
                break

            print(f"  Workflow: {workflow}/{stage} ({len(results)}/{target_count})")
            prompt = prompts.WORKFLOW_GUIDANCE.format(
                workflow=workflow,
                stage=stage,
                n_pairs=self.pairs_per_call,
            )
            batch = self.client.generate(prompt)
            batch = _inject_system_prompt(batch)
            results.extend(batch)

        return results[:target_count]


# ---------------------------------------------------------------------------
# 7. Obligation Triage Generator
# ---------------------------------------------------------------------------

BUSINESS_PROFILES = [
    ("sole trader", "$30,000-$60,000", "0"),
    ("sole trader", "$75,000-$150,000", "0"),
    ("partnership", "$100,000-$300,000", "1-3"),
    ("Pty Ltd company", "$200,000-$500,000", "3-10"),
    ("Pty Ltd company", "$500,000-$2,000,000", "10-30"),
    ("Pty Ltd company", "$2,000,000-$10,000,000", "30-100"),
    ("trust", "$100,000-$500,000", "1-5"),
    ("not-for-profit", "$50,000-$200,000", "2-8"),
]

TRIAGE_SCENARIOS = [
    "just started the business and trying to understand initial obligations",
    "about to cross the GST registration threshold",
    "hiring their first employee",
    "providing a company car to a director",
    "importing goods from overseas",
    "selling wine wholesale and retail",
    "missed the quarterly super deadline",
    "receiving PAYG instalment notices from ATO",
    "considering voluntary GST registration below threshold",
    "transitioning from sole trader to Pty Ltd",
    "taking on a large one-off contract that changes their turnover bracket",
    "selling a luxury vehicle from their fleet",
    "providing employee meals and entertainment",
    "buying fuel for a transport fleet",
]


class ObligationTriageGenerator:
    """Generates obligation triage advisory examples."""

    def __init__(self, client: GenerationClient, pairs_per_call: int = 2):
        self.client = client
        self.pairs_per_call = pairs_per_call

    def generate_batch(self, target_count: int) -> list[dict]:
        results = []
        combos = [
            (biz_type, turnover, employees, scenario)
            for (biz_type, turnover, employees) in BUSINESS_PROFILES
            for scenario in TRIAGE_SCENARIOS
        ]
        random.shuffle(combos)

        for biz_type, turnover, employees, scenario in combos:
            if len(results) >= target_count:
                break

            print(f"  Triage: {biz_type}/{scenario[:35]} ({len(results)}/{target_count})")
            prompt = prompts.OBLIGATION_TRIAGE.format(
                business_type=biz_type,
                turnover=turnover,
                employee_count=employees,
                scenario=scenario,
                n_pairs=self.pairs_per_call,
            )
            batch = self.client.generate(prompt)
            batch = _inject_system_prompt(batch)
            results.extend(batch)

        return results[:target_count]
