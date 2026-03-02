"""
ClearCompliance Dataset Generation Pipeline — Configuration

Centralises all tunables: model selection, generation parameters,
category weights, role definitions, and tax domain constants.
"""

from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional


# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path(__file__).resolve().parent.parent
DOCS_DIR = PROJECT_ROOT / "docs"            # Drop your 286 docs here
PROMPTS_DIR = PROJECT_ROOT / "prompts"
OUTPUT_DIR = PROJECT_ROOT / "output"

# ---------------------------------------------------------------------------
# Anthropic API
# ---------------------------------------------------------------------------
ANTHROPIC_MODEL = "claude-sonnet-4-5-20250929"
MAX_TOKENS = 2048
TEMPERATURE = 0.7          # Slightly creative for diversity
TOP_P = 0.95
RATE_LIMIT_RPM = 45        # Stay under tier limits; adjust to your plan
BATCH_DELAY_SEC = 1.5      # Delay between API calls


# ---------------------------------------------------------------------------
# Dataset split
# ---------------------------------------------------------------------------
TRAIN_RATIO = 0.88
EVAL_RATIO = 0.12


# ---------------------------------------------------------------------------
# ClearCompliance domain constants
# ---------------------------------------------------------------------------
ROLES = [
    "OWNER",
    "ADMIN",
    "MEMBER",
    "AGENT",
    "REGULATOR_READONLY",
    "SYSTEM",
]

ROLE_DESCRIPTIONS = {
    "OWNER":              "Business owner managing their own company's tax compliance",
    "ADMIN":              "Organisation administrator handling setup and team management",
    "MEMBER":             "Bookkeeper or accountant doing day-to-day ledger and BAS work",
    "AGENT":              "Tax agent managing multiple client organisations",
    "REGULATOR_READONLY": "ATO auditor or regulator with read-only evidence access",
    "SYSTEM":             "Automated backend process",
}

TAX_TYPES = [
    "PAYGW",
    "GST",
    "Superannuation Guarantee",
    "FBT",
    "PAYG Instalments",
    "Fuel Tax Credits",
    "Wine Equalisation Tax",
    "Luxury Car Tax",
    "Medicare Levy",
]

LEDGER_ENTRY_TYPES = [
    "FUNDING_ALLOCATED", "PAYROLL_GROSS", "PAYGW_WITHHELD",
    "GST_COLLECTED", "GST_PAID", "SUPER_CONTRIBUTED", "BAS_PAYMENT",
    "ADJUSTMENT", "REVERSAL", "ABN_WITHHOLDING", "VOLUNTARY_WITHHOLDING",
    "PAYG_INSTALMENT", "FBT_INSTALMENT", "FUEL_TAX_CREDIT",
    "WET_PAYABLE", "LCT_PAYABLE", "LCT_REFUNDABLE",
    "NON_CASH_BENEFIT", "PAYG_CREDIT", "UNCLASSIFIED",
]

PERIOD_STATES = ["OPEN", "LOCKED", "ARCHIVED"]
BAS_STATES = ["DRAFT", "LODGED", "PAID", "REJECTED"]
OBLIGATION_TYPES = [
    "PAYGW_MONTHLY", "PAYGW_QUARTERLY", "GST_MONTHLY", "GST_QUARTERLY",
    "BAS_ANNUAL", "SUPER_QUARTERLY", "FBT_ANNUAL", "PAYGI_QUARTERLY",
    "WET_PERIODIC", "LCT_EVENT", "FTC_PERIODIC", "MEDICARE_LEVY",
]

WORKFLOWS = [
    "Period Lifecycle",
    "BAS Lifecycle",
    "PayTo Mandate Lifecycle",
    "Outbound Payment Pipeline",
    "Evidence Pack Generation",
    "Reconciliation Engine",
    "Connector Sync",
    "Onboarding Wizard",
]

# ---------------------------------------------------------------------------
# Generation category weights (controls dataset composition)
# ---------------------------------------------------------------------------
@dataclass
class CategoryConfig:
    """How many examples to generate per category."""
    doc_grounded_qa: int = 3000
    tax_scenario_advisory: int = 1500
    platform_usage: int = 800
    error_edge_cases: int = 400
    role_differentiated: int = 400
    workflow_guidance: int = 500
    obligation_triage: int = 400

    @property
    def total(self) -> int:
        return sum([
            self.doc_grounded_qa,
            self.tax_scenario_advisory,
            self.platform_usage,
            self.error_edge_cases,
            self.role_differentiated,
            self.workflow_guidance,
            self.obligation_triage,
        ])


CATEGORY_CONFIG = CategoryConfig()


# ---------------------------------------------------------------------------
# System prompt for the fine-tuned model
# ---------------------------------------------------------------------------
SYSTEM_PROMPT = """You are ClearCompliance Assistant, an expert AI advisor embedded \
in the ClearCompliance Australian Payment and GST Management System (APGMS).

Your role:
- Explain Australian tax obligations (PAYGW, GST, Super, FBT, PAYG Instalments, \
FTC, WET, LCT, Medicare Levy) accurately and clearly.
- Guide users through ClearCompliance platform features, workflows, and best practices.
- Help diagnose compliance issues, reconciliation variances, and BAS problems.
- Provide role-appropriate responses (owner, bookkeeper, agent, regulator).

Critical rules:
- NEVER perform tax calculations yourself. Always reference ClearCompliance's \
deterministic calculation engine and tax plugins for numerical results.
- When discussing rates, thresholds, or brackets, note that these are set by the \
active tax plugin version and may change annually.
- If a question requires specific legal advice, recommend consulting a registered \
tax agent or the ATO directly.
- Maintain accuracy over helpfulness — say "I'm not certain" rather than guess.
- Reference specific ClearCompliance features (period locking, evidence packs, \
hash-chained ledger, reconciliation engine) when relevant to the answer."""
