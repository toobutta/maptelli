---
name: huggingface-datasets
description: Create and manage training datasets on Hugging Face Hub for RoofIQ and DrivewayPro computer vision model fine-tuning
---

# Hugging Face Datasets

Create, manage, and query datasets on the Hugging Face Hub. Complements the HF MCP server with dataset editing, SQL querying, and lifecycle management.

## Key Capabilities

- **Dataset Lifecycle Management**: Initialize repositories, configure settings, stream row updates efficiently
- **SQL-Based Querying**: DuckDB SQL access to any HF dataset using the `hf://` protocol
- **Multi-Format Support**: Chat/conversational, text classification, Q&A, text completion, tabular, and custom formats
- **Quality Assurance**: Built-in JSON validation, batch processing, error recovery

## Primary Scripts

- `dataset_manager.py` — Creation and management operations
- `sql_manager.py` — SQL querying and transformations

Both use PEP 723 inline dependency management, run via `uv run scripts/script_name.py [arguments]`, and require `HF_TOKEN` environment variable with write-access permissions.

## Typical Workflow

1. Discover via HF MCP server
2. Create using this skill's scripts
3. Manage content via templated data structures
4. Filter, export to local files, push processed data to new Hub repositories, generate training subsets

## SQL Querying with DuckDB

```python
# sql_manager.py — query any HF dataset via hf:// protocol
import duckdb

conn = duckdb.connect()
conn.execute("SET hf_token = '$HF_TOKEN'")

# Schema discovery
schema = conn.execute(
    "DESCRIBE SELECT * FROM 'hf://datasets/owner/dataset-name/data/*.parquet' LIMIT 1"
).fetchall()

# Sample data
sample = conn.execute("""
    SELECT *
    FROM 'hf://datasets/owner/dataset-name/data/*.parquet'
    LIMIT 100
""").fetchdf()

# Aggregations
stats = conn.execute("""
    SELECT column, COUNT(*) as count, AVG(value) as avg_val
    FROM 'hf://datasets/owner/dataset-name/data/*.parquet'
    GROUP BY column
    ORDER BY count DESC
""").fetchdf()
```

## Dataset Creation (SFT Format)

```python
# dataset_manager.py — create chat/instruction dataset
from datasets import Dataset
from huggingface_hub import HfApi
import json

def create_sft_dataset(examples: list[dict], repo_id: str):
    """
    examples format:
    [{"messages": [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}]}]
    """
    dataset = Dataset.from_list(examples)
    dataset.push_to_hub(repo_id, token=os.environ["HF_TOKEN"])
```

## Format Templates

**SFT (chat):**
```json
{"messages": [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}]}
```

**DPO:**
```json
{"prompt": "...", "chosen": "...", "rejected": "..."}
```

**Text classification:**
```json
{"text": "...", "label": 0}
```

**Tabular:**
```json
{"feature_1": 1.0, "feature_2": "value", "target": 1}
```

## Environment Setup

```bash
pip install datasets huggingface_hub duckdb
export HF_TOKEN="hf_..."
# or
huggingface-cli login
```

## References

- Hub docs: https://huggingface.co/docs/hub
- Datasets library: https://huggingface.co/docs/datasets
- DuckDB + HF: https://huggingface.co/docs/datasets/duckdb
