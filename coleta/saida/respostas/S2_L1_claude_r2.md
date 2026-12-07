**Avaliação:** não há gargalo crítico, mas há um sinal de contenção latente.

**O que os números mostram**
- Zero falhas, 100% de checks e p95 de 87 ms (limite de 500 ms respeitado).
- A distribuição é bimodal: o mínimo é ~10 ms, a mediana ~12 ms, mas p90 e p95 ficam em 80-87 ms e o máximo em 112 ms. A média (23 ms) fica bem acima da mediana, então ~85% das requisições são rápidas e ~15% são ~7x mais lentas.
- O tempo está quase todo em `http_req_waiting` (servidor). Conexão, TLS, envio e recebimento são desprezíveis, então a rede não é o problema.
- Resposta de ~32 KB por requisição (47,4 MB / 1491).
- As iterações são muito uniformes (~1010 ms), com `sleep(1)` e VUs sincronizados. Isso gera rajadas de requisições simultâneas.

**Diagnóstico**
O piso fixo de ~10 ms de serviço e os picos em múltiplos dele (máx. ≈ 11 × 10 ms) sugerem enfileiramento serial: cada requisição da rajada espera as anteriores. Em Node, isso aponta para trabalho síncrono bloqueando o event loop ou para um recurso de capacidade 1 (lock, pool pequeno). Na carga média, a concorrência real é de ~1 requisição em voo, então o teste não saturou o sistema e o "joelho" da curva ainda não apareceu.

**O que investigar no código**
- Operações síncronas na rota: loops pesados, `JSON.stringify/parse` de payloads grandes, `fs.*Sync`, `crypto` síncrono, regex custosa.
- Tamanho e montagem da resposta de 32 KB: paginação, projeção de campos, compressão, cache.
- Tamanho do pool de conexões do banco e queries sequenciais ou N+1.
- Mutex, filas ou chamadas externas serializadas.
- Medir `monitorEventLoopDelay` (perf_hooks), gerar flamegraph (`clinic flame` ou `--cpu-prof`) e repetir o teste com `constant-arrival-rate` ou `ramping-arrival-rate` para achar o ponto de saturação.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Bloqueio do event loop / enfileiramento serial (trabalho síncrono de CPU)
- Confiança: média
- Alternativas: Pool de conexões/banco limitado; custo de serialização de payload grande (~32 KB)
