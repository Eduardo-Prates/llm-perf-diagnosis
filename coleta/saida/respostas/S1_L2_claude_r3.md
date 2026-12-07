Há um gargalo, mas ele não está no processo Node.js.

**Evidências cruzadas**

- A latência é quase constante: min 512 ms, mediana 521 ms, máx 552 ms. O p95 de 529 ms viola o threshold de 500 ms, e o relatório marca `p(95)<500` como `true`, o que parece inconsistente com o dado. Vale conferir.
- Quase todo o tempo está em `http_req_waiting` (521 ms, TTFB). Envio, recebimento e conexão somam menos de 0,1 ms.
- O servidor está ocioso: CPU do processo de 1 a 7% (mediana ~2,4%), ELU de 0,01 a 0,03, atraso do event loop com p99 em torno de 1 ms, GC desprezível e heap estável em 10–17 MB.
- A vazão é de 32,8 req/s com 50 VUs. Cada iteração dura ~1.522 ms, ou seja, 1 s de `sleep` do k6 mais ~521 ms de resposta. Os 50 VUs não saturam nada, e a latência não aumenta com a concorrência.

**Diagnóstico**

A latência é um piso fixo de ~512 ms, sem variância e sem consumo de CPU nem de memória. Isso indica espera em I/O: uma dependência externa lenta (banco, API de terceiros, fila) ou uma espera deliberada (`setTimeout`, `sleep`, retry com backoff fixo). Também pode ser uma chamada sequencial a vários serviços cuja soma dá ~500 ms. A ausência de degradação sob 50 VUs sugere que a dependência escala bem ou que o teste é leve demais para revelar contenção. O payload é de ~31,8 KB por resposta, o que não explica a latência.

**O que investigar no código**

1. Chamadas `await` encadeadas que poderiam rodar em paralelo (`Promise.all`).
2. Queries lentas, sem índice, ou chamadas HTTP externas dentro do handler. Meça cada uma com tracing (OpenTelemetry) ou timers.
3. Delays artificiais, timeouts ou retries com espera fixa de ~500 ms.
4. Falta de cache para dados repetidos.
5. Pool de conexões: com 50 VUs não satura, mas teste cargas maiores para achar o ponto de ruptura.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Latência de I/O externo / espera assíncrona (não CPU-bound)
- Confiança: média
- Alternativas: Delay artificial ou simulado no handler; Chamadas sequenciais que poderiam ser paralelizadas
