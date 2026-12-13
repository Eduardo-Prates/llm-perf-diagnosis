# llm-perf-diagnosis

Replication package for an empirical study on LLM-assisted diagnosis of performance bottlenecks from load-test metrics and server telemetry (Node.js, K6, Docker).

This study extends:

> M. A. B. Muniz, E. P. Tiadoro, M. Bernardino, A. Andrade, E. M. Rodrigues. *Can LLMs Diagnose Performance Bottlenecks from Test Metrics? A Grey-Box Evaluation.* Fifth Brazilian Workshop on Intelligent Software Engineering (ISE 2026). Replication package: [10.5281/zenodo.21878273](https://doi.org/10.5281/zenodo.21878273).

> **Status:** complete. Data collection, class mapping, and expert rating are finished; this snapshot accompanies the extended paper submitted to the Journal of Software Engineering Research and Development (JSERD). `coleta/saida/registro.csv` and `analise/dados/blocos.csv` link the blind codes to the models; they were kept private until the expert rating ended.

## Study design

| Factor | Levels |
|---|---|
| Scenario | S0 no fault (control) · S1 N+1 data access · S2 memory leak · S3 CPU / event-loop blocking |
| Observability | L1 black-box (K6 summary only) · L2 grey-box (K6 summary + server telemetry) |
| Model | Gemini · Claude · ChatGPT, through their free web interfaces |
| Repetitions | 3 per cell (72 responses) |

Class match, stability across repetitions and false positives on S0 are scored automatically on all 72 responses. Seven experts rated 18 responses (one randomly drawn repetition per faulty scenario × level × model), blind to the model and to the injected fault. The frozen plan foresaw three experts; more were invited before any rating was received, and every expert who completed the rating is included.

## Repository layout

| Path | Contents |
|---|---|
| [`experimento/`](experimento/LEIA-ME.md) | Lab API with the four scenarios, K6 script, process telemetry, Docker environment |
| [`experimento/resultados/`](experimento/resultados/) | Raw load-test outputs (K6 summaries, telemetry, environment and versions) |
| [`coleta/`](coleta/COMO_USAR.md) | Prompt templates, prompt generator and data-collection protocol |
| `coleta/dados/` | K6 summary and telemetry per scenario, as inserted into the prompts |
| `coleta/saida/` | The 72 generated prompts, the collection log (`registro.csv`), the raw responses and a manifest with prompt hashes |
| [`avaliacao/RUBRICA.md`](avaliacao/RUBRICA.md) | Expert rubric, automatic scoring rules and analysis plan, frozen before data collection (tag `rubrica-v2`) |
| `analise/mapeamento/` | Independent class mappings by the two authors and the reconciled final mapping |
| `analise/notas/` | Individual expert ratings (A2, B, C, transcribed claims, comments), one file per expert, identified only by number |
| `analise/notas/originais/` | The rating material exactly as each expert left it: the evaluation document exported to PDF and the filled rating sheet in XLSX (expert 5 returned an XLSX produced by a tablet app instead of the shared sheet) |
| `analise/calibracao/` | Scored example shown to the experts before rating |
| `analise/pacote_avaliadores/avaliador_1..7/` | The exact packet each expert received: an HTML page with the 18 responses and the evidence, in that expert's randomized order, and the blank rating sheet |
| `analise/resultados/` | Computed results: class-mapping agreement, automatic metrics, expert analysis, and how each response read the K6 threshold flag (`limiar_k6.csv`, exploratory) |
| `analise/*.mjs`, `analise/lib/` | Analysis scripts (no dependencies beyond Node.js) and a self-test of the statistics library |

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

The responses were collected manually through the free web interfaces, so they cannot be regenerated; they are stored in `coleta/saida/respostas/`. The analysis can be rerun from `analise/` with Node.js:

```bash
node teste_estatistica.mjs   # checks the statistics library against reference values
node metricas.mjs --kappa    # agreement between the two class mappings
node metricas.mjs            # automatic metrics (top-1, top-3, false positives, stability, McNemar)
node especialistas.mjs       # expert ratings: Krippendorff alpha, Wilcoxon, aggregated scores
node figura_acertos.mjs      # figure: main class of each response (reads metricas.json)
```

Results are written to `analise/resultados/`, and the LaTeX tables and figure used in the paper to `artigo/`.

## License

The data, prompts, responses, ratings, and scripts in this package are released under the Creative Commons Attribution 4.0 International License (CC BY 4.0).

## Versions

Node.js 24.18.0 (Alpine) and K6 1.0.0, pinned in [`experimento/Dockerfile`](experimento/Dockerfile).
