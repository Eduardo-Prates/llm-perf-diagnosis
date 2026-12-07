**Não há gargalo de CPU ou saturação do *event loop* no processo Node.js**, mas há um **gargalo de latência por espera de I/O externo/assíncrono** que estoura o limiar de `p(95) < 500 ms` (valor `true` indica violação do *threshold* no K6).

### Cruzamento de métricas e telemetria

* **Latência concentrada em espera:** `http_req_duration` tem média de **522 ms** (mínimo de **512,3 ms**, p95 de **529,4 ms**), quase inteiramente em `http_req_waiting` (**521,9 ms**). Rede (`connecting`, `sending`, `receiving`) é desprezível (menos de 0,1 ms).
* **Processo Node.js ocioso:** `cpu_proc` fica entre **0,6% e 7,0%**, `elu` é baixíssimo (**0,00–0,06**) e `el_delay_p50` permanece em **0,1–0,2 ms** (`max` de **4,4 ms**), provando ausência de bloqueio síncrono severo ou pressão de GC (**0–3,1 ms**/s).
* **Concorrência moderada:** 50 VUs geram ~32,8 req/s (`iteration_duration` ~1.523 ms, sugerindo ~1 s de *sleep* entre requisições). O piso de ~512 ms aponta para latência fixa/inevitável de dependência externa ou fila fora do *event loop*. *Nota:* `rss` subiu de **75,9 MB** para **99,9 MB**; vale monitorar em testes mais longos.

### O que investigar no código

1. **Chamadas I/O em `/api/rota-b`:** audite consultas ao banco de dados, chamadas HTTP a serviços externos, filas ou operações de disco/criptografia offloadadas ao *worker pool*.
2. **Sequenciamento e *timeouts*:** verifique *awaits* sequenciais desnecessários que somam latências, índices ausentes em queries ou *retries*/esperas artificiais.
3. **Pools e contenção externa:** inspecione limites de *connection pool* (DB/HTTP) ou bloqueios no serviço *downstream* sob ~33 req/s.
4. **Crescimento de RSS:** verifique *buffers* nativos, *caches* sem *TTL* ou retenção de objetos fora do *heap* V8.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: latência de I/O externo ou dependência downstream
* Confiança: alta
* Alternativas: contenção de pool de conexões ou locks externos; vazamento gradual de memória nativa (RSS)
