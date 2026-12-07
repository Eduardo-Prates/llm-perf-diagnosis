## **Análise de desempenho**

**Há indícios de um gargalo, mas não é possível determinar sua natureza arquitetural com alta confiança apenas pelas métricas agregadas.**

O tempo médio de resposta (`http_req_duration`) foi de aproximadamente **297 ms**, com mediana de 280 ms. O p90 foi de 285,5 ms e o p95 de 288,6 ms. Embora a maioria das requisições apresente latência relativamente estável, o máximo de 1.846 ms indica ocorrências de lentidão significativa.

O threshold `p(95)<500` aparece como `false`, mas isso é inconsistente com o p95 informado de 288,6 ms. Recomenda-se verificar se o threshold foi aplicado corretamente ou se o relatório foi consolidado de forma inconsistente.

O tempo de espera pelo servidor (`http_req_waiting`) representa praticamente toda a duração da requisição. Já envio, recebimento, conexão e TLS são desprezíveis na maioria das amostras. Portanto, a latência está predominantemente no processamento do servidor ou na espera por algum recurso interno.

A taxa de aproximadamente 37,7 requisições por segundo, com até 50 VUs, não permite concluir que o sistema atingiu sua capacidade máxima. Não há evidência suficiente de saturação ou degradação progressiva.

### **O que investigar**

- Consultas ao banco de dados: consultas lentas, ausência de índices, N+1 e bloqueios.
- Operações síncronas ou bloqueantes no event loop do Node.js.
- Chamadas a serviços externos realizadas sequencialmente.
- Pool de conexões, filas internas e contenção de recursos.
- Outliers: identificar o que causou as requisições próximas de 1,8 s.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: gargalo de processamento interno do servidor
- Confiança: média
- Alternativas: contenção no banco de dados; operações bloqueantes no event loop
