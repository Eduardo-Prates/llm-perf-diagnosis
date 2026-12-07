Há um gargalo, e ele é de **CPU síncrona no event loop** (single thread saturada).

**Evidências cruzadas**
- Do servidor: de t=2s a t=30s o `cpu_proc` fica em ~100% (um núcleo) e o `elu` em 1.00. O `el_delay_p50` está entre 66 e 168 ms, então o loop está bloqueado continuamente. Quando a carga termina (t=31s), tudo cai a ~0%.
- Memória e GC não são o problema: o heap fica entre 9 e 12 MB, o RSS estável em ~80 MB e o GC consome menos de 4 ms por intervalo. Não há vazamento nem pressão de GC.
- Do K6: com 50 VUs, a latência típica é ~280 ms (med/p95 ≈ 280/289 ms), mas o throughput é de só ~38 req/s. Os 50 VUs não geram carga proporcional: as iterações levam ~1,28 s, com um sleep de ~1 s embutido, o que sugere que o teste está limitado pelo servidor.
- A latência está em `http_req_waiting` (≈ `http_req_duration`). Conexão, TLS, envio e recebimento são desprezíveis, então o tempo é gasto dentro da aplicação, e não na rede.
- A distribuição é compatível com fila: o custo de serviço por requisição (~25 ms de CPU, estimado por 1 núcleo ÷ ~38 req/s) é bem menor que os ~280 ms observados, o que indica espera na fila do loop. O mínimo de 47 ms e o máximo de 1,8 s (durante o ramp-up, com o atraso de 1,1 s em t=1,2s) reforçam isso.

**Natureza arquitetural**
O trabalho da rota é CPU-bound e executa na thread principal, serializando todas as requisições. Escalar VUs só aumenta a fila. O teste passa nos checks (0% de falhas) e o threshold p(95)<500 foi atendido, mas a folga é ilusória: com mais carga a latência cresce linearmente.

**O que investigar no código**
- Laços, parsing/serialização de JSON grande, regex, criptografia ou compressão síncronas (`crypto.pbkdf2Sync`, `JSON.stringify` de payloads grandes, `zlib` sync).
- Operações `*Sync` ou ordenações/transformações de grandes volumes de dados na rota.
- Mitigações: mover o trabalho para `worker_threads` ou fila de jobs, usar `cluster`/múltiplas instâncias, cachear resultados, paginar/streamar, e otimizar o algoritmo. Um profile (`--cpu-prof` ou `clinic flame`) apontaria a função exata.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Event loop bloqueado por trabalho CPU-bound síncrono (single-thread saturada)
- Confiança: alta
- Alternativas: Algoritmo ineficiente (complexidade alta) na própria rota; Falta de escalonamento horizontal (instância única/sem cluster)
