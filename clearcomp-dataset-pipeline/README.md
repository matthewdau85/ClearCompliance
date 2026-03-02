# ClearCompliance Dataset Generation & Training Pipeline

End-to-end pipeline for creating a specialised LLM fine-tuned for Australian tax compliance advisory, built specifically for the ClearCompliance APGMS platform.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                  GENERATE                           │
│                                                     │
│  286 docs ──► Chunker ──► Doc-Grounded Q&A ──┐     │
│                                               │     │
│  9 tax types × scenarios ──► Tax Advisory ───┤     │
│                                               │     │
│  50+ pages × workflows ──► Platform Usage ───┤     │
│                                               ├──►  │
│  16 error scenarios ──► Error/Edge Cases ────┤     │
│                                               │     │
│  5 roles × 15 topics ──► Role-Aware ─────────┤     │
│                                               │     │
│  8 workflows × stages ──► Workflow Guide ────┤     │
│                                               │     │
│  8 biz profiles × scenarios ──► Triage ──────┘     │
│                                                     │
├─────────────────────────────────────────────────────┤
│                  VALIDATE                           │
│                                                     │
│  Structure check → Length check → Dedup →            │
│  Calculation leak detection → Train/eval split       │
│                                                     │
├─────────────────────────────────────────────────────┤
│                  TRAIN                              │
│                                                     │
│  Base model (Llama 3.1 8B) + LoRA adapters          │
│  Unsloth for 2x speed, QLoRA 4-bit                  │
│  Export: HF model, merged, or GGUF for Ollama       │
│                                                     │
├─────────────────────────────────────────────────────┤
│                  EVALUATE                           │
│                                                     │
│  Heuristic checks (calc discipline, features,       │
│  hallucination, length) + Claude-as-judge scoring    │
└─────────────────────────────────────────────────────┘
```

## Design Principle

**The LLM is the communication layer, not the calculation engine.**

ClearCompliance has a deterministic tax calculation engine with versioned plugins, hash-chained ledgers, and 2,853 tests. The fine-tuned model's job is to explain, advise, triage, and guide — never to calculate. Every training example enforces this boundary: the assistant references the platform's calculation engine rather than computing tax amounts.

## Quick Start

### 1. Install dependencies

```bash
pip install anthropic
```

### 2. Set up your API key

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
```

### 3. (Optional) Add your documentation

Drop your 286 docs into the `docs/` directory. The chunker supports `.md`, `.txt`, `.rst`, and `.html`. If you skip this step, the pipeline will generate all categories except doc-grounded Q&A.

### 4. Preview the plan

```bash
python -m src.pipeline --dry-run
```

Output:
```
CLEARCOMP DATASET GENERATION PLAN
══════════════════════════════════
  Doc-Grounded Q&A:        3000
  Tax Scenario Advisory:    1500
  Platform Usage:            800
  Error / Edge Cases:        400
  Role-Differentiated:       400
  Workflow Guidance:          500
  Obligation Triage:         400
  ────────────────────────────
  TOTAL TARGET:             7000

  Estimated API calls: ~2800
  Estimated cost:      ~$42.00 USD
  Estimated time:      ~93 minutes
```

### 5. Generate the dataset

```bash
# Full pipeline
python -m src.pipeline

# Single category (for testing)
python -m src.pipeline --category tax

# Skip docs if you don't have the corpus yet
python -m src.pipeline --skip-docs
```

### 6. Review the output

```
output/
├── all_examples_with_metadata.jsonl  # Full dataset with provenance
├── train.jsonl                       # Training split (88%)
├── eval.jsonl                        # Evaluation split (12%)
└── system_prompt.txt                 # System prompt for the model
```

### 7. Evaluate dataset quality

```bash
# Heuristic checks
python evaluate.py

# With Claude-as-judge scoring (costs ~$1 for 30 samples)
python evaluate.py --judge

# Custom sample size
python evaluate.py --sample 100 --judge --judge-sample 50
```

### 8. Fine-tune the model

```bash
# Install training dependencies
pip install "unsloth[colab-new]"  # Or: pip install transformers peft trl datasets accelerate bitsandbytes

# Train with defaults (Llama 3.1 8B, LoRA rank 64, 3 epochs)
python train.py

# Custom configuration
python train.py \
  --base-model unsloth/Meta-Llama-3.1-8B-Instruct-bnb-4bit \
  --epochs 5 \
  --lr 1e-4 \
  --lora-rank 128 \
  --lora-alpha 256

# Export for Ollama (local deployment)
python train.py --export-gguf q4_k_m

# Export merged model (for HuggingFace deployment)
python train.py --export-merged
```

### 9. Deploy locally with Ollama

```bash
# After GGUF export
cd output/model-gguf/

# Create Modelfile
cat > Modelfile << 'EOF'
FROM ./unsloth.Q4_K_M.gguf
SYSTEM """You are ClearCompliance Assistant..."""
PARAMETER temperature 0.3
PARAMETER top_p 0.9
PARAMETER num_ctx 4096
EOF

# Create and run
ollama create clearcomp -f Modelfile
ollama run clearcomp
```

## Dataset Categories

| Category | Target | What It Covers |
|---|---|---|
| **Doc-Grounded Q&A** | 3,000 | Questions answerable from your 286-doc corpus |
| **Tax Scenario Advisory** | 1,500 | Concrete business scenarios across 9 tax types × 3 complexity levels |
| **Platform Usage** | 800 | How to use ClearCompliance features and workflows |
| **Error / Edge Cases** | 400 | Troubleshooting 16 common error scenarios |
| **Role-Differentiated** | 400 | Same topic answered differently for 5 user roles |
| **Workflow Guidance** | 500 | Walking through 8 state machines step by step |
| **Obligation Triage** | 400 | Business situation → which obligations apply |

## Validation Checks

The validator catches:

- **Malformed structure** — missing roles, empty content
- **Too short / too long** — responses outside 50–3,000 char range
- **Duplicates** — SHA-256 dedup on user message content
- **Calculation leaks** — regex patterns for `= $1,234` or `you owe $X`
- **Missing assistant** — examples without a proper response

## Customisation

### Adjust category weights

Edit `src/config.py`:

```python
CATEGORY_CONFIG = CategoryConfig(
    doc_grounded_qa=5000,      # More if you have a large doc corpus
    tax_scenario_advisory=2000, # More for deeper tax coverage
    platform_usage=500,         # Less if your UI is intuitive
    # ...
)
```

### Add custom scenarios

Extend the lists in `src/generators.py`:

```python
# Add new business contexts for tax scenarios
BUSINESS_CONTEXTS.append("veterinary clinic with mobile services")

# Add new error scenarios
ERROR_SCENARIOS.append(
    ("custom_error", "Your specific edge case description")
)
```

### Change the base model

For the training script, any instruction-tuned model works:

```bash
# Mistral 7B (good multilingual, slightly smaller)
python train.py --base-model unsloth/mistral-7b-instruct-v0.3-bnb-4bit

# Qwen 2.5 7B (strong reasoning)
python train.py --base-model unsloth/Qwen2.5-7B-Instruct-bnb-4bit

# Llama 3.1 70B (if you have the GPU — needs ~48GB VRAM)
python train.py --base-model unsloth/Meta-Llama-3.1-70B-Instruct-bnb-4bit
```

## Iterative Improvement

The pipeline is designed for iterative refinement:

1. **v1**: Generate dataset, train, evaluate → find failure modes
2. **v2**: Add targeted examples for failure modes, retrain
3. **v3**: Incorporate real user interactions from `AiChatMessage` logs
4. **v4**: Add continued pre-training on ATO publications if needed

Track iterations by versioning your output directory:

```bash
python -m src.pipeline  # → output/v1/
python train.py --output-dir output/v1/model
python evaluate.py --eval-path output/v1/eval.jsonl --output output/v1/eval_report.json
```

## Integration with ClearCompliance

The fine-tuned model slots into your existing architecture:

1. **AiService** — Replace or augment the Claude API calls with your fine-tuned model
2. **Desktop app** — Run the GGUF model locally via Ollama for offline compliance assistance
3. **Graceful degradation** — Fine-tuned model as primary, Claude API as fallback for complex queries
4. **Hybrid approach** — Use the fine-tuned model for common queries (fast, cheap, offline-capable) and Claude for complex multi-step reasoning

## Hardware Requirements

| Stage | Minimum | Recommended |
|---|---|---|
| Dataset generation | Any machine with internet | Same |
| Training (8B model) | 1× RTX 3090/4090 (24GB) | 1× A100 (40GB) |
| Training (70B model) | 1× A100 (80GB) | 2× A100 (80GB) |
| Inference (GGUF q4) | 8GB RAM | 16GB RAM |
| Inference (full) | 1× RTX 3090 (24GB) | 1× A100 (40GB) |

Cloud GPU options: RunPod (~$0.40/hr for A100), Lambda Labs (~$1.10/hr), Vast.ai (variable).

## File Structure

```
clearcomp-dataset-pipeline/
├── src/
│   ├── __init__.py
│   ├── config.py           # All tunables and domain constants
│   ├── chunker.py          # Documentation corpus → chunks
│   ├── client.py           # Anthropic API wrapper with rate limiting
│   ├── generators.py       # 7 category-specific generators
│   ├── prompts.py          # Prompt templates per category
│   ├── validator.py        # Quality checks and dedup
│   └── pipeline.py         # Main orchestrator (entry point)
├── train.py                # Fine-tuning script (Unsloth/HF)
├── evaluate.py             # Heuristic + LLM judge evaluation
├── requirements.txt
├── README.md
├── docs/                   # Drop your 286 docs here
└── output/                 # Generated datasets and models
```
