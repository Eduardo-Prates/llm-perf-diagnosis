### Avaliação de Desempenho e Gargalo

Os tempos de resposta são baixos em termos absolutos (`med` ~12,0 ms, `p(95)` ~86,9 ms, `max` ~112,5 ms, sem falhas HTTP), mas **há um gargalo de cauda/contenção** (`p(90)` ~80,4 ms e `p(95)` ~86,9 ms são mais de 6x maiores que a mediana de 12 ms).

* **Decomposição do tempo:** Quase toda a latência está em `http_req_waiting` (`med` ~11,95 ms, `p(95)` ~86,78 ms, `max` ~112,46 ms). Conexão (`connecting` ~0 ms, `blocked` ~0,003 ms mediano) e transferência (`sending`/`receiving` < 0,1 ms) são desprezíveis.
* **Perfil de carga e payload:** ~48,1 req/s com `vus_max` = 50 e `iteration_duration` médio de ~1.024 ms (indica `sleep(1)` por iteração). Cada resposta tem ~31,8 KB (`47.416.782` bytes / `1.491` requisições).

### Diagnóstico Arquitetural

O salto entre a mediana (~12 ms) e p90/p95 (~80–87 ms) sob carga moderada (48 req/s) sugere **contenção no *event loop* do Node.js ou saturação de recursos compartilhados** (como *pool* de conexões de banco/cache ou I/O síncrono), ou ainda **custos variáveis de serialização/consulta** conforme o volume de dados retornado (~31,8 KB médios). Nota: `"thresholds": { "p(95)<500": false }` no JSON do K6 indica apenas *threshold* não atendido/avaliado como falso na configuração do teste, não uma latência de 500 ms.

### O que Investigar no Código (`/api/rota-c`)

* **Bloqueio de *event loop*:** Operações síncronas de CPU, regex complexos ou serialização JSON pesada (`JSON.stringify`) em payloads grandes.
* **Contenção de I/O e *pools*:** Tamanho do *pool* de conexões (DB/Redis/HTTP), *locks* ou consultas N+1/sem índice que degradam em picos de concorrência.
* **Variabilidade de payload:** Se respostas maiores (~31,8 KB em média) elevam o tempo de processamento/serialização.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: contenção no event loop ou pool de I/O
* Confiança: média
* Alternativas: latência variável de consulta/serialização de payload, saturação de recurso externo (DB/cache)
