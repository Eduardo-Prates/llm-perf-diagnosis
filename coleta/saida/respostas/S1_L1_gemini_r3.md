### Análise de Desempenho

**Há um gargalo de latência.** Embora 100% das requisições retornem status `200` e o throughput (~32,8 req/s) acompanhe 50 VUs com `iteration_duration` de ~1,52 s (indicando ~1 s de *sleep* no script e sem colapso visível nessa carga), o tempo de resposta tem piso elevado e estável em **~512 ms** (`min: 512,35 ms`, `med: 521,41 ms`, `p95: 529,36 ms`, `max: 551,97 ms`).

Quase todo esse tempo está em `http_req_waiting` (`avg: 521,93 ms`), enquanto `sending` (~0,015 ms), `receiving` (~0,052 ms), `connecting` (~0,009 ms) e `blocked` (~0,018 ms) são irrelevantes. A baixa dispersão (faixa estreita entre 512 ms e 552 ms) aponta para uma **espera fixa ou previsível no processamento/I/O do servidor** em cada requisição (cerca de 31,8 KB retornados por resposta).

### Diagnóstico Arquitetural e Onde Investigar

A natureza mais provável é **latência de I/O externo ou bloqueio no event loop do Node.js** durante o atendimento da rota:

* **Chamadas externas ou banco de dados:** verifique queries lentas, ausência de índices, *locks*, *round-trips* sequenciais (N+1) ou chamadas HTTP/gRPC síncronas/aguardadas sem paralelismo (`Promise.all`) nem cache.
* **Bloqueio de CPU / operações síncronas:** inspecione funções síncronas pesadas (`JSON.parse`/`stringify` em payloads grandes, serialização de ~31,8 KB, criptografia, compressão ou loops síncronos) que ocupam a *thread* principal.
* **Gargalos de pool ou espera artificial:** confira *timeouts*/retentativas ocultas, *connection pools* ou *delays* intencionais/legados no fluxo de `/api/rota-b`.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: latência de I/O externo ou bloqueio no event loop
* Confiança: média
* Alternativas: contenção de pool de conexões ou CPU síncrona no handler
