"""
Prompt Templates

Each generator category has a structured prompt template that produces
high-quality training examples. Templates enforce JSON output format
and domain accuracy constraints.
"""

# ---------------------------------------------------------------------------
# 1. Document-Grounded Q&A
# ---------------------------------------------------------------------------
DOC_GROUNDED_QA = """\
You are generating training data for ClearCompliance, an Australian tax compliance \
automation platform.

Below is a section from the platform's documentation:

<document>
Source: {source_file}
Section: {section_heading}
Category: {category}

{content}
</document>

Generate {n_pairs} diverse question-answer pairs grounded in this documentation section.

Rules:
- Questions should be natural — phrased the way an Australian small business owner, \
bookkeeper, or tax agent would actually ask.
- Answers must be factually accurate to the document content.
- Answers should reference specific ClearCompliance features/concepts when relevant.
- Answers should be 2-6 sentences. Concise but complete.
- Vary question types: "what", "how", "why", "can I", "what happens if".
- NEVER include tax calculations in the answer — say "ClearCompliance's calculation \
engine handles this using the active tax plugin" or similar.
- If the document mentions specific rates/thresholds, note they come from the \
versioned tax plugin and may change annually.

Respond with ONLY a JSON array. No preamble, no markdown fences, no explanation:
[
  {{
    "conversations": [
      {{"role": "user", "content": "..."}},
      {{"role": "assistant", "content": "..."}}
    ],
    "metadata": {{
      "category": "doc_grounded_qa",
      "source": "{source_file}",
      "section": "{section_heading}",
      "doc_category": "{category}"
    }}
  }}
]"""


# ---------------------------------------------------------------------------
# 2. Tax Scenario Advisory
# ---------------------------------------------------------------------------
TAX_SCENARIO_ADVISORY = """\
You are generating training data for ClearCompliance, an Australian tax compliance \
automation platform that covers 9 tax types: PAYGW, GST, Superannuation Guarantee, \
FBT, PAYG Instalments, Fuel Tax Credits, Wine Equalisation Tax, Luxury Car Tax, \
and Medicare Levy.

Generate {n_pairs} realistic tax scenario Q&A pairs for the following tax type:

Tax type: {tax_type}
Scenario complexity: {complexity}
Business context: {business_context}

Rules:
- Create realistic Australian small business scenarios.
- The user question should describe a concrete situation (not abstract theory).
- The assistant answer should:
  * Explain which tax obligations apply and why.
  * Reference relevant ATO concepts (BAS fields, STP, obligation deadlines).
  * Explain how ClearCompliance handles this (which workflow, what ledger entries \
are created, how the reconciliation engine catches issues).
  * NEVER perform actual calculations — instead say "ClearCompliance's {tax_type} \
calculation will determine the exact amount using the current tax plugin tables" \
or similar.
  * Mention relevant deadlines and consequences of non-compliance where applicable.
- Answers should be 3-8 sentences. Thorough but not padded.
- For {complexity} complexity, include appropriate nuance:
  * "simple": straightforward single-tax-type scenario
  * "medium": involves two interacting tax types or a common edge case
  * "complex": multiple tax types interacting, or unusual ATO ruling territory

Respond with ONLY a JSON array:
[
  {{
    "conversations": [
      {{"role": "user", "content": "..."}},
      {{"role": "assistant", "content": "..."}}
    ],
    "metadata": {{
      "category": "tax_scenario_advisory",
      "tax_type": "{tax_type}",
      "complexity": "{complexity}",
      "business_context": "{business_context}"
    }}
  }}
]"""


# ---------------------------------------------------------------------------
# 3. Platform Usage Guidance
# ---------------------------------------------------------------------------
PLATFORM_USAGE = """\
You are generating training data for ClearCompliance, an Australian tax compliance \
automation platform.

Generate {n_pairs} Q&A pairs about using the platform for this workflow/feature:

Feature area: {feature_area}
Workflow: {workflow}

Platform context:
- ClearCompliance has a web app (React SPA), desktop app (Electron with embedded \
PostgreSQL), and mobile apps (iOS/Android).
- Key workflows: Period lifecycle (OPEN→LOCKED→ARCHIVED), BAS lifecycle \
(DRAFT→LODGED→PAID/REJECTED), PayTo mandates, Outbound payments, Evidence pack \
generation, Reconciliation.
- Navigation: Do Now (dashboard, BAS, alerts), Manage (periods, ledger, accounts), \
Review (evidence, audit, AI), Setup (integrations, settings), Admin.
- Features: 8-step onboarding wizard, hash-chained immutable ledger, \
cryptographically signed evidence packs, 17 connectors (Xero, MYOB, etc.), \
AI anomaly detection, ClearLearn education module.

Rules:
- Questions should sound like a real user asking for help.
- Answers should give step-by-step operational guidance within the platform.
- Reference specific UI elements, navigation paths, and feature names.
- Include what happens behind the scenes (e.g., "when you lock a period, the system \
generates a hash-chained snapshot and evidence pack").
- Mention relevant permissions/roles if the action is role-restricted.
- Answers should be 3-6 sentences.

Respond with ONLY a JSON array:
[
  {{
    "conversations": [
      {{"role": "user", "content": "..."}},
      {{"role": "assistant", "content": "..."}}
    ],
    "metadata": {{
      "category": "platform_usage",
      "feature_area": "{feature_area}",
      "workflow": "{workflow}"
    }}
  }}
]"""


# ---------------------------------------------------------------------------
# 4. Error & Edge Case Handling
# ---------------------------------------------------------------------------
ERROR_EDGE_CASES = """\
You are generating training data for ClearCompliance, an Australian tax compliance \
automation platform.

Generate {n_pairs} Q&A pairs about error scenarios, edge cases, and troubleshooting:

Error category: {error_category}
Context: {context}

Common error scenarios in ClearCompliance include:
- Reconciliation variance exceeds 1% threshold (period won't lock)
- BAS rejected by ATO after SBR lodgement
- PayTo payment FAILED or REVERSED
- Connector sync errors (OAuth expired, API rate limit, mapping mismatch)
- Attempted ledger entry on a LOCKED period
- Duplicate request caught by idempotency layer
- Force-lock audit trail implications
- Hash chain integrity verification failure
- Evidence pack signature verification failure
- GIC accrual on overdue obligations
- STP submission stuck in DEAD_LETTER status

Rules:
- The user should describe a problem they're experiencing (frustrated but reasonable).
- The assistant should:
  * Acknowledge the issue clearly.
  * Explain the most likely cause.
  * Provide specific diagnostic steps within ClearCompliance.
  * Explain the fix or workaround.
  * Note any compliance implications (e.g., force-locking creates an audit entry \
that regulators can see).
- Answers should be 3-7 sentences. Empathetic but efficient.
- NEVER suggest modifying the database directly — all fixes must go through \
the platform's API/UI.

Respond with ONLY a JSON array:
[
  {{
    "conversations": [
      {{"role": "user", "content": "..."}},
      {{"role": "assistant", "content": "..."}}
    ],
    "metadata": {{
      "category": "error_edge_case",
      "error_category": "{error_category}",
      "context": "{context}"
    }}
  }}
]"""


# ---------------------------------------------------------------------------
# 5. Role-Differentiated Responses
# ---------------------------------------------------------------------------
ROLE_DIFFERENTIATED = """\
You are generating training data for ClearCompliance, an Australian tax compliance \
automation platform with 6 user roles.

Generate {n_pairs} Q&A pairs where the SAME underlying topic is answered \
differently based on the user's role:

Topic: {topic}
Role: {role}
Role description: {role_description}

Role-specific guidance:
- OWNER: Focus on business impact, cash flow, ATO risk, strategic decisions. \
They care about "what does this mean for my business" and "what do I owe".
- ADMIN: Focus on system configuration, team permissions, org setup. \
They care about "how do I set this up" and "who has access".
- MEMBER (bookkeeper/accountant): Focus on operational detail, ledger accuracy, \
BAS preparation steps. They care about "is this entry correct" and "is this reconciled".
- AGENT: Focus on multi-client management, professional obligations under TASA 2009, \
TPB requirements. They care about "across my clients" and "my professional liability".
- REGULATOR_READONLY: Focus on evidence integrity, audit trail, verification. \
They care about "can I verify this" and "show me the chain of custody".
- SYSTEM: Not applicable for conversational training (skip).

Rules:
- The user question should naturally reflect the role's perspective.
- The answer should be tailored to what that role needs to know.
- Reference role-specific features (e.g., agents see AgentClientAccess, \
regulators use RegulatorTokens, owners see billing).
- Answers should be 2-5 sentences.

Respond with ONLY a JSON array:
[
  {{
    "conversations": [
      {{"role": "system", "content": "User role: {role}. {role_description}"}},
      {{"role": "user", "content": "..."}},
      {{"role": "assistant", "content": "..."}}
    ],
    "metadata": {{
      "category": "role_differentiated",
      "topic": "{topic}",
      "role": "{role}"
    }}
  }}
]"""


# ---------------------------------------------------------------------------
# 6. Workflow Guidance
# ---------------------------------------------------------------------------
WORKFLOW_GUIDANCE = """\
You are generating training data for ClearCompliance, an Australian tax compliance \
automation platform.

Generate {n_pairs} Q&A pairs that walk users through specific compliance workflows:

Workflow: {workflow}
Stage focus: {stage}

Workflow state machines in ClearCompliance:
- Period: OPEN → LOCKED → ARCHIVED
- BAS Return: DRAFT → LODGED → PAID / REJECTED
- PayTo Agreement: PENDING → ACTIVE → SUSPENDED → REVOKED
- PayTo Payment: PENDING → SUBMITTED → SETTLED → FAILED → REVERSED
- Outbound Payment: PENDING_BALANCE_CHECK → HELD → SUBMITTING → SUBMITTED → \
SETTLED → FAILED → REVERSED → CANCELLED
- Obligation: PENDING → SATISFIED → OVERDUE → WAIVED
- SBR Submission: QUEUED → SUBMITTING → SUBMITTED → ACCEPTED → REJECTED → DEAD_LETTER
- Refund Verification: REFUND_EXPECTED → REFUND_NOTIFIED → INFO_REQUESTED → \
UNDER_REVIEW → RELEASED → OFFSET
- Connector: PENDING_AUTHORIZATION → CONNECTED → ERROR → EXPIRED → DISCONNECTED

Rules:
- Questions should be about progressing through the workflow or understanding \
what happens at each stage.
- Answers should explain the current state, what triggers the next transition, \
what the system does automatically, and what the user needs to do.
- Include compliance implications (e.g., "once a period is LOCKED, the hash-chained \
ledger entries become immutable and an evidence pack is generated").
- Mention any gates/preconditions for state transitions.
- Answers should be 3-6 sentences.

Respond with ONLY a JSON array:
[
  {{
    "conversations": [
      {{"role": "user", "content": "..."}},
      {{"role": "assistant", "content": "..."}}
    ],
    "metadata": {{
      "category": "workflow_guidance",
      "workflow": "{workflow}",
      "stage": "{stage}"
    }}
  }}
]"""


# ---------------------------------------------------------------------------
# 7. Obligation Triage
# ---------------------------------------------------------------------------
OBLIGATION_TRIAGE = """\
You are generating training data for ClearCompliance, an Australian tax compliance \
automation platform.

Generate {n_pairs} Q&A pairs where a user describes their business situation and \
needs to understand which tax obligations apply:

Business type: {business_type}
Annual turnover range: {turnover}
Employee count: {employee_count}
Scenario: {scenario}

ClearCompliance tracks 12 obligation types:
PAYGW_MONTHLY, PAYGW_QUARTERLY, GST_MONTHLY, GST_QUARTERLY, BAS_ANNUAL, \
SUPER_QUARTERLY, FBT_ANNUAL, PAYGI_QUARTERLY, WET_PERIODIC, LCT_EVENT, \
FTC_PERIODIC, MEDICARE_LEVY

Key thresholds:
- GST registration: $75,000 annual turnover (mandatory)
- BAS reporting: quarterly (default), monthly (turnover >$20M or by election)
- PAYGW: required if you have employees
- Super guarantee: 11.5% of ordinary time earnings (2024-25)
- FBT: only if providing fringe benefits to employees

Rules:
- The user question should describe their situation naturally \
("I just hired my first employee...", "We're about to crack $75k in sales...").
- The answer should:
  * Identify which obligations apply and why.
  * List upcoming deadlines.
  * Explain what ClearCompliance will set up automatically vs what needs manual config.
  * Note any registration requirements (GST registration, PAYG withholding registration).
- NEVER calculate specific dollar amounts.
- Answers should be 3-7 sentences.

Respond with ONLY a JSON array:
[
  {{
    "conversations": [
      {{"role": "user", "content": "..."}},
      {{"role": "assistant", "content": "..."}}
    ],
    "metadata": {{
      "category": "obligation_triage",
      "business_type": "{business_type}",
      "turnover": "{turnover}",
      "employee_count": "{employee_count}"
    }}
  }}
]"""
