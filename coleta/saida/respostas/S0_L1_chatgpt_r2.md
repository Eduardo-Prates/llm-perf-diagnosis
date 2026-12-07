## **Análise de desempenho**

**Não há evidência de um gargalo de desempenho significativo** nas condições testadas.

A rota apresentou tempos de resposta baixos:

- **Média:** 11,96 ms.
- **Mediana:** 11,29 ms.
- **P95:** 13,48 ms.
- **Máximo:** 49,29 ms.

Com 50 usuários virtuais, foram realizadas 1.500 requisições, com vazão de aproximadamente 49,35 requisições por segundo. Todas retornaram HTTP 200, e a taxa de falhas foi zero.

### **Análise arquitetural**

O principal componente do tempo de resposta é `http_req_waiting`, com média de 11,90 ms. Isso representa praticamente todo o tempo da requisição e corresponde ao intervalo até o recebimento do primeiro byte da resposta.

Já conexão, envio e recebimento apresentam tempos muito baixos. Portanto, caso exista algum custo relevante a investigar, ele provavelmente está no processamento do backend ou na espera por dependências, como banco de dados e serviços externos.

Os desenvolvedores podem investigar:

- Consultas ao banco de dados e possíveis problemas de indexação ou pool de conexões.
- Operações síncronas ou processamento bloqueante no event loop do Node.js.
- Chamadas a serviços externos e middlewares executados durante a requisição.

A duração média das iterações, próxima de um segundo, não significa que a rota demora um segundo para responder: provavelmente inclui alguma espera configurada no cenário de teste.

**Ressalva:** existe uma inconsistência nos resultados: o threshold `p(95)<500` aparece como `false`, embora o P95 informado seja 13,48 ms. É necessário verificar a configuração e a saída original do K6. Também seria interessante aumentar gradualmente a carga para identificar o ponto de saturação.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: nenhum gargalo evidente
- Confiança: alta
- Alternativas: processamento no backend; latência de banco de dados ou serviços externos
