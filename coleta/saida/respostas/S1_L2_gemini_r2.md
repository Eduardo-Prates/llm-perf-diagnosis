**Diagnóstico:** Há um gargalo externo/de I/O assíncrono (não de CPU ou Event Loop do Node.js).

### Cruzamento de Métricas

* **Latência vs. Espera:** `http_req_duration` tem média de **~522 ms** (`med ~521 ms`, `p95 ~529 ms`), e quase 100% disso está em `http_req_waiting` (**~521,9 ms**). Rede (`connecting`, `sending`, `receiving`) é sub-milissegundo e estável (50 VUs, 1.000 requisições, 0 falhas).
* **Recursos do processo Node.js:** `cpu_proc` fica baixo (**~0,6% a 7%**), `elu` é mínimo (**0,00 a 0,06**), `el_delay_p99` fica em torno de **0,4–1,1 ms** (pico inicial de 4,0 ms) e `gc` consome poucos milissegundos. O processo está ocioso esperando I/O, não bloqueado por CPU ou garbage collection.
* **Observação secundária:** `rss` sobe de **75,9 MB** para **99,9 MB** enquanto `heap_used` oscila entre ~9–18 MB, indicando leve crescimento de memória fora do heap (ex.: buffers/alocações nativas ou payloads de ~31,8 MB totais recebidos), mas sem impacto na latência atual.

### Natureza Arquitetural e Investigação no Código

A rota `/api/rota-b` provavelmente aguarda uma **dependência externa lenta ou serializada** (banco de dados sem índice/lock, API HTTP externa, fila, armazenamento ou `setTimeout`/delay artificial de ~500 ms).

O que investigar no código:

* **Chamadas externas e queries em `/api/rota-b`:** medir tempos de queries SQL/NoSQL, chamadas HTTP/gRPC e *timeouts* configurados.
* **Serialização acidental:** verificar loops com `await` sequencial em vez de `Promise.all` (com controle de concorrência), ou gargalo em *connection pool* de banco/HTTP.
* **Alocação fora do heap:** checar buffers grandes, streams ou respostas volumosas (~31,8 KB médios por resposta).

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: I/O externo ou dependência lenta (espera assíncrona)
* Confiança: alta
* Alternativas: contenção de pool de conexões; serialização indevida de promessas
