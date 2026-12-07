Há um gargalo, e ele tem uma assinatura muito característica.

**Evidências**

- **Latência quase constante:** min 512 ms, mediana 521 ms, p95 529 ms, max 552 ms. A dispersão é de apenas ~40 ms (cerca de 7%). Sob 50 VUs concorrentes, uma fila ou contenção real faria a cauda se abrir.
- **Tempo dominado pelo servidor:** `http_req_waiting` (TTFB) ≈ 522 ms responde por ~99,98% da duração. Conexão, envio e recebimento somam menos de 0,1 ms, então rede e payload não são o problema.
- **Piso de ~512 ms:** nenhuma requisição foi mais rápida que isso, mesmo com baixa contenção. Isso indica um custo fixo por requisição, não carga.
- **Throughput limitado pelo teste:** `iteration_duration` ≈ 1.522 ms, ou seja, 522 ms da requisição + ~1.000 ms de `sleep(1)`. Com 50 VUs, a taxa teórica é 50/1,52 ≈ 33 req/s, exatamente o observado (32,8). O sistema não saturou: o teste é *closed-model* e o gargalo de vazão é do próprio script.
- **Sem erros:** 0% de falhas e 100% dos checks passam. O threshold p(95)<500 ms foi violado (529 ms), embora o JSON o marque como `true`; vale conferir a semântica do campo, pois nesse formato `true` costuma indicar threshold *falhando*.

**Diagnóstico arquitetural**

Latência de ~500 ms fixa e independente da concorrência sugere uma **espera assíncrona fixa (I/O-bound ou atraso artificial)**: uma chamada a serviço/banco externo de latência estável, um `setTimeout`/sleep, polling com intervalo fixo ou retry com backoff. Se fosse CPU-bound bloqueando o event loop, a latência cresceria com os VUs e a variância seria muito maior.

**O que investigar no código**

1. `setTimeout`, `sleep`, `await new Promise(r => setTimeout(...))` ou delays simulados na rota.
2. Chamadas a APIs/bancos externos: timeouts, SLA do provedor, queries lentas ou sem índice.
3. Chamadas sequenciais independentes que poderiam usar `Promise.all` (ex.: 5 × 100 ms).
4. Oportunidades de cache (Redis/memória) para respostas repetidas.
5. Payload de ~31,8 KB por resposta: verificar compressão e necessidade de todos os campos.
6. Teste adicional: aumentar VUs/usar `constant-arrival-rate` para achar o ponto de saturação real.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Latência fixa de I/O externo/espera assíncrona (ex.: delay ou chamada sequencial bloqueante)
- Confiança: média
- Alternativas: Chamadas sequenciais encadeadas a dependências; Atraso artificial/simulado (sleep/setTimeout)
