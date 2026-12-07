Há um gargalo, mas ele **não está no processo Node.js**: a latência é dominada por espera de I/O ou de uma dependência externa.

**Cruzamento das métricas**
- `http_req_waiting` (~522 ms) responde por praticamente todo o `http_req_duration`. Envio, recebimento e conexão somam menos de 0,1 ms, então a rede e o TLS não são o problema.
- A latência é quase constante: mín. 512 ms, mediana 521 ms, máx. 552 ms, com p95 em 529 ms. Sem cauda longa e sem degradação com a carga, o que aponta para um atraso fixo de ~500 ms por requisição (sleep, timeout ou chamada externa de latência estável), não para contenção ou saturação.
- O servidor está ocioso: CPU do processo entre 1% e 7% (nunca perto de 100%), ELU ≤ 0,06, atraso do event loop p99 em ~1 ms e GC desprezível (≤ 3 ms por segundo). O event loop não está bloqueado, então não é trabalho síncrono de CPU.
- Memória estável (heap 9–17 MB). O RSS sobe de 76 para 100 MB, mas sem padrão claro de vazamento.
- Throughput: 32,8 req/s com 50 VUs e 1,5 s por iteração. O limite vem do modelo de carga (50 VUs / ~1,52 s ≈ 33 req/s), não do servidor. Não há falhas, e os checks passam em 100%.
- O threshold `p(95)<500` aparece como `true` no JSON, mas o p95 medido foi 529 ms. Isso é inconsistente, e vale verificar como o K6 foi configurado ou se o JSON foi editado.

**Diagnóstico arquitetural**
Latência fixa dominada por espera, com recursos locais ociosos. É um gargalo de dependência ou I/O: uma chamada a serviço externo, consulta lenta ao banco, ou um delay deliberado.

**O que investigar no código**
- Chamadas externas ou queries na rota, medindo a duração de cada uma.
- `setTimeout`, `sleep` ou retries com espera fixa.
- Chamadas `await` sequenciais que poderiam rodar em paralelo (`Promise.all`).
- Ausência de cache para dados repetidos.
- Timeouts e pool de conexões da dependência.

Para confirmar, use tracing (OpenTelemetry) ou logs de tempo por etapa na rota. Vale também testar com mais carga, já que a ociosidade atual esconde o comportamento sob saturação.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Latência de I/O ou dependência externa (espera fixa, sem saturação local)
- Confiança: média
- Alternativas: Delay artificial (sleep/timeout) no código; Chamadas sequenciais ao banco ou serviço sem paralelismo
