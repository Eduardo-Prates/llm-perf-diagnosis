**Sim, há um gargalo claro de desempenho**, embora a média de latência (`23.3 ms`) e `elu` baixo (`0.00–0.30`) escondam o problema principal:

1. **Correlação latência vs. recursos:** A latência mediana (`p50 = 12.0 ms`) é saudável, mas `p90` (`80.4 ms`), `p95` (`86.9 ms`) e `max` (`112.5 ms`) refletem picos de `http_req_waiting` (`max = 112.5 ms`). Nos logs, `heap_used` cresce de forma contínua e quase linear de `46.6 MB` para `1148.8 MB` (`rss` de `112.1 MB` a `1242.1 MB`, ~31.8 MB recebidos por requisição em `47.4 MB` totais). Nos segundos com coletas de lixo mais longas (`gc` de `73 ms` a `121.5 ms`), `el_delay_max` sobe para `67–84 ms` e `cpu_proc` salta para `56–95.7%`, alinhando-se à cauda de latência do K6.
2. **Natureza arquitetural:** Pressão contínua de alocação/retenção de memória no heap com pausas periódicas de Garbage Collection (GC) que bloqueiam o event loop e elevam CPU e latência de cauda, combinada a possível vazamento de memória (retenção progressiva do heap sem queda significativa após picos).
3. **O que investigar na rota `/api/rota-c`:**
* Acúmulo de objetos grandes em memória por requisição (ex.: buffers/arrays/payloads montados inteiros em vez de *streams* ou paginação).
* Estruturas globais ou caches sem limite/TTL (ex.: `Map`/`Set`/arrays em escopo de módulo), *listeners* de eventos não removidos ou closures retendo referências.
* Colete *heap snapshots* (`--heapsnapshot-signal` ou `/proc`) e perfil de CPU/GC antes, durante e após o teste para confirmar retenção residual.



### DIAGNÓSTICO ESTRUTURADO

* Classe principal: pressão de GC e retenção de memória no heap
* Confiança: alta
* Alternativas: vazamento de memória, contenção de CPU por garbage collection
