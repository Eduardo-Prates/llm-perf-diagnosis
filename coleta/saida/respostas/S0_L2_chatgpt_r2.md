## **Análise de desempenho**

**Não há evidências de um gargalo de desempenho no processo Node.js durante o teste.** A rota `/api/rota-a` apresentou tempos de resposta baixos: média de **11,96 ms** e percentil 95 de **13,48 ms**, com 1.500 requisições concluídas e todas retornando HTTP 200.

O consumo de recursos reforça essa conclusão:

- **CPU:** permaneceu muito baixa, aproximadamente entre 1,5% e 3,2% na maior parte do teste.
- **Event Loop:** utilização entre 1% e 2%, sem sinais de saturação. O atraso p99 ficou geralmente abaixo de 1 ms.
- **Memória:** heap oscilando entre 8 e 12 MB, sem crescimento contínuo relevante. O RSS estabilizou próximo de 78 MB.
- **GC:** impacto insignificante, com pausas inferiores a 1 ms na maioria das amostras.

O tempo de espera (`http_req_waiting`, média de 11,90 ms) representa praticamente toda a duração da requisição. Caso exista alguma oportunidade de otimização, vale investigar operações de I/O, como consultas ao banco de dados, chamadas a APIs externas, contenção no pool de conexões ou middleware. Entretanto, os dados não demonstram que essas operações estejam causando um problema.

Há também uma inconsistência: o percentil 95 de 13,48 ms deveria satisfazer o threshold `p(95)<500`, mas o K6 o marcou como falso. É necessário conferir a configuração efetiva do threshold e as unidades utilizadas.

Por fim, 50 usuários virtuais durante aproximadamente 30 segundos, gerando cerca de 49 requisições por segundo, não são suficientes para determinar a capacidade máxima. Recomenda-se um teste de escalabilidade com aumento progressivo da carga e duração maior.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: nenhum gargalo evidente
- Confiança: alta
- Alternativas: I/O externo ou banco de dados; latência de rede
