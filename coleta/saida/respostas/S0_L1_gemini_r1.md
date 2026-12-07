Com base nas métricas do K6, **não há gargalo evidente** sob o nível de carga testado (~49,35 req/s com 50 VUs e ~1 s de intervalo entre iterações, totalizando 1.500 requisições sem falhas).

### Análise de Tempo de Resposta

* **Latência baixa e estável:** `http_req_duration` tem mediana de **11,29 ms**, `p(95)` de **13,48 ms** e média de **11,96 ms**, com pico máximo de **49,29 ms** (apesar do campo `thresholds` marcar `false`, o valor medido está bem distante de 500 ms).
* **Concentração em `waiting`:** Quase todo o tempo de requisição ocorre em `http_req_waiting` (média de **11,90 ms** e `p(95)` de **13,45 ms**), enquanto `connecting`, `sending` e `receiving` são residuais, indicando reuso eficiente de conexões.
* **Carga moderada e ritmada:** `iteration_duration` (~1.012 ms) sugere pausa fixa (~1 s) por VU, limitando a pressão concorrente real sobre o Node.js.

### O Que Investigar para Escalar com Segurança

Como a rota entrega ~31,8 KB por resposta (`47,7 MB / 1.500`), eventuais picos em `waiting` (até ~49 ms) podem crescer sob maior concorrência:

1. **Operações bloqueantes no Event Loop:** verifique serialização de payloads grandes (`JSON.stringify`), loops síncronos ou operações de CPU/crypto no thread principal.
2. **Latência de I/O externo:** inspecione consultas a banco, pools de conexão e chamadas HTTP/cache disparadas no handler de `/api/rota-a`.
3. **Alocação e GC:** monitore pressão de memória e pausas de Garbage Collection ao elevar VUs e remover pausas entre iterações.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: nenhum gargalo evidente
* Confiança: alta
* Alternativas: contenção de event loop ou I/O sob maior carga, latência de banco ou serialização de payload
