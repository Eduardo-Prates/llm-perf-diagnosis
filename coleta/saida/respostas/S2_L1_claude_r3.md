**Avaliação: não há gargalo crítico, mas há um sinal de serialização que tende a escalar mal.**

**O que os números mostram**
- Zero falhas, todos os checks passaram e o limiar p(95)<500ms foi respeitado com folga (p95 ≈ 87ms).
- O custo base é de ~10ms (mínimo 10,0ms, mediana 12ms).
- A latência está quase toda em `http_req_waiting` (média 23,2 de 23,3ms). Rede, TLS e conexão são desprezíveis, então o tempo está no servidor.
- A distribuição é muito assimétrica: mediana de 12ms contra p90 de 80ms e máximo de 112ms.
- `iteration_duration` ≈ 1010ms indica `sleep(1)` por iteração. Com os VUs sincronizados, as requisições chegam em rajadas.

**Interpretação**
O máximo de ~112ms equivale a cerca de 11 vezes o custo base de 10ms. Isso é o padrão clássico de fila: uma rajada de ~10 requisições simultâneas atendidas uma após a outra, onde a última espera as demais. Se o trabalho fosse realmente paralelo, a latência ficaria próxima de 12ms mesmo sob rajada. O comportamento sugere um recurso efetivamente serial, com capacidade teórica de ~100 req/s (1000ms ÷ 10ms). Em 50 req/s isso ainda é tolerável, mas a latência de cauda cresceria rapidamente com mais carga.

**O que os desenvolvedores devem investigar**
1. Trabalho síncrono e CPU-bound no handler, que bloqueia o event loop: `JSON.parse`/`stringify` grandes, criptografia ou hash síncronos, loops, regex, `fs.*Sync`. Perfilar com `--cpu-prof` ou clinic.js, e medir o event loop lag com `perf_hooks.monitorEventLoopDelay`.
2. Tamanho do pool de conexões (banco, Redis, HTTP agent), incluindo `maxSockets` e pool pequeno ou unitário.
3. Locks, mutexes ou filas internas (por exemplo, `await` sequencial em um loop onde caberia `Promise.all`).
4. Se os ~10ms fixos são um atraso simulado (`setTimeout`) ou uma chamada externa de latência constante.

Para confirmar, rodar novo teste sem `sleep` ou com taxa constante (`constant-arrival-rate`) e observar se a latência cresce linearmente com a concorrência.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Serialização por event loop bloqueado (trabalho síncrono por requisição)
- Confiança: baixa
- Alternativas: Pool de conexões/recurso compartilhado limitado; latência fixa de dependência externa (sem gargalo real)
