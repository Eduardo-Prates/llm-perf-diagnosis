**Avaliação: não há gargalo de saturação evidente, mas há uma latência base alta e uma cauda com outliers.**

**O que os números mostram**
- **Tempo dominado pelo servidor:** `http_req_waiting` (média 297 ms) é praticamente todo o `http_req_duration`. Rede, TLS, envio e recebimento somam menos de 0,2 ms, então o tempo está no processamento da aplicação.
- **Distribuição muito estreita:** mediana 280 ms, p90 285 ms, p95 288 ms. Sob saturação, a latência cresceria com os VUs e o p95 se afastaria da mediana. Aqui o custo parece fixo por requisição, não dependente da concorrência.
- **Sem erros:** 100% de checks, 0% de falhas, e o threshold `p(95)<500` não foi violado (`false` = não estourou).
- **Throughput limitado pelo teste:** 50 VUs com iteração de ~1,3 s (≈ 280 ms + `sleep(1)`) dão cerca de 38 req/s, que é o observado. Isso indica que o limite é a carga gerada, não o servidor.
- **Cauda isolada:** o máximo de 1,85 s é muito distante do p95. Cabe a eventos pontuais, como pausa de GC, warm-up, cold start de pool de conexões ou bloqueio momentâneo do event loop. O mínimo de 47 ms sugere um caminho rápido ocasional, como cache hit.

**Natureza arquitetural provável:** latência fixa de dependência síncrona/I/O, como uma chamada externa, uma query pesada ou um `sleep`/delay explícito na rota. A rota gasta ~280 ms por requisição independentemente da carga.

**O que investigar no código**
1. Chamadas a banco, APIs externas ou filas dentro do handler. Verifique se são sequenciais e poderiam ser paralelizadas (`Promise.all`), cacheadas ou indexadas.
2. Delays artificiais, loops ou operações CPU-bound síncronas (JSON grande, criptografia, regex) que bloqueiem o event loop.
3. Tamanho do payload: `data_received` de ~37,5 MB em 1.180 respostas dá ~32 KB por resposta. Avalie paginação ou compressão.
4. Pool de conexões, cache e GC para explicar os picos de 1,8 s.
5. Repetir o teste com mais VUs (ou arrival-rate) para confirmar onde a saturação realmente começa.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Latência fixa de I/O ou dependência síncrona (sem saturação)
- Confiança: média
- Alternativas: Bloqueio do event loop por trabalho CPU-bound; Pool de conexões/cache/GC (causa dos outliers)
