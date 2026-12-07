### Análise de Desempenho — `/api/rota-c`

**Não há gargalo crítico de desempenho** para a carga testada (`48,08 req/s`, `0%` de erro, `p95` de `86,87 ms` — bem abaixo de `500 ms`), mas existe um **salto claro de cauda** entre a mediana (`med = 12,03 ms`) e `p90` (`80,42 ms`) / `p95` (`86,87 ms`) / `max` (`112,53 ms`), além de um payload de resposta significativo (`~31,8 KB` por requisição: `47,4 MB / 1.491`).

A latência é dominada quase inteiramente por `http_req_waiting` (`med = 11,95 ms`, `p95 = 86,78 ms`), enquanto rede, conexão e transferência (`blocked`, `connecting`, `sending`, `receiving`) ficam abaixo de `0,4 ms` na média/p95 e `iteration_duration` gira em torno de `~1,02 s` (indicando *sleep/pacing* de `~1 s` por iteração).

#### Natureza Arquitetural e Onde Investigar

A bifurcação entre `med` (`~12 ms`) e `p90/p95` (`~80–87 ms`) sugere **processamento assíncrono ou I/O intermitente** (ex.: *cache miss* pontual, consulta lenta/contenção em banco ou serviço externo, ou bloqueio esporádico do *event loop* em Node.js).

* **Cache e consultas:** verificar *cache hit/miss* (Redis/memória) e queries/índices em banco que disparam apenas em parte das requisições.
* **Event loop e serialização:** monitorar *event loop lag* (`perf_hooks` / `monitorEventLoopDelay`) e o custo de serializar/montar respostas de `~32 KB` (ex.: `JSON.stringify` em objetos grandes ou *middleware* síncrono).
* **Pacing do K6:** conferir se o `sleep(1)` no script artificialmente limitou a pressão com até `50 VUs` (`vus` variou de `8` a `50` em `~31 s`).

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: latência de cauda intermitente em I/O ou event loop
* Confiança: média
* Alternativas: cache miss parcial; serialização de payload grande
