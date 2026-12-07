## **Análise de desempenho**

**Não há evidências suficientes de um gargalo crítico de desempenho na rota&#x20;**`/api/rota-c`**&#x20;durante o teste realizado.** Os tempos de resposta estão relativamente baixos:

- **Média:** 23,28 ms.
- **Mediana:** 12,03 ms.
- **P90:** 80,42 ms.
- **P95:** 86,87 ms.
- **Máximo:** 112,53 ms.

O P95 abaixo de 100 ms indica que 95% das requisições foram respondidas rapidamente. Também não houve falhas HTTP: as 1.491 requisições retornaram status 200 e todos os checks passaram.

### **Análise arquitetural**

O principal componente do tempo de resposta é `http_req_waiting`, com média de 23,20 ms, praticamente todo o tempo gasto na requisição. Isso representa o tempo até o recebimento do primeiro byte da resposta (TTFB), geralmente associado ao processamento no servidor ou à espera por dependências.

Caso os desenvolvedores desejem otimizar esse tempo, vale investigar:

- **Acesso ao banco de dados:** consultas lentas, ausência de índices, consultas repetitivas ou excesso de operações.
- **Processamento Node.js:** operações síncronas que bloqueiam o Event Loop, processamento desnecessário e serialização de respostas.
- **Dependências externas:** chamadas a outros serviços que aumentem o tempo de espera.

A duração média das iterações, aproximadamente 1.024 ms, não deve ser confundida com o tempo de resposta HTTP, pois pode incluir pausas e outras operações do próprio script K6.

**Ressalva:** o relatório apresenta uma inconsistência: o threshold `p(95)<500` aparece como reprovado, embora o P95 informado seja 86,87 ms. É necessário verificar a configuração e o resultado original do K6.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: nenhum gargalo evidente
- Confiança: média
- Alternativas: espera em banco de dados ou serviço externo; processamento no Event Loop do Node.js
