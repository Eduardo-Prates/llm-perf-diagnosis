**Avaliação:** **Não há gargalo evidente** neste teste. Com 50 VUs e taxa estável de ~49,4 req/s (~30,4 s de duração, com `iteration_duration` próxima de 1 s indicando `sleep(1)`), a rota `/api/rota-a` respondeu com baixa latência (`med`: 11,3 ms, `p95`: 13,5 ms, `max`: 49,3 ms), 0% de falhas (`1500/1500` checks aprovados) e conexões reutilizadas (`http_req_connecting` e `blocked` residuais).

A threshold `p(95)<500` no export JSON merece conferência de configuração no script K6, pois 13,5 ms está muito abaixo de 500 ms. Quase todo o tempo (`~11,9 ms` médios) está em `http_req_waiting` (tempo de processamento/I/O no servidor).

### O que investigar para escalar com segurança

Embora saudável agora, vale inspecionar o código antes de aumentar a carga:

* **Tempo em `http_req_waiting`:** Verifique consultas ao banco, chamadas externas e uso de pool de conexões em cenários de maior concorrência.
* **Event loop e CPU:** Identifique operações síncronas, loops pesados ou serialização custosa de respostas de ~31 KB (`47,7 MB / 1500` requisições).
* **Alocação de memória e GC:** Avalie picos de heap e pausas de garbage collection ao escalar acima de ~50 req/s com payloads de ~31 KB.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: nenhum gargalo evidente
* Confiança: alta
* Alternativas: contenção de I/O ou pool de conexões sob maior carga, bloqueio do event loop por serialização/CPU
