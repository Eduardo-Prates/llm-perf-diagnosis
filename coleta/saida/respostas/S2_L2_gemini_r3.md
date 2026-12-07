Há um gargalo claro de desempenho: embora o `http_req_duration` mediano seja baixo (**12,03 ms**), o **p90 (80,42 ms)**, o **p95 (86,87 ms)** e o **máximo (112,53 ms)** sobem fortemente e o threshold `p(95)<500` falhou. A latência alta ocorre exatamente quando o `http_req_waiting` sobe e a telemetria registra picos de **GC** (`70–121,5 ms`), **CPU** (até `95,7%`) e **atraso máximo do event loop** (`~70–83 ms`), enquanto `heap_used` cresce de forma quase linear de **46,6 MB para 1148,8 MB** (e `rss` de **112,1 MB para 1242,1 MB**) sem liberação efetiva ao fim do teste.

**Natureza arquitetural:** Vazamento de memória / retenção crescente de objetos no heap do Node.js, provocando pressão contínua de Garbage Collection (pausas/ciclos mais pesados à medida que o heap cresce) e contenção temporária no event loop e na CPU — não há saturação contínua de rede ou falha HTTP (`http_req_failed` = 0, `http_req_connecting` máximo de `0,36 ms`).

**O que os desenvolvedores devem investigar na rota `/api/rota-c`:**

* **Retenção de referências e caches sem limite:** arrays, maps, caches globais ou closures acumulando objetos por requisição (`~35–40 MB/s` de crescimento de heap).
* **Alocação excessiva de payloads ou buffers:** montagem de respostas grandes (`~47,4 MB` recebidos no total, `~31,8 KB` por requisição) ou buffers/strings intermediárias que pressionam o GC.
* **Listeners, promises pendentes ou streams não encerrados:** objetos mantidos vivos após o término da requisição.
* **Operações síncronas ou de CPU** em trechos acionados durante o processamento/GC que elevam `cpu_proc` e `el_delay_max`.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: vazamento de memória e pressão de garbage collection
* Confiança: alta
* Alternativas: contenção do event loop por carga de CPU, retenção em cache ou pool de recursos
