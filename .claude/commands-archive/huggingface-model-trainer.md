---
name: huggingface-model-trainer
description: Fine-tune computer vision models on Hugging Face for roof and driveway condition analysis using TRL — no local GPU required
---

# Hugging Face Model Trainer

Train and fine-tune language models on Hugging Face's managed cloud infrastructure using TRL. No local GPU setup required.

## Core Capabilities

Four primary training methods available:
- **SFT** (Supervised Fine-Tuning) — instruction tuning
- **DPO** (Direct Preference Optimization) — preference-based alignment
- **GRPO** (Group Relative Policy Optimization) — online reinforcement learning
- **Reward Modeling** — RLHF pipeline support

Also supports GGUF conversion for local deployment via Ollama and llama.cpp.

## Critical Prerequisites

Before submitting any training job, verify:

1. **Account**: Pro/Team/Enterprise Hugging Face plan required
2. **Authentication**: Confirm login status
3. **Hub Push**: Training environment is ephemeral — must set `push_to_hub=True` or ALL training results are lost
4. **Dataset Validation**: Format must match method requirements
   - SFT: `messages` or `text` field
   - DPO: `chosen`/`rejected` pairs required
5. **Timeout**: Set minimum 1-2 hours — default 30-minute timeout is insufficient for real training

## Primary Submission Method

Use the `hf_jobs()` MCP tool with inline PEP 723 Python scripts:

```python
hf_jobs("uv", {
    "script": "# /// script\n# dependencies = [...]\n# ///\n\n<Python code>",
    "flavor": "a10g-large",
    "timeout": "2h",
    "secrets": {"HF_TOKEN": "$HF_TOKEN"}
})
```

Note: Script parameter accepts Python code directly. Do NOT save to local files unless the user explicitly requests it.

## Key Configuration Requirements

**Hub Saving (Non-Negotiable):**
```python
training_args = SFTConfig(
    push_to_hub=True,
    hub_model_id="username/model-name",
    output_dir="./output",
)
```

Always include `secrets={"HF_TOKEN": "$HF_TOKEN"}` in job submission.

**Timeout Management:**
- Format: `"timeout": "2h"` (supports minutes, hours, decimals like `"1.5h"`)
- Add 20-30% buffer to estimated training time
- Monitor actual runtime via logs

**Tracking:** Every training script should include Trackio for real-time monitoring.

## Hardware Recommendations

| Model Size | Hardware | Cost |
|-----------|----------|------|
| Sub-1B | `t4-small` | ~$0.75/hr (demos only) |
| 1-3B | `t4-medium` or `l4x1` | ~$1.50-2.50/hr |
| 3-7B | `a10g-small` or `a10g-large` | ~$3.50-5.00/hr |
| 7B+ | LoRA + `a10g-large` or `a100-large` | — |

## Common Failure Prevention

- Dataset validation before GPU training prevents ~50% of failures
- Use the dataset inspector tool to check format compatibility before expensive GPU runs
- For memory constraints: reduce batch size, enable gradient checkpointing, or upgrade hardware
- For timeout issues: increase timeout value based on actual runtime logs

## Job Workflow

1. Create training script with Trackio monitoring
2. Submit immediately using `hf_jobs()`
3. Note the job ID, monitoring URL, and estimated time
4. Await user requests for status updates — do not poll automatically

Jobs run asynchronously.

## References

- HF Jobs docs: https://huggingface.co/docs/jobs
- TRL library: https://huggingface.co/docs/trl
- Python client: `pip install huggingface_hub trl`
- Auth: `huggingface-cli login`
