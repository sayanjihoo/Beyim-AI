"""Fine-tune an open model on synthetic bilingual single-exercise examples."""

import argparse
import json
import random
import re
import time
from pathlib import Path

import torch
from peft import LoraConfig, PeftModel, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer, GenerationConfig


BASE_MODEL = "Qwen/Qwen2.5-0.5B-Instruct"
BASE_REVISION = "7ae557604adf67be50417f59c2c2f167def9a775"
SYSTEM = (
    "Create one short school exercise in Kazakh and Russian for the input. Return only valid JSON "
    'with exactly these fields: {"instruction":{"kk":"...","ru":"..."},'
    '"visual":"...","answer":"..."}. The visual shows the requested operands or letters joined by +. '
    "The answer is a string. For addition give the sum; for syllables join the two letters. "
    "Use at most three words per instruction."
)


def addition(a, b, language):
    visual = f"{a}+{b}"
    topic = f"Қосу: {visual}" if language == "kk" else f"Сложение: {visual}"
    return {
        "topic": topic,
        "language": language,
        "skill": "ADD",
        "expected": {
            "instruction": {"kk": f"Қос: {visual}.", "ru": f"Сложи: {visual}."},
            "visual": visual,
            "answer": str(a + b),
        },
    }


def syllable(consonant, vowel, language):
    visual = consonant + "+" + vowel
    topic = f"Буын құра: {visual}" if language == "kk" else f"Составь слог: {visual}"
    return {
        "topic": topic,
        "language": language,
        "skill": "READ",
        "expected": {
            "instruction": {"kk": "Буын құра.", "ru": "Составь слог."},
            "visual": visual,
            "answer": consonant + vowel,
        },
    }


def datasets():
    pairs = [(a, b) for a in range(1, 7) for b in range(a, 8) if a + b <= 10]
    held_out_pairs = {(1, 6), (2, 5), (3, 3), (3, 6), (4, 5), (5, 5)}
    pairs_of_letters = [(consonant, vowel) for consonant in "мпбтснлр" for vowel in "аое"]
    held_out_letters = {("т", "а"), ("с", "о"), ("н", "е"), ("л", "а"), ("р", "о"), ("м", "е")}
    training = []
    evaluation = []
    for index, pair in enumerate(pairs):
        language = "kk" if index % 2 == 0 else "ru"
        destination = evaluation if pair in held_out_pairs else training
        destination.append(addition(*pair, language))
    for index, pair in enumerate(pairs_of_letters):
        language = "ru" if index % 2 == 0 else "kk"
        destination = evaluation if pair in held_out_letters else training
        destination.append(syllable(*pair, language))
    return training, evaluation


def prompt(tokenizer, topic):
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": topic}]
    return tokenizer.apply_chat_template(messages, tokenize=True, add_generation_prompt=True)


def task_tokens(tokenizer, example):
    prefix = prompt(tokenizer, example["topic"])
    target = json.dumps(example["expected"], ensure_ascii=False, separators=(",", ":"))
    suffix = tokenizer.encode(target, add_special_tokens=False) + [tokenizer.eos_token_id]
    return prefix + suffix, [-100] * len(prefix) + suffix


def score(output, expected):
    try:
        value = json.loads(output)
    except json.JSONDecodeError:
        value = None
    if not isinstance(value, dict):
        return {"valid_format": False, "correct_answer": False, "correct_visual": False, "passed": False}
    instruction = value.get("instruction")
    valid_format = (
        set(value) == {"instruction", "visual", "answer"}
        and isinstance(instruction, dict)
        and set(instruction) == {"kk", "ru"}
        and all(isinstance(text, str) and 1 <= len(text.split()) <= 3 for text in instruction.values())
        and isinstance(value.get("visual"), str)
        and isinstance(value.get("answer"), str)
    )
    correct_answer = value.get("answer") == expected["answer"]
    visual = value.get("visual")
    correct_visual = isinstance(visual, str) and re.sub(r"\s+", "", visual) == expected["visual"]
    return {
        "valid_format": valid_format,
        "correct_answer": correct_answer,
        "correct_visual": correct_visual,
        "passed": valid_format and correct_answer and correct_visual,
    }


@torch.inference_mode()
def generate_exercises(model, tokenizer, topics):
    model.eval()
    generation = GenerationConfig(
        max_new_tokens=100,
        do_sample=False,
        pad_token_id=tokenizer.pad_token_id,
        eos_token_id=tokenizer.eos_token_id,
    )
    for index in range(0, len(topics), 3):
        prompts = [prompt(tokenizer, topic) for topic in topics[index:index + 3]]
        length = max(map(len, prompts))
        inputs = torch.tensor([[tokenizer.pad_token_id] * (length - len(row)) + row for row in prompts])
        attention = torch.tensor([[0] * (length - len(row)) + [1] * len(row) for row in prompts])
        completions = model.generate(input_ids=inputs, attention_mask=attention, generation_config=generation)
        for tokens in completions[:, length:]:
            yield tokenizer.decode(tokens, skip_special_tokens=True).strip()


def evaluate(model, tokenizer, examples):
    outputs = generate_exercises(model, tokenizer, [row["topic"] for row in examples])
    results = [
        {**example, "output": output, **score(output, example["expected"])}
        for example, output in zip(examples, outputs)
    ]
    return {
        "valid_format": sum(row["valid_format"] for row in results),
        "correct_answer": sum(row["correct_answer"] for row in results),
        "correct_visual": sum(row["correct_visual"] for row in results),
        "passed": sum(row["passed"] for row in results),
        "examples": results,
    }


def train(model, tokenizer, examples, epochs):
    model.config.use_cache = False
    model.train()
    inputs = [task_tokens(tokenizer, row) for row in examples]
    optimizer = torch.optim.AdamW((param for param in model.parameters() if param.requires_grad), lr=0.001)
    rng = random.Random(18)
    losses = []
    for epoch in range(epochs):
        rng.shuffle(inputs)
        epoch_losses = []
        for index in range(0, len(inputs), 2):
            batch = inputs[index:index + 2]
            length = max(len(tokens) for tokens, _ in batch)
            attention = torch.tensor([[1] * len(tokens) + [0] * (length - len(tokens)) for tokens, _ in batch])
            token_ids = torch.tensor([tokens + [tokenizer.pad_token_id] * (length - len(tokens)) for tokens, _ in batch])
            labels = torch.tensor([labels + [-100] * (length - len(labels)) for _, labels in batch])
            optimizer.zero_grad(set_to_none=True)
            loss = model(input_ids=token_ids, attention_mask=attention, labels=labels).loss
            loss.backward()
            optimizer.step()
            epoch_losses.append(loss.item())
            if len(epoch_losses) % 5 == 0:
                print(f"Epoch {epoch + 1}: {len(epoch_losses)} batches, loss {loss.item():.3f}", flush=True)
        losses.append(sum(epoch_losses) / len(epoch_losses))
    model.config.use_cache = True
    return losses


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--local-snapshot", type=Path, help="Local directory for the pinned base revision.")
    parser.add_argument("--epochs", type=int, default=2)
    parser.add_argument("--threads", type=int, default=4)
    parser.add_argument("--out", type=Path, default=Path("deliverables/Beyim-AI-exercise-adapter"))
    parser.add_argument("--adapter", type=Path, help="Load a saved adapter for one inference.")
    parser.add_argument("--topic", help="Synthetic topic to try with the saved adapter.")
    args = parser.parse_args()
    if args.epochs < 1 or args.threads < 1:
        parser.error("epochs and threads must be positive")
    if bool(args.adapter) != bool(args.topic):
        parser.error("provide both --adapter and --topic to try a saved adapter")

    torch.manual_seed(18)
    torch.set_num_threads(args.threads)
    base = str(args.local_snapshot) if args.local_snapshot else BASE_MODEL
    revision = None if args.local_snapshot else BASE_REVISION
    tokenizer = AutoTokenizer.from_pretrained(base, revision=revision, trust_remote_code=False)
    model = AutoModelForCausalLM.from_pretrained(
        base, revision=revision, dtype=torch.bfloat16, use_safetensors=True, trust_remote_code=False
    )
    if args.adapter:
        model = PeftModel.from_pretrained(model, args.adapter)
        print(next(generate_exercises(model, tokenizer, [args.topic])))
        return

    training, evaluation = datasets()
    args.out.mkdir(parents=True, exist_ok=True)
    for name, rows in [("training", training), ("evaluation", evaluation)]:
        (args.out / f"{name}.jsonl").write_text(
            "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows),
            encoding="utf-8",
        )

    print(f"Training examples: {len(training)}. Held-out exercises: {len(evaluation)}.", flush=True)
    before = evaluate(model, tokenizer, evaluation)
    print(f"Before: {before['passed']}/{len(evaluation)}.", flush=True)
    config = LoraConfig(
        task_type="CAUSAL_LM",
        r=8,
        lora_alpha=16,
        target_modules=["q_proj", "v_proj"],
        base_model_name_or_path=BASE_MODEL,
        revision=BASE_REVISION,
    )
    model = get_peft_model(model, config)
    # Preserve the upstream name even when training from an already downloaded snapshot.
    model.peft_config["default"].base_model_name_or_path = BASE_MODEL
    model.peft_config["default"].revision = BASE_REVISION
    model.print_trainable_parameters()
    started = time.monotonic()
    losses = train(model, tokenizer, training, args.epochs)
    training_seconds = round(time.monotonic() - started, 1)
    model.save_pretrained(args.out / "adapter", safe_serialization=True)
    after = evaluate(model, tokenizer, evaluation)
    report = {
        "base_model": BASE_MODEL,
        "base_revision": BASE_REVISION,
        "training_examples": len(training),
        "held_out_examples": len(evaluation),
        "epochs": args.epochs,
        "epoch_losses": losses,
        "training_seconds": training_seconds,
        "before": before,
        "after": after,
    }
    (args.out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"After: {after['passed']}/{len(evaluation)}. Adapter and report: {args.out}", flush=True)


if __name__ == "__main__":
    main()
