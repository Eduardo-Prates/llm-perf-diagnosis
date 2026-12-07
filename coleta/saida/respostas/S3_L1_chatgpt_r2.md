## **Análise de desempenho**

**Há indícios de latência no processamento do backend**, mas os resultados não demonstram, isoladamente, uma saturação generalizada da aplicação.

O principal indicador é `http_req_waiting`, que representa o tempo até o recebimento do primeiro byte da resposta (TTFB). Sua média é de **297,29 ms**, praticamente igual à duração total da requisição (`http_req_duration`: 297,41 ms). Isso indica que a maior parte do tempo é consumida enquanto o servidor processa a solicitação ou aguarda alguma dependência.

Os tempos de envio (20 ms) e recebimento (0,10 ms) são muito pequenos. Conexão e handshake TLS também não apresentam sinais de lentidão. Portanto, não há evidências relevantes de gargalo na transferência de dados ou no estabelecimento da conexão.

Outro ponto de atenção é a latência máxima de **1.846 ms**, bastante superior à mediana de 280 ms. Isso sugere ocorrências pontuais de lentidão, que merecem investigação.

### **O que investigar no código**

- **Banco de dados:** consultas demoradas, ausência de índices, consultas N+1 e contenção no pool de conexões.
- **Event Loop do Node.js:** operações síncronas, processamento intensivo de CPU e funções que bloqueiam o Event Loop.
- **Serviços externos:** chamadas a APIs que aumentam o tempo de espera da requisição.
- **Concorrência:** verificar filas de requisições e esgotamento de recursos sob 50 usuários virtuais.

**Inconsistência importante:** o percentil 95 informado é 288,63 ms, abaixo do limite de 500 ms, mas o K6 registra o threshold como `false`. É necessário conferir a configuração e a execução do teste, pois esses resultados são contraditórios.

Os 1.180 checks passaram e não houve requisições classificadas como falhas. Entretanto, seria necessário comparar diferentes níveis de carga para confirmar saturação e capacidade máxima.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: gargalo de espera no processamento do backend (TTFB)
- Confiança: média
- Alternativas: contenção no banco de dados; bloqueio do Event Loop ou espera por serviços externos
