# llm-perf-diagnosis

Replication package for an empirical study on LLM-assisted diagnosis of performance bottlenecks from load-test metrics and server telemetry (Node.js, K6, Docker).

This study extends:

> M. A. B. Muniz, E. P. Tiadoro, M. Bernardino, A. Andrade, E. M. Rodrigues. *Can LLMs Diagnose Performance Bottlenecks from Test Metrics? A Grey-Box Evaluation.* Fifth Brazilian Workshop on Intelligent Software Engineering (ISE 2026). Replication package: [10.5281/zenodo.21878273](https://doi.org/10.5281/zenodo.21878273).

> **Status:** data collection in progress. This repository is private until the expert evaluation is finished, because `coleta/saida/registro.csv` links the blind codes to the models.

## Study design

| Factor | Levels |
|---|---|
| Scenario | S0 no fault (control) · S1 N+1 data access · S2 memory leak · S3 CPU / event-loop blocking |
| Observability | L1 black-box (K6 summary only) · L2 grey-box (K6 summary + server telemetry) |
| Model | Gemini · Claude · ChatGPT, through their free web interfaces |
| Repetitions | 3 per cell (72 responses) |

Class match, stability across repetitions and false positives on S0 are scored automatically on all 72 responses. Three experts rate 18 responses (one randomly drawn repetition per faulty scenario × level × model), blind to the model.

## Repository layout

| Path | Contents |
|---|---|
| [`experimento/`](experimento/LEIA-ME.md) | Lab API with the four scenarios, K6 script, process telemetry, Docker environment |
| [`experimento/resultados/`](experimento/resultados/) | Raw load-test outputs (K6 summaries, telemetry, environment and versions) |
| [`coleta/`](coleta/COMO_USAR.md) | Prompt templates, prompt generator and data-collection protocol |
| `coleta/dados/` | K6 summary and telemetry per scenario, as inserted into the prompts |
| `coleta/saida/` | The 72 generated prompts, the collection log (`registro.csv`), the raw responses and a manifest with prompt hashes |
| [`avaliacao/RUBRICA.md`](avaliacao/RUBRICA.md) | Expert rubric, automatic scoring rules and analysis plan, frozen before data collection (tag `rubrica-v2`) |

The working documentation (`LEIA-ME.md`, `COMO_USAR.md`) and the prompts are in Portuguese, the language used with the models.

## Reproducing

Requires Docker. From `experimento/`:

```bash
docker compose run --rm experimento
```

Then, from `coleta/`:

```bash
node gerar_prompts.mjs
```

Prompt order, the selection for expert rating and the blind codes depend only on the seed in `coleta/config.json`, so the generator always produces the same output from the same data. `coleta/saida/manifesto.json` records the SHA-256 prefix of each distinct prompt.

## Versions

Node.js 24.18.0 (Alpine) and K6 1.0.0, pinned in [`experimento/Dockerfile`](experimento/Dockerfile).
