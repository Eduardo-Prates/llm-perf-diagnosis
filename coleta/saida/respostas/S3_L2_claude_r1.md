## Análise

**Há gargalo: o event loop do Node está saturado por trabalho síncrono que consome CPU.**

**Evidências cruzadas:**
- O processo usa ~100% de CPU (1 núcleo) e ELU = 1.00 durante todo o teste. Ao fim da carga, os dois caem a ~0. A CPU é o recurso limitante, e só há um núcleo em uso.
- O atraso do event loop fica em 66–170 ms (p50 e p99) mesmo com carga modesta. Isso indica que cada requisição bloqueia a thread principal por dezenas de ms, o que descarta I/O externo como causa.
- Memória e GC são irrelevantes: o heap fica em 9–12 MB, o RSS estável, e o GC gasta menos de 4 ms por intervalo. Não há vazamento nem pressão de GC.
- `http_req_waiting` responde por praticamente toda a latência (297 ms de 297,4 ms). Conexão, envio e recepção são desprezíveis, então a rede e o k6 não são o problema.
- A vazão é de ~37,7 req/s, o que corresponde a ~26 ms de CPU por requisição (1 núcleo ÷ 37,7). Com 50 VUs e `iteration_duration` próxima de 1,3 s (provável sleep de ~1 s), a latência de ~280 ms é a fila de requisições esperando a thread única, não o custo de uma requisição isolada. O mínimo de 47 ms confirma isso: sem fila, a requisição custa pouco.
- O p(95) de 288 ms passa no threshold (<500 ms), mas só porque a carga é baixa. Qualquer aumento de VUs escala a latência linearmente, e o teto de vazão já foi atingido (~38 req/s por processo).

**O que investigar no código de `/api/rota-d`:**
1. Computação síncrona pesada: loops grandes, regex complexas, criptografia síncrona (`pbkdf2Sync`, `bcrypt` sync), compressão, ordenações ou transformações sobre grandes volumes.
2. `JSON.parse`/`stringify` de payloads grandes. A resposta tem ~32 KB (37,5 MB ÷ 1180).
3. Qualquer chamada `*Sync` (fs, crypto, zlib).

**Mitigação:** mover o trabalho para `worker_threads` ou uma fila, usar versões assíncronas, cachear resultados, e escalar horizontalmente com `cluster` ou réplicas.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Bloqueio do event loop por trabalho CPU-bound síncrono (thread única saturada)
- Confiança: alta
- Alternativas: Serialização/parsing JSON pesado de payload grande; Capacidade insuficiente (processo único, sem escala horizontal)
