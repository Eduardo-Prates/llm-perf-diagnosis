Há um gargalo, mas ele tem cara de **latência fixa introduzida no caminho da requisição**, e não de saturação de recursos.

**Evidências**

- **Latência quase constante:** min 512 ms, med 521 ms, p95 529 ms, max 552 ms. A dispersão é de apenas ~40 ms. Fila, contenção ou GC costumam gerar caudas longas, o que não aparece aqui.
- **O tempo está todo no servidor:** `http_req_waiting` (~522 ms) é praticamente igual a `http_req_duration`. Rede, TLS, conexão e transferência são desprezíveis (< 0,1 ms).
- **Piso próximo de 512 ms:** o mínimo é só ~10 ms menor que a média. Isso sugere um atraso quase fixo, com cerca de 500 ms somados a um trabalho real pequeno.
- **Sem degradação sob 50 VUs:** 0% de falhas e latência estável. A taxa de ~32,8 req/s decorre do próprio modelo do teste (50 VUs ÷ ~1,52 s por iteração, com ~1 s de sleep), e não de um limite do servidor. Com isso, o teste não mostra o ponto de saturação.
- **Threshold violado na prática:** o relatório marca `p(95)<500` como `true`, mas o p95 é ~529 ms. Verifique se o valor do JSON reflete "threshold violado" (no K6, `true` indica falha) e confirme o resultado de saída.

**Diagnóstico arquitetural**

Provável espera assíncrona fixa: uma chamada a dependência externa lenta, um `setTimeout` ou delay artificial, ou uma query com custo constante. Um CPU-bound no event loop com 50 VUs concorrentes tenderia a mostrar latência crescente e maior variância.

**O que investigar no código**

1. `setTimeout`, `sleep` ou delays simulados no handler.
2. Chamadas HTTP, RPC ou de banco, e seus timeouts e tempos individuais (traces/APM).
3. Chamadas sequenciais que poderiam ser paralelizadas (`Promise.all`).
4. Ausência de cache para dados que mudam pouco.
5. Payload: ~31,8 KB por resposta, o que sugere serialização de resposta grande. Vale checar paginação e compressão, embora o impacto medido seja baixo.

Para confirmar, repita o teste com carga crescente (ramping) e compare com 1 VU: se a latência permanecer ~520 ms, é atraso fixo.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Latência fixa de I/O assíncrono (dependência externa ou delay)
- Confiança: média
- Alternativas: Query de banco com custo constante; Delay artificial/simulado no handler
