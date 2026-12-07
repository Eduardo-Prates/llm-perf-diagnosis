## **Análise de desempenho**

**Não há evidências suficientes de um gargalo crítico na rota&#x20;**`/api/rota-c`**.** Os tempos de resposta HTTP estão baixos, mesmo com a execução chegando a 50 usuários virtuais (VUs).

O `http_req_duration` apresenta:

- **Média:** 23,29 ms.
- **Mediana:** 12,03 ms.
- **P90:** 80,42 ms.
- **P95:** 86,87 ms.
- **Máximo:** 112,53 ms.

A diferença entre mediana e percentis superiores indica alguma variação na latência, especialmente nas requisições mais lentas. Entretanto, os valores continuam relativamente baixos. Todas as 1.491 requisições retornaram status 200, sem falhas HTTP.

### **Interpretação arquitetural**

O tempo de `http_req_waiting` representa praticamente toda a duração da requisição (média de 23,21 ms). Isso indica que o tempo é consumido principalmente enquanto o servidor processa a solicitação e aguarda para enviar a resposta, e não durante o envio ou recebimento dos dados.

Não é possível determinar se existe lentidão em consultas ao banco, bloqueio do Event Loop ou chamadas externas apenas com essas métricas.

Também chama atenção a duração média das iterações: 1.023,91 ms, muito superior aos 23,29 ms das requisições. Isso sugere que o script de teste pode conter pausas (`sleep`) ou outras operações que não fazem parte do tempo de resposta da API.

**Pontos para investigação:** consultas SQL e índices, consultas N+1, pool de conexões, chamadas síncronas ou externas, operações que bloqueiam o Event Loop e custos de serialização da resposta.

**Inconsistência:** o resumo informa `p(95)<500: false`, embora o P95 apresentado seja 86,87 ms. É necessário verificar a configuração e a avaliação do threshold no relatório original.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: nenhum gargalo evidente
- Confiança: alta
- Alternativas: variabilidade de latência no processamento do servidor; espera artificial ou operações adicionais no script de carga
