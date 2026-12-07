Não há gargalo evidente nesta rota sob a carga testada.

**Análise das métricas**

- **Latência:** média de ~12 ms, mediana de 11,3 ms, p(95) de 13,5 ms. O threshold `p(95)<500` aparece como `false` no JSON, mas no K6 esse valor indica que o threshold **não foi violado**. Ele passou com folga de ~37x.
- **Cauda:** o máximo (49 ms) é ~4x a mediana, mas o p(95) fica colado na mediana. Isso aponta para outliers isolados (GC, aquecimento, jitter), não para degradação sistêmica.
- **Erros:** 0 falhas em 1.500 requisições, 100% dos checks passaram.
- **Composição do tempo:** `http_req_waiting` (TTFB) responde por ~99,5% da duração. Rede, conexão e TLS são desprezíveis, então o tempo é de processamento no servidor, e é baixo.
- **Throughput:** ~49,4 req/s com 50 VUs e `iteration_duration` ≈ 1 s. O teste tem um `sleep(1)` por iteração, então a taxa é limitada pelo script, não pela aplicação. Cada VU gera ~1 req/s.
- **Payload:** ~31,8 KB por resposta (47,7 MB / 1.500). É moderado e não pesa no tempo.

**Limitação importante**

O teste não esgotou capacidade. Com 50 VUs e think time de 1 s, a carga é leve. Ele mostra que a rota se comporta bem a ~50 req/s, mas não revela onde fica o ponto de saturação.

**O que os desenvolvedores podem fazer**

1. Rodar testes de estresse (rampa de VUs sem sleep, ou executor `constant-arrival-rate`) para achar o joelho da curva.
2. Monitorar durante o teste o event loop lag, CPU e heap do Node, para ver quão perto do limite o processo está.
3. Se houver uma meta de capacidade, validar a rota nesse patamar e com dados realistas (cache frio, volume de banco maior).

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: nenhum gargalo evidente
- Confiança: média
- Alternativas: saturação do event loop sob carga maior (não exercitada), I/O de banco de dados com dados em escala real
