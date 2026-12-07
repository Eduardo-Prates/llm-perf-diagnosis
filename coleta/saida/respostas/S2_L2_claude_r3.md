**Avaliação:** há um gargalo, mas não de latência nem de CPU. É um **vazamento de memória (memory leak)**.

**Latência vs. recursos:** o servidor não está saturado. Com ~48 req/s e 50 VUs, o p95 foi de 87 ms (limite de 500 ms respeitado), 0% de falhas e `elu` entre 0,05 e 0,30. O `cpu_proc` oscila, com picos até ~96% apenas durante o GC e sem relação com a carga.

**O problema real:** o `heap_used` cresce de forma linear e monotônica, de 46 MB para 1,15 GB (~38 MB/s, ou ~25 KB por requisição). O `rss` acompanha. O GC roda, mas **não recupera nada**: o heap nunca cai, ou seja, os objetos continuam alcançáveis. Os ciclos de GC maiores (3 coletas, 100–120 ms) coincidem com os picos de `el_delay_max` (~70–83 ms) e com os p90/p95 elevados (~80 ms) contra a mediana de 12 ms. A cauda de latência, portanto, vem de pausas de GC sobre um heap cada vez maior. Quando o teste termina, a memória permanece retida em 1,15 GB.

**Risco:** com a carga constante, o processo tende a atingir o limite do heap do V8 (~2–4 GB, conforme a versão e o hardware) ou o limite do container, resultando em OOM-kill e GC cada vez mais longo. O teste curto (~31 s) mascara isso.

**O que investigar no código:**
- Estruturas globais ou em escopo de módulo que só crescem (arrays, Maps, objetos usados como cache sem limite, TTL ou LRU).
- Listeners de eventos, timers ou intervals registrados por requisição e nunca removidos.
- Closures que retêm req/res ou payloads grandes.
- Buffers ou respostas acumulados em memória (ex.: logs, histórico, métricas com labels de cardinalidade alta).
- Clientes ou conexões criados por requisição sem liberação.

Para confirmar, use heap snapshots comparativos (`--inspect`, Chrome DevTools) ou `--heapsnapshot-signal`, e repita o teste por mais tempo.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Vazamento de memória (retenção ilimitada no heap)
- Confiança: alta
- Alternativas: Cache sem limite de tamanho/expiração; Alocação excessiva por requisição (pressão de GC)
