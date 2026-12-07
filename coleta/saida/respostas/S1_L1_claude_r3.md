Há um gargalo, e ele tem uma assinatura muito clara: **latência fixa e artificialmente estável, não saturação de recursos**.

**O que os números mostram**

- A latência fica praticamente cravada em ~520 ms (min 512, mediana 521, p95 529, max 552). A dispersão é de apenas ~40 ms entre mínimo e máximo, o que é incomum para uma API sob 50 VUs.
- O tempo está quase todo em `http_req_waiting` (TTFB ≈ 522 ms). Conexão, envio e recebimento somam menos de 0,1 ms: rede e serialização estão descartadas.
- A taxa é de ~32,8 req/s, com 50 VUs e `iteration_duration` ≈ 1,52 s. Isso indica um `sleep(1)` no script e uma latência de ~520 ms por requisição, ou seja, o teste é *closed model* e a taxa é limitada pelo próprio tempo de resposta.
- Não há degradação sob carga (sem cauda longa, sem erros, 0% de falhas). Se houvesse contenção ou fila, o p95/p99 se afastaria da mediana.
- O threshold `p(95)<500` passou como `true`, mas o p95 real é 529 ms. Isso sugere que o resultado do threshold está invertido ou mal interpretado e deve ser conferido.
- Cada resposta tem ~31,8 KB (31,8 MB / 1000), um payload moderado, que não explica 520 ms.

**Natureza arquitetural**

O padrão aponta para um **atraso constante embutido no caminho da requisição**: uma espera de ~500 ms (timer, `setTimeout`/sleep, polling, retry com backoff fixo) ou uma chamada síncrona a dependência externa com latência determinística (serviço terceiro, query com custo constante). Não parece bloqueio do event loop, pois nesse caso a latência cresceria com a concorrência.

**O que investigar no código**

1. Buscar `setTimeout`, `sleep`/delays simulados, `await` de promessas com timer na rota.
2. Chamadas HTTP/RPC a serviços externos e seus timeouts.
3. Queries de banco com `pg_sleep`, índices ausentes ou N+1 com custo estável.
4. Chamadas sequenciais que poderiam ser paralelizadas (`Promise.all`) ou cacheadas.
5. Testar com mais VUs (200+) para ver se a latência se mantém, o que confirma que o atraso é fixo e não de capacidade.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Latência fixa induzida (espera/I/O externo determinístico)
- Confiança: média
- Alternativas: Dependência externa lenta (I/O síncrono sequencial); Query de banco de custo constante
