Não há gargalo de desempenho evidente nesses dados.

**Evidências**

- **Latência baixa e estável:** média de ~12 ms, mediana de 11,3 ms, p95 de 13,5 ms. O p95 é ~37x menor que o limite de 500 ms.
- **Sem erros:** 1500 de 1500 requisições com status 200 (`http_req_failed` = 0).
- **Cauda curta:** o p95 está apenas ~19% acima da mediana. Só o máximo (49 ms) destoa, e é um outlier isolado, provavelmente aquecimento (JIT, cache), GC ou ruído de rede.
- **Tempo concentrado no servidor:** `http_req_waiting` (~11,9 ms) responde por quase toda a duração. Conexão, TLS, envio e recebimento são desprezíveis, então a rede não interfere.

**Ressalva importante:** o teste não exerce pressão real. Com 50 VUs e ~1 s de sleep por iteração (`iteration_duration` ≈ 1012 ms), a taxa é de ~49 req/s, que é constante e imposta pelo próprio teste. O sistema não foi levado ao limite, então não dá para saber onde ele satura. Os números provam que a rota é rápida sob carga leve, não que escala.

**Observação sobre o threshold:** `"p(95)<500": false` no JSON do K6 significa que o threshold **não foi violado** (false = sem falha). Vale confirmar no relatório, pois a leitura inversa seria enganosa.

**O que os desenvolvedores podem fazer**

1. Rodar um teste de estresse ou rampa (ramping VUs/arrival rate, sem sleep) até a latência degradar, para achar o ponto de saturação.
2. Monitorar CPU, memória, event loop lag e GC do Node durante o teste.
3. Verificar o payload: ~31,8 KB por resposta (47,7 MB / 1500). Se crescer com os dados, merece atenção.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: nenhum gargalo evidente
- Confiança: média
- Alternativas: saturação de CPU/event loop do Node sob carga maior (não exercitada), tamanho/serialização do payload
