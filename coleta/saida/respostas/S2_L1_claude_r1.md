Analisando os dados, há sinais claros de um padrão de latência bimodal, e o teste em si tem limitações importantes.

**O que os números mostram**

- Mediana de 12 ms contra p(90) de 80 ms e p(95) de 87 ms. A média (23 ms) fica entre os dois grupos, o que indica duas populações de requisições: uma maioria rápida (~10-12 ms) e uma minoria lenta (~80-110 ms), com salto de cerca de 7x.
- Quase todo o tempo está em `http_req_waiting` (TTFB). Bloqueio, conexão, envio e recebimento são desprezíveis, então a rede e o TLS não são o problema; o tempo é gasto no servidor.
- Taxa de falha 0% e threshold de p(95)<500 ms atendido (o `false` no JSON indica que não foi violado). Em termos de SLA, não há problema.
- A carga real é baixa: ~48 req/s. Cada iteração dura ~1 s por causa de um `sleep(1)`, então 50 VUs não equivalem a 50 requisições simultâneas contínuas.

**Avaliação**

Não há gargalo severo, mas existe um comportamento suspeito: a cauda lenta de ~80-110 ms sob carga baixa. Isso aponta para contenção ou trabalho intermitente, não para saturação. Se a latência crescesse de forma contínua com os VUs, seria saturação de CPU; aqui o padrão é de saltos.

**O que investigar no código**

- Bloqueio do event loop: trabalho síncrono pesado (JSON grande, loops, criptografia, regex) que atrasa requisições concorrentes. O payload recebido é grande (~32 KB por resposta), então vale checar a serialização.
- Pool de conexões de banco ou cache: espera por conexão livre quando há concorrência, ou cache miss alternado com hit.
- Garbage collection: pausas por alocação intensa de objetos.
- Chamadas a serviços externos com latência variável.

**Limitações:** sem a distribuição por estágio de carga nem a correlação temporal, não dá para distinguir esses cenários. Recomendo medir o event loop lag, fazer profiling (clinic.js ou `--prof`) e repetir o teste com carga maior.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Contenção intermitente (cauda de latência bimodal)
- Confiança: baixa
- Alternativas: Bloqueio do event loop; Espera em pool de conexões/cache
