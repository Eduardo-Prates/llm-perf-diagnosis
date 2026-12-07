**Não há gargalo evidente no processo Node.js** para a carga testada (~49 req/s, 50 VUs, latência média de ~12 ms e p95 de ~13,5 ms, com 100% de sucesso).

### Cruzamento de métricas e telemetria

* **Latência vs. espera de rede:** `http_req_waiting` (~11,9 ms em média) concentra praticamente todo o `http_req_duration` (~12,0 ms), enquanto `connecting`, `sending` e `receiving` são residuais (< 0,1 ms). O tempo ocorre majoritariamente à espera da resposta da aplicação.
* **CPU e Event Loop saudáveis:** `cpu_proc` fica entre 1,5% e 4,8% (pico inicial de 4,8% em `t=0.9s`) e `elu` é baixíssimo (0,00–0,05). `el_delay_p50` (~0,1–0,2 ms) e `el_delay_p99` (0,3–1,2 ms, com pico de 15,3 ms no aquecimento) confirmam ausência de bloqueio do event loop.
* **Memória e GC estáveis:** `heap_used` oscila em dente de serra (~8,7–12,0 MB) com coletas rápidas (~0,3–0,4 ms/s após `t=0.9s`) e `rss` estabiliza em ~78 MB, sem indício de vazamento.

### O que investigar no código

Como o processo Node.js está ocioso na maior parte do tempo, os ~12 ms tendem a refletir **espera de I/O externo** (banco de dados, Redis/cache ou chamadas a serviços internos) ou sobrecarga de middlewares/serialização (~31 KB por resposta):

1. **Consultas e pool de conexões:** verifique latência de queries, índices ausentes, locks e contenção no pool do banco.
2. **Cache e chamadas externas:** avalie hit ratio de cache e timeouts/latência de APIs ou serviços dependentes.
3. **Middlewares e payload:** revise middlewares síncronos/pesados e o custo de montagem/serialização dos ~31 KB retornados.
4. **Teste de saturação:** aumente a carga progressivamente (VUs/RPS) para observar o ponto em que `elu`, `el_delay` ou a latência passam a escalar.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: nenhum gargalo evidente
* Confiança: alta
* Alternativas: contenção de I/O externo, saturação de banco ou dependência downstream
