### Diagnóstico de Desempenho

**Há um gargalo crítico e severo de vazamento de memória (memory leak) / retenção de heap com impacto secundário em GC e latência de cauda.**

No K6, a latência mediana (`http_req_duration` med = 12,0 ms) é baixa, mas a cauda sobe para `p(90)` = 80,4 ms, `p(95)` = 86,9 ms e `max` = 112,5 ms (quase 100% em `http_req_waiting`), falhando o threshold `p(95) < 500` apenas por configuração ou expectativa distinta, mas evidenciando picos claros.

Ao cruzar com a telemetria do Node.js (~48 req/s, `data_received` ~1,53 MB/s):

* **Crescimento contínuo e sem platô:** `heap_used` sobe linearmente de 46,6 MB para **1.148,8 MB** (~36 MB/s) e `rss` de 112,1 MB para **1.242,1 MB**, permanecendo em ~1.148 MB mesmo após o tráfego cair (`t=30.9s` a `31.9s`, `elu` ~ 0). Isso caracteriza objetos retidos no heap que não são liberados.
* **Picos de CPU e `el_delay_max` correlacionados ao GC:** Nos segundos com `gc` mais pesado (ex.: `t=04.9s` com 82,4 ms, `t=12.9s` com 117,5 ms, `t=14.9s` com 121,5 ms, `t=23.9s` com 111,4 ms), `cpu_proc` salta para 28%–90% e `el_delay_max` atinge 70–84 ms, alinhando-se às latências máximas/p90–p95 do K6 (~80–112 ms).

### O que investigar no código

1. **Estruturas acumulativas em memória:** arrays, `Map`/`Set` ou caches globais/em módulo sem evicção (TTL/LRU) ou limite de tamanho.
2. **Closures, listeners e timers:** event listeners (`emitter.on`), streams/buffers não drenados ou referências de requisição/resposta mantidas em callbacks/promises pendentes.
3. **Retenção de payloads grandes:** objetos ou respostas acumulados por requisição (`data_received` de ~47,4 MB no total).

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: vazamento de memória e pressão de garbage collection
* Confiança: alta
* Alternativas: cache sem limite ou retenção de payloads, contenção no event loop por GC/CPU
