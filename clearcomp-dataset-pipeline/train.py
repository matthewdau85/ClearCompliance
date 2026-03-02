"""
ClearCompliance Model Fine-Tuning Script

Uses Unsloth for 2x faster LoRA fine-tuning with 60% less memory.
Produces a fine-tuned model from the generated dataset.

Usage:
    python train.py                                    # Defaults (Llama 3.1 8B)
    python train.py --base-model mistralai/Mistral-7B-Instruct-v0.3
    python train.py --epochs 5 --lr 2e-4
    python train.py --export-gguf q4_k_m              # Export for llama.cpp/Ollama

Prerequisites:
    pip install unsloth transformers trl datasets peft accelerate bitsandbytes
    # Or: pip install "unsloth[colab-new]" for Colab/notebook environments
"""

import argparse
import json
from pathlib import Path


def load_dataset_from_jsonl(train_path: str, eval_path: str):
    """Load train/eval JSONL into HuggingFace datasets."""
    from datasets import Dataset

    def read_jsonl(path):
        examples = []
        with open(path) as f:
            for line in f:
                if line.strip():
                    examples.append(json.loads(line))
        return examples

    train_data = read_jsonl(train_path)
    eval_data = read_jsonl(eval_path)

    # Convert conversations to the chat template format
    def format_conversations(examples):
        formatted = []
        for ex in examples:
            convos = ex.get("conversations", [])
            formatted.append({"conversations": convos})
        return formatted

    train_formatted = format_conversations(train_data)
    eval_formatted = format_conversations(eval_data)

    return (
        Dataset.from_list(train_formatted),
        Dataset.from_list(eval_formatted),
    )


def train(
    base_model: str = "unsloth/Meta-Llama-3.1-8B-Instruct-bnb-4bit",
    train_path: str = "output/train.jsonl",
    eval_path: str = "output/eval.jsonl",
    output_dir: str = "output/model",
    lora_rank: int = 64,
    lora_alpha: int = 128,
    epochs: int = 3,
    learning_rate: float = 2e-4,
    batch_size: int = 4,
    gradient_accumulation: int = 4,
    max_seq_length: int = 4096,
    warmup_ratio: float = 0.05,
    weight_decay: float = 0.01,
    export_gguf: str | None = None,
    export_merged: bool = False,
):
    """
    Fine-tune a base model on the ClearCompliance dataset using LoRA.

    This uses Unsloth for optimised training. If Unsloth is not available,
    falls back to standard HuggingFace PEFT + TRL.
    """
    print(f"\n{'=' * 60}")
    print(f"CLEARCOMP MODEL TRAINING")
    print(f"{'=' * 60}")
    print(f"  Base model:     {base_model}")
    print(f"  Train data:     {train_path}")
    print(f"  Eval data:      {eval_path}")
    print(f"  LoRA rank:      {lora_rank}")
    print(f"  LoRA alpha:     {lora_alpha}")
    print(f"  Epochs:         {epochs}")
    print(f"  Learning rate:  {learning_rate}")
    print(f"  Batch size:     {batch_size} (× {gradient_accumulation} grad accum)")
    print(f"  Max seq length: {max_seq_length}")
    print(f"  Output:         {output_dir}")
    print(f"{'=' * 60}\n")

    # ------------------------------------------------------------------
    # Try Unsloth first, fall back to standard transformers
    # ------------------------------------------------------------------
    use_unsloth = False
    try:
        from unsloth import FastLanguageModel
        use_unsloth = True
        print("✅ Using Unsloth (2x faster training)")
    except ImportError:
        print("⚠ Unsloth not available, using standard HuggingFace stack")
        from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
        from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
        import torch

    # ------------------------------------------------------------------
    # Load model
    # ------------------------------------------------------------------
    if use_unsloth:
        model, tokenizer = FastLanguageModel.from_pretrained(
            model_name=base_model,
            max_seq_length=max_seq_length,
            dtype=None,       # Auto-detect (float16 on GPU)
            load_in_4bit=True,
        )

        model = FastLanguageModel.get_peft_model(
            model,
            r=lora_rank,
            lora_alpha=lora_alpha,
            target_modules=[
                "q_proj", "k_proj", "v_proj", "o_proj",
                "gate_proj", "up_proj", "down_proj",
            ],
            lora_dropout=0.05,
            bias="none",
            use_gradient_checkpointing="unsloth",  # Memory optimisation
            random_state=42,
        )
    else:
        bnb_config = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_compute_dtype=torch.bfloat16,
            bnb_4bit_use_double_quant=True,
        )

        # For non-Unsloth, use the full model name
        model_name = base_model.replace("unsloth/", "").replace("-bnb-4bit", "")
        tokenizer = AutoTokenizer.from_pretrained(model_name)
        model = AutoModelForCausalLM.from_pretrained(
            model_name,
            quantization_config=bnb_config,
            device_map="auto",
        )

        model = prepare_model_for_kbit_training(model)

        lora_config = LoraConfig(
            r=lora_rank,
            lora_alpha=lora_alpha,
            target_modules=[
                "q_proj", "k_proj", "v_proj", "o_proj",
                "gate_proj", "up_proj", "down_proj",
            ],
            lora_dropout=0.05,
            bias="none",
            task_type="CAUSAL_LM",
        )
        model = get_peft_model(model, lora_config)

    # Ensure pad token
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    print(f"  Trainable parameters: {model.print_trainable_parameters()}")

    # ------------------------------------------------------------------
    # Load dataset
    # ------------------------------------------------------------------
    print("\nLoading dataset...")
    train_dataset, eval_dataset = load_dataset_from_jsonl(train_path, eval_path)
    print(f"  Train: {len(train_dataset)} examples")
    print(f"  Eval:  {len(eval_dataset)} examples")

    # ------------------------------------------------------------------
    # Format for chat template
    # ------------------------------------------------------------------
    def formatting_func(examples):
        """Convert conversations to the model's chat template."""
        texts = []
        for convos in examples["conversations"]:
            # Apply the tokenizer's chat template
            text = tokenizer.apply_chat_template(
                convos,
                tokenize=False,
                add_generation_prompt=False,
            )
            texts.append(text)
        return {"text": texts}

    train_dataset = train_dataset.map(
        formatting_func,
        batched=True,
        remove_columns=train_dataset.column_names,
    )
    eval_dataset = eval_dataset.map(
        formatting_func,
        batched=True,
        remove_columns=eval_dataset.column_names,
    )

    # ------------------------------------------------------------------
    # Training
    # ------------------------------------------------------------------
    from trl import SFTTrainer
    from transformers import TrainingArguments

    training_args = TrainingArguments(
        output_dir=output_dir,
        num_train_epochs=epochs,
        per_device_train_batch_size=batch_size,
        gradient_accumulation_steps=gradient_accumulation,
        learning_rate=learning_rate,
        weight_decay=weight_decay,
        warmup_ratio=warmup_ratio,
        lr_scheduler_type="cosine",
        fp16=True,
        bf16=False,
        logging_steps=10,
        eval_strategy="steps",
        eval_steps=100,
        save_strategy="steps",
        save_steps=200,
        save_total_limit=3,
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        report_to="none",  # Set to "wandb" if using Weights & Biases
        optim="adamw_8bit",
        seed=42,
        max_grad_norm=0.3,
    )

    trainer = SFTTrainer(
        model=model,
        tokenizer=tokenizer,
        train_dataset=train_dataset,
        eval_dataset=eval_dataset,
        args=training_args,
        dataset_text_field="text",
        max_seq_length=max_seq_length,
        packing=True,  # Pack multiple short examples into one sequence
    )

    print("\n🚀 Starting training...\n")
    trainer.train()

    # ------------------------------------------------------------------
    # Save
    # ------------------------------------------------------------------
    print(f"\nSaving model to {output_dir}...")

    # Save LoRA adapters
    model.save_pretrained(output_dir)
    tokenizer.save_pretrained(output_dir)

    # Save training config for reproducibility
    config = {
        "base_model": base_model,
        "lora_rank": lora_rank,
        "lora_alpha": lora_alpha,
        "epochs": epochs,
        "learning_rate": learning_rate,
        "batch_size": batch_size,
        "gradient_accumulation": gradient_accumulation,
        "max_seq_length": max_seq_length,
        "train_examples": len(train_dataset),
        "eval_examples": len(eval_dataset),
        "final_eval_loss": trainer.state.best_metric,
    }
    with open(Path(output_dir) / "training_config.json", "w") as f:
        json.dump(config, f, indent=2)

    # ------------------------------------------------------------------
    # Optional: Export merged model
    # ------------------------------------------------------------------
    if export_merged:
        merged_dir = f"{output_dir}-merged"
        print(f"\nMerging adapters and saving to {merged_dir}...")
        if use_unsloth:
            model.save_pretrained_merged(merged_dir, tokenizer)
        else:
            merged = model.merge_and_unload()
            merged.save_pretrained(merged_dir)
            tokenizer.save_pretrained(merged_dir)
        print(f"  ✅ Merged model saved to {merged_dir}")

    # ------------------------------------------------------------------
    # Optional: Export GGUF for llama.cpp / Ollama
    # ------------------------------------------------------------------
    if export_gguf:
        gguf_dir = f"{output_dir}-gguf"
        print(f"\nExporting GGUF ({export_gguf}) to {gguf_dir}...")
        if use_unsloth:
            model.save_pretrained_gguf(
                gguf_dir,
                tokenizer,
                quantization_method=export_gguf,
            )
            print(f"  ✅ GGUF exported to {gguf_dir}")
            print(f"\n  To use with Ollama:")
            print(f"    1. Copy the .gguf file from {gguf_dir}/")
            print(f"    2. Create a Modelfile:")
            print(f"       FROM ./clearcomp-model.gguf")
            print(f"       SYSTEM \"{Path(output_dir).parent / 'system_prompt.txt'}\"")
            print(f"    3. ollama create clearcomp -f Modelfile")
            print(f"    4. ollama run clearcomp")
        else:
            print("  ⚠ GGUF export requires Unsloth. Use llama.cpp convert.py manually.")

    print(f"\n✅ Training complete!")
    print(f"   Model: {output_dir}")
    if export_gguf:
        print(f"   GGUF:  {gguf_dir}")


def main():
    parser = argparse.ArgumentParser(
        description="ClearCompliance Model Fine-Tuning"
    )
    parser.add_argument(
        "--base-model",
        default="unsloth/Meta-Llama-3.1-8B-Instruct-bnb-4bit",
        help="Base model to fine-tune (default: Llama 3.1 8B 4-bit)",
    )
    parser.add_argument("--train-path", default="output/train.jsonl")
    parser.add_argument("--eval-path", default="output/eval.jsonl")
    parser.add_argument("--output-dir", default="output/model")
    parser.add_argument("--lora-rank", type=int, default=64)
    parser.add_argument("--lora-alpha", type=int, default=128)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--lr", type=float, default=2e-4)
    parser.add_argument("--batch-size", type=int, default=4)
    parser.add_argument("--grad-accum", type=int, default=4)
    parser.add_argument("--max-seq-length", type=int, default=4096)
    parser.add_argument(
        "--export-gguf",
        type=str,
        default=None,
        choices=["q4_k_m", "q5_k_m", "q8_0", "f16"],
        help="Export GGUF quantisation (for Ollama/llama.cpp)",
    )
    parser.add_argument(
        "--export-merged",
        action="store_true",
        help="Save merged model (adapters + base)",
    )

    args = parser.parse_args()

    train(
        base_model=args.base_model,
        train_path=args.train_path,
        eval_path=args.eval_path,
        output_dir=args.output_dir,
        lora_rank=args.lora_rank,
        lora_alpha=args.lora_alpha,
        epochs=args.epochs,
        learning_rate=args.lr,
        batch_size=args.batch_size,
        gradient_accumulation=args.grad_accum,
        max_seq_length=args.max_seq_length,
        export_gguf=args.export_gguf,
        export_merged=args.export_merged,
    )


if __name__ == "__main__":
    main()
