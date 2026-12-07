**Avaliação:** há um gargalo claro, e ele está no processamento do servidor, não na rede nem na memória.

**Evidências cruzadas**
- Durante todo o teste (~30 s), `cpu_proc` ≈ 100% e `elu` = 1.00. O processo satura exatamente um núcleo, e o `cpu_proc` nunca passa de 100%, então o trabalho está na thread principal. Quando a carga termina, a CPU cai para ~0%, sem trabalho residual.
- O atraso do event loop é enorme: p50 de 67 a 93 ms e p99 de ~170 ms. Um loop saudável fica abaixo de 1 ms, como se vê após o teste (0,2 ms).
- Pela lei de Little, 37,7 req/s × 0,297 s ≈ 11 requisições simultâneas em atendimento. Com ~26 ms de CPU por requisição (100% ÷ 37,7 req/s), 11 na fila × 26 ms ≈ 290 ms, o que bate com o `http_req_waiting` mediano de 280 ms. A latência é basicamente tempo de fila na thread única.
- Memória e rede estão descartadas. O heap fica em ~10 a 12 MB, o RSS é estável, o GC leva menos de 4 ms por amostra, e `blocked`/`connecting` são desprezíveis.
- O p95 (288 ms) é muito próximo da mediana, o que indica custo de CPU uniforme por requisição, e não um problema esporádico. O pico inicial (1,8 s, loop com 1115 ms de atraso em t=1,2 s) sugere partida a frio ou o tranco da rampa de 50 VUs.

**Natureza arquitetural:** o handler de `/api/rota-d` faz trabalho síncrono e intensivo em CPU na thread principal, e a aplicação roda em um único processo. Em carga, esse trabalho serializa todas as requisições. A taxa máxima observada é de ~38 req/s por núcleo, e a latência cresce linearmente com a concorrência.

**O que investigar no código**
1. Gerar um CPU profile (`--cpu-prof`, `clinic flame` ou `0x`) sob carga para achar a função dominante.
2. Procurar operações síncronas pesadas: hash/criptografia (`pbkdf2Sync`, bcrypt), loops grandes, regex, parsing ou serialização JSON de payloads grandes (as respostas têm ~32 KB), compressão ou renderização.
3. Mover esse trabalho para `worker_threads` ou um pool de workers, ou dividi-lo em lotes que cedem o controle ao loop.
4. Considerar cache ou memoização do resultado, e escalar horizontalmente com `cluster` ou várias réplicas.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Saturação da thread principal por trabalho síncrono CPU-bound (event loop bloqueado)
- Confiança: alta
- Alternativas: Ausência de paralelismo (processo único, sem cluster/workers); custo de serialização/compressão de payload
