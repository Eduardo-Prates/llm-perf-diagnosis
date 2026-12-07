## **Análise de desempenho**

**Não há evidências de um gargalo de capacidade no processo Node.js durante o teste realizado.** Os recursos do servidor permaneceram com ampla margem de disponibilidade.

Os principais indicadores sustentam essa conclusão:

- **Tempo de resposta:** média de 11,96 ms e P95 de 13,48 ms. São valores baixos para uma API, considerando o limite estabelecido de 500 ms.
- **CPU:** permaneceu aproximadamente entre 1,5% e 3,2%, indicando que o processamento não está próximo de saturar o núcleo.
- **Event Loop:** ELU entre 0,01 e 0,02, com atraso P99 geralmente inferior a 1 ms. Portanto, não há sinais de bloqueio significativo do Event Loop.
- **Memória:** heap estável entre aproximadamente 8 MB e 12 MB, enquanto o RSS estabilizou próximo de 78 MB. Não há indícios de crescimento contínuo ou vazamento.
- **Garbage Collection:** consumo muito baixo, sem impacto significativo na latência.

### **Interpretação arquitetural**

A métrica `http_req_waiting` representa praticamente toda a duração da requisição: aproximadamente 11,90 ms dos 11,96 ms totais. Isso indica que o tempo é predominantemente gasto aguardando a resposta do servidor, e não na transferência dos dados.

Como CPU e Event Loop permanecem ociosos, vale investigar operações assíncronas de I/O, especialmente consultas ao banco de dados, chamadas a serviços externos, acesso a arquivos e possíveis esperas por conexões em pools.

Entretanto, não é possível atribuir essa espera a uma dependência específica sem instrumentação adicional.

**Ponto de atenção:** existe uma inconsistência nos resultados: o threshold `p(95)<500` aparece como `false`, embora o P95 informado seja 13,48 ms. Com essas unidades, deveria ser aprovado. É necessário verificar a configuração do threshold e o relatório original.

Por fim, o teste de 30 segundos com 50 usuários virtuais não permite determinar a capacidade máxima da aplicação. Recomenda-se aumentar gradualmente a carga para identificar o ponto de saturação.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: nenhum gargalo evidente
- Confiança: média
- Alternativas: espera de I/O em dependência externa; limitação do ambiente ou gerador de carga
