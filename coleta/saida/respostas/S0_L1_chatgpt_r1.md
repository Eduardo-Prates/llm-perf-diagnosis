## **Análise de desempenho**

**Não há evidências claras de um gargalo de desempenho na rota&#x20;**`/api/rota-a`**&#x20;durante o teste realizado.**

Considerando as unidades padrão do K6 (milissegundos), os tempos de resposta são bastante baixos:

- **Média:** 11,96 ms.
- **Mediana:** 11,29 ms.
- **P95:** 13,48 ms.
- **Máximo:** 49,29 ms.

O percentil 95 indica que 95% das requisições foram concluídas em aproximadamente 13,5 ms, resultado muito inferior ao limite de 500 ms.

### **Análise arquitetural**

A maior parte do tempo está concentrada em `http_req_waiting`, com média de 11,90 ms. Essa métrica representa o tempo até o recebimento do primeiro byte da resposta (TTFB), incluindo o processamento do servidor e a latência de comunicação.

Entretanto, esse tempo é muito baixo e não caracteriza, por si só, um gargalo. As etapas de conexão, envio e recebimento apresentam tempos desprezíveis em comparação.

Foram executadas 1.500 requisições com 50 usuários virtuais, sem falhas HTTP e com todos os checks de status 200 aprovados.

### **Ponto de atenção**

Existe uma inconsistência importante: o K6 informa que o threshold `p(95)<500` falhou, embora o P95 apresentado seja de apenas 13,48 ms. Essa condição deveria ser aprovada. É necessário verificar a configuração do threshold, os filtros de métricas e o processamento do relatório.

Além disso, um único cenário com 50 usuários não permite determinar a capacidade máxima da aplicação. Recomenda-se testar cargas progressivas e monitorar CPU, memória, banco de dados e event loop do Node.js.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: nenhum gargalo evidente
- Confiança: média
- Alternativas: espera no processamento do backend (TTFB); latência externa ou intermitência pontual
