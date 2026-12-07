Há um gargalo, mas **não é de CPU nem de event loop**: é um **vazamento de memória (acúmulo de objetos retidos no heap)**.

**Evidências cruzadas**

- **Heap cresce linearmente e sem queda.** Vai de 46 MB a 1.148 MB em ~30 s, cerca de 40 MB/s, ou ~0,8 MB por requisição (1.491 reqs). O RSS acompanha. O GC roda, mas não libera quase nada: tudo continua alcançável.
- **Quando o teste termina (t≥30,9 s), o heap fica em 1.148 MB.** Isso confirma a retenção: nada é liberado depois que a carga cessa.
- **CPU e ELU baixos** (ELU média ~0,1; mediana do delay do event loop ~0,1 ms). Não há saturação de CPU nem bloqueio sustentado.
- **O custo aparece em pausas de GC.** Os picos de cpu_proc (56–96%) coincidem com os ciclos de 3 GCs (~100–120 ms) e cada vez mais caros conforme o heap cresce. O el_delay_max de ~70–80 ms bate com as pausas stop-the-world.
- **Latência reflete isso de forma mascarada.** A mediana é de 12 ms, mas p90/p95 de 80–87 ms e máximo de 112 ms: a cauda corresponde às requisições que caem em pausas de GC. Com 8 VUs e sleep de ~1 s, a carga é leve (48 req/s), então o problema ainda não aparece nos thresholds.
- **Risco real:** em carga maior ou mais longa, o processo chegará ao limite do heap do V8 (~2–4 GB) e terminará com OOM, ou terá pausas de GC cada vez mais longas.

**O que investigar no código**

- Caches, Maps, arrays ou variáveis em escopo de módulo que crescem a cada requisição sem limite (TTL/LRU).
- Listeners ou closures acumulados (`emitter.on` sem `off`, timers/intervals não limpos).
- Buffers ou payloads grandes mantidos em memória, como logs, históricos ou resultados armazenados por requisição.
- Respostas muito grandes: ~32 KB recebidos por requisição, o que sugere montagem de dados volumosos em memória (considerar streaming/paginação).
- Use `--heapsnapshot` / Chrome DevTools, comparando 2 snapshots, para achar os retentores dominantes.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Vazamento de memória / retenção de objetos no heap
- Confiança: alta
- Alternativas: Alocação excessiva por requisição (pressão de GC), Cache em memória sem limite
