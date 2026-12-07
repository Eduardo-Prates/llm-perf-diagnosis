**Avaliação geral:** Não há gargalo crítico em produção para o volume testado (~48 req/s, 0% de erro e p95 em ~87 ms, bem abaixo de 500 ms), mas há **latência de cauda elevada** (`med` de 12 ms vs. `p90` de 80,4 ms, `p95` de 86,9 ms e `max` de 112,5 ms).

**Diagnóstico arquitetural:** Praticamente todo o tempo de requisição está em `http_req_waiting` (`med` 11,95 ms; `p95` 86,78 ms), enquanto rede, conexão e transferência são sub-milissegundos (`connecting` `p95` = 0 ms; `receiving` `avg` = 0,07 ms). A assimetria entre mediana baixa e cauda longa (~7x maior) indica **contenção no Event Loop do Node.js / bloqueio de CPU** ou **contenção de I/O / pool de recursos** quando a concorrência sobe (até 50 VUs). Além disso, cada resposta transfere ~31,8 KB (`47,4 MB / 1.491` requisições), o que pode amplificar custos de serialização ou *garbage collection* em picos.

**O que investigar no código:**

* **Bloqueio do Event Loop:** Procure operações síncronas ou CPU-bound no handler (`JSON.stringify` de payloads grandes, `JSON.parse`, loops pesados, regex complexas, criptografia ou compressão síncrona) e meça o *event loop lag*.
* **Acesso a banco e serviços externos:** Verifique queries lentas, ausência de índices, *locks* ou saturação de *connection pool* (ex.: pool pequeno para o pico de requisições concorrentes) e chamadas externas sem *timeout* ou com *retries*.
* **Alocação de memória e GC:** Avalie se payloads de ~32 KB por requisição geram pressão de heap e pausas de *garbage collection* durante rampas de VUs.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: contenção do event loop / bloqueio de CPU
* Confiança: média
* Alternativas: contenção de I/O e pool de conexões, pressão de garbage collection
