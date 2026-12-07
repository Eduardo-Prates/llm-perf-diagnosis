**Sim, há um gargalo severo de CPU / bloqueio do event loop na thread principal do Node.js.**

### Cruzamento de Métricas e Diagnóstico

* **Saturação do núcleo e event loop:** Entre `t=2.4s` e `t=30.3s`, `cpu_proc` fica cravado em ~100% (1 núcleo inteiro) e `elu` em `1.00`, com `el_delay_p50` entre 66 ms e 168 ms e `el_delay_p99` chegando a ~170 ms (e 1115 ms no pico inicial). Quando o tráfego cai em `t=31.3s`, `cpu_proc` despenca para 0,5% e `elu` para `0.00`.
* **Impacto na latência:** A mediana (`280,2 ms`) e o p95 (`288,6 ms`) do `http_req_duration` refletem fila/contenção sob ~37,7 req/s (com pico de `1846,5 ms`), enquanto `heap_used` (9–12,7 MB) e `gc` (poucos ms) descartam vazamento de memória ou pausas relevantes de garbage collection.
* **Natureza arquitetural:** Processamento síncrono intensivo em CPU (ou operações bloqueantes) na thread principal do Node.js serializa tarefas e atrasa callbacks, timers e I/O.

### O Que Investigar no Código

1. **Operações síncronas em `/api/rota-d`:** Busque loops pesados, serialização/desserialização de grandes payloads (`JSON.parse`/`JSON.stringify`), regex complexas (ReDoS), compressão/criptografia síncrona ou cálculos em memória.
2. **Acoplamento de CPU com I/O:** Verifique se middlewares, logs síncronos ou transformações de dados rodam no event loop antes/depois de chamadas assíncronas.
3. **Estratégias de mitigação:** Mova tarefas CPU-bound para `worker_threads` ou serviços/filas dedicados, otimize algoritmos/estruturas de dados e escale horizontalmente ou via cluster/workers aproveitando múltiplos núcleos.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: bloqueio de CPU / event loop
* Confiança: alta
* Alternativas: contenção de I/O ou pool de conexões, nenhuma
