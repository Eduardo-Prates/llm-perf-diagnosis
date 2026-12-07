**Avaliação:** há um gargalo moderado, mas sem risco imediato. O threshold `p(95)<500` passou, e houve 100% de sucesso em 1180 requisições.

**O que os números mostram**
- Quase todo o tempo está em `http_req_waiting` (média de 297 ms). Conexão, envio e recebimento são desprezíveis (<0,2 ms), então a rede e o TLS estão fora de suspeita.
- A distribuição é muito estreita: mediana de 280 ms, p90 de 285 ms e p95 de 288 ms. Isso indica um custo quase fixo por requisição, e não uma degradação gradual por fila.
- O mínimo é de 47 ms e o máximo de 1,8 s. Há um piso de trabalho bem abaixo do platô e uma cauda curta e rara.
- `iteration_duration` (~1,28 s) menos a duração da requisição (~0,28 s) dá cerca de 1 s de `sleep` no script. Com 50 VUs, o teto de vazão é de ~38 req/s, que é exatamente o observado. A vazão foi limitada pela carga gerada, então **não se sabe onde o servidor satura**.
- As respostas têm ~32 KB, o que é razoável para 280 ms só de espera.

**Diagnóstico:** o platô de ~280 ms sugere um custo fixo no caminho da rota, mais provavelmente I/O a jusante (banco de dados ou serviço externo) executado em série.

**O que investigar no código**
1. Consultas ou chamadas HTTP sequenciais com `await` em cadeia ou em loop (N+1). Paralelizar com `Promise.all`, usar JOINs ou fazer batch.
2. Consultas sem índice, ou sem cache para dados pouco mutáveis (Redis, memoização).
3. Trabalho síncrono no event loop, como `JSON.stringify` de objetos grandes, loops pesados ou criptografia síncrona. Perfilar com `clinic.js` ou `--prof` e medir o event loop lag.
4. Tamanho do pool de conexões e pausas de GC, para explicar a cauda de 1,8 s.
5. Refazer o teste com carga crescente (ramping ou `constant-arrival-rate`) e sem `sleep`, para achar o ponto de saturação.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Latência fixa de I/O a jusante (consultas/chamadas sequenciais)
- Confiança: baixa
- Alternativas: Bloqueio do event loop por trabalho CPU-bound/serialização; Contenção de pool de conexões ou pausas de GC (explicando a cauda)
