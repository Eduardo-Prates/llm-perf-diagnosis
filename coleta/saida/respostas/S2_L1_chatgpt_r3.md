## **Análise de desempenho**

**Não há evidências suficientes de um gargalo de desempenho significativo na rota&#x20;**`/api/rota-c`**.** Os tempos de resposta observados são relativamente baixos, mesmo com uma carga que alcançou 50 usuários virtuais.

O `http_req_duration` apresenta média de **23,28 ms**, mediana de **12,03 ms** e percentil 95 de **86,87 ms**. Esses números indicam respostas rápidas na maior parte das requisições, embora exista uma variação considerável entre a mediana e os percentis superiores.

Um ponto importante é o `http_req_waiting`, responsável pela maior parte do tempo de resposta (média de 23,20 ms). Isso indica que o tempo está concentrado na espera pelo primeiro byte da resposta, ou seja, no processamento do servidor ou de alguma dependência externa, e não na transferência dos dados.

O `http_req_sending` e o `http_req_receiving` são praticamente insignificantes. Portanto, não há indícios de gargalo de transmissão de dados ou estabelecimento de conexão.

A duração média das iterações, de aproximadamente 1.024 ms, não deve ser confundida com o tempo de resposta HTTP. Ela pode incluir pausas (`sleep`), processamento adicional ou outras operações do próprio script K6.

**Pontos para investigação:** caso se deseje reduzir a variação dos tempos de resposta, os desenvolvedores podem analisar consultas ao banco de dados, índices, chamadas externas, operações síncronas que bloqueiam o Event Loop e possíveis contenções no pool de conexões.

Há ainda uma inconsistência no relatório: o `p(95)` de 86,87 ms está abaixo do limite de 500 ms, mas o threshold aparece como `false`. É necessário verificar a configuração e o resultado original do K6.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: nenhum gargalo evidente
- Confiança: média
- Alternativas: processamento no servidor ou dependências externas; contenção intermitente sob carga
