## **Análise de desempenho**

**Não há evidências de um gargalo de desempenho significativo** na rota `/api/rota-a` durante o cenário testado.

Os principais indicadores sustentam essa conclusão:

- **Tempo de resposta:** média de 11,96 ms e p95 de 13,48 ms. São valores baixos e demonstram pouca variação sob a carga aplicada.
- **CPU:** consumo entre aproximadamente 1,5% e 4,8%, indicando que o processamento não está próximo de saturar o núcleo disponível.
- **Event Loop:** utilização predominantemente entre 1% e 2%, com atraso p99 geralmente inferior a 1,2 ms. Portanto, não há sinais de bloqueio significativo do Event Loop.
- **Memória:** heap estável entre 8 e 12 MB e RSS estabilizado próximo de 78 MB. Não há indícios de crescimento anormal ou pressão de memória.
- **Garbage Collector:** pausas muito pequenas, sem impacto aparente sobre a latência.

### **Interpretação arquitetural**

O tempo de resposta está concentrado em `http_req_waiting` (média de 11,90 ms), enquanto envio e recebimento consomem uma fração mínima. Isso indica predominância do tempo até o primeiro byte da resposta, mas não caracteriza, por si só, um problema.

Caso seja necessário investigar oportunidades de otimização, vale observar consultas ao banco de dados, chamadas HTTP externas, filas e pools de conexões. Essas operações assíncronas podem explicar o tempo de espera sem elevar significativamente a CPU.

**Ponto de atenção:** o threshold `p(95)<500` aparece como `false`, embora o p95 informado seja 13,48 ms. Considerando milissegundos, deveria ser aprovado. É necessário conferir a configuração do threshold e os dados originais da execução.

O teste comprova bom comportamento em aproximadamente 50 requisições por segundo, mas não determina a capacidade máxima da aplicação. Seria necessário aumentar progressivamente a carga para identificar o ponto de saturação.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: nenhum gargalo evidente
- Confiança: média
- Alternativas: espera de I/O em dependências externas ou banco de dados; latência de rede/proxy
