### Análise de Desempenho (`/api/rota-d`)

Em milissegundos, o teste (1.180 requisições, 100% status 200, pico de 50 VUs, ~37,7 req/s) **não violou o threshold** (`p(95)<500: false` no K6 indica que o limite não foi estourado). Contudo, há **latência base elevada e uniforme** (`med`: 280,2 ms, `p90`: 285,5 ms, `p95`: 288,6 ms, `avg`: 297,4 ms) com **pico de cauda** (`max`: 1.846,5 ms) e variação ampla (`min`: 47,7 ms).

Quase 100% da duração está em `http_req_waiting` (~280–297 ms), enquanto conexão, envio e recebimento são desprezíveis. A diferença de ~1 s entre `iteration_duration` (mediana 1.281 ms) e `http_req_duration` indica *sleep* ou processamento fora da requisição.

### Diagnóstico Arquitetural

A compressão estreita entre mediana e p95 (~280–289 ms) aponta para um **custo fixo de I/O externo ou contenção de CPU/event loop** sob carga concorrente, somado a **picos pontuais de cauda** (~1,85 s) típicos de *garbage collection*, contenção de *pool* ou lentidão intermitente em dependência. O volume de resposta (~31,8 KB/req; ~1,2 MB/s) também adiciona serialização e tráfego.

### O que Investigar no Código

* **Dependências externas e banco:** meça o tempo de *queries*, *locks*, chamadas HTTP/RPC e ausência de índices ou *N+1*.
* **Event loop e CPU:** verifique operações síncronas, regex pesadas, loops grandes ou serialização de *payloads* de ~32 KB.
* **Pools e GC:** inspecione tamanho de *connection pool* (DB/HTTP), *timeouts*/retries e pausas de *garbage collection* na origem do `max` de 1,85 s.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: latência de I/O externo ou contenção no event loop
* Confiança: média
* Alternativas: contenção de pool de conexões ou GC, serialização de payload excessivo
