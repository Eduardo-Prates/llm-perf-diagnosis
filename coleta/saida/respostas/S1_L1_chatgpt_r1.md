## **Análise de desempenho**

**Há indícios de gargalo na etapa de processamento ou espera do servidor**, embora os dados não permitam identificar precisamente o componente responsável.

O principal indicador é o `http_req_waiting`, com média de **521,93 ms** e percentil 95 de **529,18 ms**. Esse tempo representa praticamente toda a duração da requisição (`http_req_duration`: média de 522 ms).

Em contrapartida, os tempos de envio (`http_req_sending`: 14,66 ms) e recebimento (`http_req_receiving`: 52,34 ms) são muito pequenos. Isso indica que a latência não parece estar concentrada na transferência de dados ou no estabelecimento da conexão, mas no período em que o cliente aguarda uma resposta do servidor.

Com 50 usuários virtuais, foram realizadas 1.000 requisições, com aproximadamente 32,8 requisições por segundo. Todas passaram pelo check de status 200.

### **O que investigar no código**

Os desenvolvedores devem investigar principalmente:

- **Consultas ao banco de dados:** queries lentas, ausência de índices, consultas N+1, bloqueios e saturação do pool de conexões.
- **Dependências externas:** chamadas a APIs ou serviços terceiros que adicionem latência ao processamento.
- **Processamento Node.js:** operações síncronas ou tarefas computacionalmente pesadas que bloqueiem o Event Loop.
- **Instrumentação:** utilizar APM ou tracing distribuído para identificar em qual etapa os aproximadamente 522 ms são consumidos.

Não é possível afirmar que há saturação causada pela concorrência sem comparar os resultados com testes executados em níveis menores de usuários virtuais.

**Atenção à consistência dos dados:** o p95 de 529,36 ms contradiz o threshold `p(95)<500` marcado como aprovado. Além disso, o tempo mínimo de recebimento negativo é inválido. Recomendo verificar o relatório original do K6.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: gargalo de latência no processamento do servidor (TTFB)
- Confiança: média
- Alternativas: espera em dependência externa/banco de dados; bloqueio do Event Loop por processamento síncrono
