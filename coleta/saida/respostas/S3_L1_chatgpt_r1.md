## **Análise de desempenho**

**Não há evidências suficientes de um gargalo sistêmico de desempenho**, embora existam pontos que merecem investigação.

A métrica mais relevante é `http_req_duration`, que representa o tempo total da requisição:

- **Média:** 297,41 ms.
- **Mediana:** 280,25 ms.
- **P90:** 285,54 ms.
- **P95:** 288,63 ms.
- **Máximo:** 1.846,51 ms.

A proximidade entre P90, P95 e mediana indica um comportamento relativamente estável para a maioria das requisições. Entretanto, o tempo máximo de aproximadamente 1,85 segundo revela ocorrências isoladas de lentidão, que merecem investigação.

### **Diagnóstico arquitetural**

A métrica `http_req_waiting` apresenta praticamente o mesmo comportamento de `http_req_duration`, enquanto envio e recebimento dos dados são insignificantes. Isso indica que o tempo é predominantemente consumido enquanto o cliente aguarda a resposta do servidor.

Assim, caso exista oportunidade de otimização, os principais pontos de investigação são:

- **Lógica da aplicação Node.js:** operações síncronas, processamento excessivo ou bloqueio do Event Loop.
- **Banco de dados:** consultas lentas, ausência de índices, operações sequenciais desnecessárias ou contenção no pool de conexões.
- **Dependências externas:** chamadas HTTP síncronas ou serviços externos que aumentem o tempo de espera.

Há duas inconsistências que precisam ser verificadas: o P95 informado (288,63 ms) está abaixo do limite de 500 ms, mas o K6 registra o threshold como `false`; além disso, `http_req_failed` apresenta `value: 0`, apesar de indicar 1.180 falhas nos contadores. Os dados originais devem ser conferidos.

O teste também não apresenta métricas de CPU, memória ou banco de dados, impossibilitando identificar um componente específico como saturado.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: nenhum gargalo evidente
- Confiança: média
- Alternativas: processamento no servidor Node.js; acesso ao banco de dados ou dependências externas
