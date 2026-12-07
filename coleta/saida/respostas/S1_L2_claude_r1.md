**Avaliação:** há latência anômala, mas não há saturação de recursos. O gargalo é de espera, não de processamento.

**Evidências cruzadas**
- A latência é muito estável: min 512 ms, mediana 521 ms, p95 529 ms, máximo 552 ms. A dispersão é de apenas ~7% entre o mínimo e o p95. Isso aponta para um **atraso fixo e determinístico** (algo como ~500 ms mais ~20 ms de trabalho real), e não para contenção.
- Quase todo o tempo está em `http_req_waiting` (521 ms). Envio, recebimento e conexão são desprezíveis, então a rede e o TLS estão descartados.
- No servidor, a CPU do processo fica em 1–7%, o ELU em 0,01–0,06, o atraso do event loop com p99 em torno de 1 ms, e o GC é irrelevante (~1 ms por segundo). O heap e o RSS crescem pouco (RSS de 76 para 100 MB), sem sinal de pressão.
- Throughput: 50 VUs com iteração de ~1,52 s (521 ms de requisição + 1 s de sleep) dá ~32,8 req/s. O sistema não degradou com a concorrência, a latência não cresceu com a carga e não há enfileiramento. O limite de p95<500 ms foi marcado como satisfeito no JSON, mas o p95 medido é 529 ms, o que é inconsistente. Vale conferir a configuração do threshold.

**Natureza arquitetural:** o processo fica ocioso enquanto cada requisição espera ~500 ms. Isso é típico de **latência de I/O externo sequencial ou de espera intencional/bloqueante assíncrona**, e não de trabalho de CPU.

**O que investigar no código**
1. `setTimeout`/`sleep`/delays artificiais ou simulados na rota.
2. Chamadas a banco, API ou serviço externo com latência de ~500 ms.
3. Chamadas `await` em série que poderiam rodar em paralelo (`Promise.all`).
4. Ausência de cache para dados repetidos.
5. Timeouts, retries ou backoff fixo embutidos em clientes HTTP ou de banco.
6. Tamanho da resposta: ~31,8 KB por requisição; verifique se é necessário.

Como a latência não varia com a carga, o teste não esgotou o sistema. Aumentar os VUs ou a taxa de chegada mostraria onde ele satura de fato.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Latência de I/O externo ou espera fixa (sem saturação de recursos locais)
- Confiança: média
- Alternativas: Chamadas assíncronas sequenciais que poderiam ser paralelizadas; Delay artificial ou simulado no código
