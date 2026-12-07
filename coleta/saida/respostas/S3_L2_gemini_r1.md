**Sim, há um gargalo claro de saturação de CPU / bloqueio do Event Loop.**

### Cruzamento de Métricas e Diagnóstico

Durante o teste (`t=02.4s` a `t=30.3s`), o processo Node.js opera com `cpu_proc` travado em **~100%** (1 núcleo saturado) e `elu=1.00`, enquanto o atraso do event loop (`el_delay_p50`) sobe de `0.1ms` para **66–169ms** (com pico inicial de `1115.1ms` e `http_req_waiting` máximo de `1846.5ms`). A latência está concentrada na espera (`p50` de `280.2ms` e `p95` de `288.6ms` para ~37,7 req/s e ~37,5 MB recebidos no total, ~31,8 KB/resposta).

A memória (`heap_used` entre `9,1MB` e `12,7MB`) e o `gc` (máximo de `3,9ms` no intervalo) estão saudáveis, descartando vazamento de memória ou pausas longas de GC. Ao fim do teste (`t=31.3s`), `cpu_proc` cai para `0,5%` e `elu` para `0.00`, confirmando que o gargalo é computacional na thread principal.

### O Que Investigar no Código

* **Operações síncronas e CPU-bound:** Busque `JSON.parse`/`JSON.stringify` em payloads grandes, regex pesados (*ReDoS*), loops intensivos, criptografia síncrona (`crypto.*Sync`) ou compressão na thread principal.
* **Serialização e middlewares:** Verifique middlewares de logging, validação ou transformação de dados executados a cada requisição em `/api/rota-d`.
* **Isolamento e escalabilidade:** Avalie mover tarefas pesadas para *Worker Threads* ou serviços dedicados, além de escalar horizontalmente/instâncias conforme os núcleos disponíveis.

*Verificação:* Repita o teste com profiling (`--cpu-prof` ou `clinic flame`) e confirme queda de `el_delay_p50` para menos de `5ms` e `elu` abaixo de `0.70` sob carga.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: saturação de CPU e bloqueio do event loop
* Confiança: alta
* Alternativas: serialização pesada de payload, contenção em thread principal por I/O síncrono
