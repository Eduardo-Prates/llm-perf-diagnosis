Há um **gargalo moderado de tempo de resposta no servidor**, com picos pontuais na cauda.

### Análise das métricas

* **Tempo de espera no servidor (`http_req_waiting`):** concentra quase 100% da latência (`min` 47,7 ms, `med` 280,2 ms, `p95` 288,6 ms, `avg` 297,4 ms), indicando que o tempo gasto em rede (`connecting`, `sending`, `receiving`) é desprezível.
* **Cauda longa (`max` 1846,5 ms):** um pico isolado atinge ~1,85 s, sugerindo contenção momentânea ou pausa de processamento.
* **Vazão e carga:** com até 50 VUs, ~37,7 req/s e ~31,8 KB de resposta média (`37,5 MB` totais), a latência está estável entre `med` e `p95` (~280–289 ms), mas pode ser alta conforme o *SLA* da rota.

### Natureza arquitetural e investigação no código

O comportamento aponta para **espera de I/O externo** (banco de dados, *cache* ou APIs *downstream*) ou **bloqueio/saturação do *event loop* do Node.js** (incluindo serialização de *payloads* de ~32 KB ou *garbage collection* no pico).

O time deve investigar:

1. **Consultas e chamadas externas:** lentidão em *queries* SQL/NoSQL, falta de índices, *N+1* ou *pool* de conexões/HTTP saturado.
2. **Bloqueio do *event loop*:** operações síncronas, loops pesados, regex custosos ou montagem/serialização de grandes objetos JSON por requisição.
3. **Picos de latência (`max`):** *garbage collection*, *cold starts*, *lock* de banco ou contenção em fila interna durante o teste.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: latência de I/O ou bloqueio do event loop
* Confiança: média
* Alternativas: contenção de pool de conexões ou gargalo de serialização/GC
