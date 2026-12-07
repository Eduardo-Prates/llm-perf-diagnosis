Não há gargalo de desempenho evidente neste teste. O servidor operou muito abaixo da capacidade e a rota respondeu de forma estável.

**Métricas do K6**
- 1500 requisições, 0 falhas, 100% dos checks passaram.
- Latência: média de 11,9 ms, p95 de 13,5 ms e máximo de 49 ms. O threshold de p95<500 ms aparece como `false`, mas isso indica apenas que não foi violado, já que o p95 real é 37 vezes menor.
- Quase todo o tempo está em `http_req_waiting` (11,9 ms, ou seja, processamento no servidor). Conexão, TLS, envio e recebimento são desprezíveis.
- A carga é de 50 VUs com `iteration_duration` de ~1012 ms, o que sugere um `sleep(1)` por iteração. O resultado são ~49 req/s, um perfil leve.

**Telemetria do servidor**
- CPU do processo entre 1,5% e 4,8%, com ELU de 0,01 a 0,02. O event loop está praticamente ocioso.
- Atraso do event loop: p99 abaixo de 1,2 ms. O único pico (15 ms) ocorreu no primeiro segundo, compatível com warm-up.
- Heap de 8 a 12 MB, em dente de serra regular, e RSS estável em ~78 MB, sem tendência de vazamento. GC de ~0,3 ms por coleta, irrelevante.

**Cruzamento**
Cada requisição leva ~11 ms, mas consome pouca CPU: com 49 req/s e ~2% de CPU, são cerca de 0,4 ms de CPU por requisição. Os ~11 ms são, portanto, quase todos espera (I/O, como banco, serviço externo ou timer), não computação. Isso não é problema com a carga atual, pois o event loop não bloqueia enquanto espera.

**O que os dados não provam**
O teste não mostra o ponto de saturação. Com 50 VUs e `sleep`, a carga é baixa. Se a rota depender de um recurso externo (pool de conexões, banco), um limite poderia surgir apenas com mais concorrência. A latência mínima de 9 ms também sugere uma espera fixa ou um I/O de custo constante.

**O que investigar**
- Se os ~10 ms de espera são intencionais (`setTimeout`, chamada a serviço, query) ou evitáveis, e se há cache possível.
- Um teste de rampa ou stress, sem `sleep`, para encontrar o limite real e observar pool de conexões e filas.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: nenhum gargalo evidente
- Confiança: alta
- Alternativas: latência dominada por I/O externo (espera sem uso de CPU); limite de pool de conexões/recurso externo ainda não exposto pela carga baixa
