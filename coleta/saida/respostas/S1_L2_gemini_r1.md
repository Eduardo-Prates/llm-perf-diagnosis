### Cruzamento de Métricas e Diagnóstico

Não há gargalo de **CPU, Event Loop ou Garbage Collection** no processo Node.js, mas há um **gargalo de latência base / espera em dependência externa** que empurra `http_req_duration` para **~522 ms** (média/mediana, `p95` em **529,4 ms**, estourando um hipotético SLA de `< 500 ms`):

* **Processo ocioso sob carga:** Com 50 VUs (~32,8 req/s), `cpu_proc` fica entre **0,6% e 7,0%**, `elu` não passa de **0,06** e `el_delay_p99` fica abaixo de **1,1 ms** (pico de **4,4 ms** no início). O Node.js não está saturado nem bloqueando o event loop.
* **Tempo concentrado em `waiting`:** Quase 100% da duração da requisição está em `http_req_waiting` (**~521,9 ms**), com banda estreita (`min` 512,3 ms a `max` 552,0 ms), indicando espera previsível fora do event loop ativo do processo.
* **Memória:** `heap_used` oscila saudavelmente entre **9,2 MB e 17,8 MB** com coletas de lixo rápidas (`<= 3,1 ms`). O crescimento de `rss` (**75,9 MB → 99,9 MB**) é leve no teste curto, mas vale monitorar em testes longos.

### O que investigar no código

1. **Chamadas de rede / I/O externo:** Latência de API externa, microsserviço ou *round-trip* de rede/DNS/TLS para banco ou cache.
2. **Consultas ao banco e *locks*:** *Queries* lentas, *table scans*, contenção de *locks* ou espera por conexão no *pool*.
3. **Filas, semáforos ou atrasos intencionais:** Espera em fila interna/externa, *rate limiter* ou `setTimeout`/backoff em `/api/rota-b`.
4. **Crescimento de `rss`:** Alocações fora do V8 heap (buffers nativos, *addons* ou *streams*) caso o *RSS* continue subindo.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: espera em dependência externa ou I/O
* Confiança: alta
* Alternativas: contenção de banco ou pool de conexões; vazamento nativo fora do heap (RSS)
