# Ambiente experimental (extensão JSERD)

API Node.js de laboratório com quatro cenários, teste de carga K6 e telemetria do processo. Tudo roda num container Linux com versões fixas: no Windows, `setTimeout` tem resolução de ~15,6 ms, o que transformaria 50 acessos de 10 ms em ~800 ms.

## Como rodar

Requer Docker. Na pasta `experimento/`:

```bash
docker compose run --rm experimento
```

Leva cerca de 2,5 minutos. Para um só cenário:

```bash
docker compose run --rm experimento node rodar.mjs --cenario S2
```

Saídas:
- `../coleta/dados/<cenario>/k6_summary.json` e `telemetria.log`: o que entra nos prompts.
- `resultados/<data-hora>/`: brutos (telemetria JSON por linha, resumo do K6, janela do teste, `ambiente.json` com versões e parâmetros, `resumo.json`).

Depois que `coleta/saida/registro.csv` existe, o script se recusa a sobrescrever os dados, porque os prompts já gerados dependem deles.

## Cenários

Todos devolvem a mesma resposta (50 usuários com seus 500 pedidos). Cada cenário com falha muda **uma única coisa** em relação ao controle:

| Cenário | Rota no prompt | O que faz |
|---|---|---|
| S0 controle | `/api/rota-a` | 1 acesso ao banco simulado (10 ms) que traz usuários e pedidos |
| S1 N+1 | `/api/rota-b` | 1 acesso para os usuários + 1 acesso **sequencial** por usuário (51 × 10 ms) |
| S2 memory leak | `/api/rota-c` | S0 + guarda em escopo global um array de 100.000 itens por requisição |
| S3 bloqueio de CPU | `/api/rota-d` | S0 + 25 ms de computação síncrona na thread principal |

As rotas têm nomes neutros para não revelar a falha. O mapeamento fica em `../coleta/config.json`.

## Parâmetros (`parametros.json`)

| Parâmetro | Valor |
|---|---|
| Usuários virtuais / duração / pausa | 50 VUs, 30 s, 1 s entre iterações (como no ISE'26) |
| Limiar | p95 < 500 ms (experimental, não é um SLO) |
| Banco simulado | 50 usuários, 500 pedidos, 10 ms por acesso |
| Vazamento (S2) | 100.000 itens por requisição |
| CPU (S3) | 25 ms por requisição |
| Telemetria | 1 amostra/s; 3 s de aquecimento antes do teste |
| Container | 4 CPUs, 4 GB, `--max-old-space-size=3072` |
| Versões | Node 24.18.0 (alpine), K6 1.0.0 |

## Telemetria

Substitui o `os.loadavg()` do estudo original, que mede a carga do sistema operacional e retornava 0 no Windows. Os sinais agora são do próprio processo Node.js:

- `heap_used`, `rss`: memória do processo
- `cpu_proc`: CPU do processo (100% = um núcleo)
- `elu`: utilização do event loop (0 a 1)
- `el_delay` p50/p99/máx: atraso do event loop, já descontada a resolução do medidor (10 ms)
- `gc`: coletas de lixo no intervalo e o tempo gasto nelas

O `telemetria.log` enviado aos modelos contém só as amostras do período do teste (mais a primeira depois do fim), com o tempo relativo ao início.

## Resultado de referência (15/11/2026)

| | p95 | Heap início → fim | CPU máx. | el_delay p99 máx. |
|---|---|---|---|---|
| S0 | 13,5 ms | 8 → 10 MB | 5% | 1,2 ms |
| S1 | 529 ms | 9 → 11 MB | 7% | 4 ms |
| S2 | 87 ms | 47 → 1149 MB | 96% | 37 ms |
| S3 | 289 ms | 9 → 10 MB | 101% | 1115 ms |

Duas execuções seguidas deram valores praticamente iguais.

## Para o artigo

- O ambiente foi reimplementado do zero em relação ao ISE'26. Os cenários seguem os mesmos parâmetros, mas o S0 e o S3 são novos, e a telemetria mudou.
- No S3, o pico de `el_delay` no primeiro segundo vem dos 50 VUs chegando ao mesmo tempo (50 × 25 ms).
- O S3 degrada a latência (p95 de 289 ms contra 13,5 ms no controle), mas não viola o limiar de 500 ms. Como o prompt é neutro, isso não é problema, mas vale citar.
