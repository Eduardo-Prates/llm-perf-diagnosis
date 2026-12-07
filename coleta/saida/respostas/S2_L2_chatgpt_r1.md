## **Análise de desempenho**

**Existe um gargalo evidente: crescimento anormal e contínuo do consumo de memória do processo Node.js, indicando provável retenção de objetos ou acúmulo de dados em memória.**

### **1. Correlação entre latência e recursos**

As métricas do K6, isoladamente, parecem boas:

- Tempo médio: **23,28 ms**.
- Mediana: **12,02 ms**.
- P95: **86,87 ms**.
- Taxa de requisições: **48,08 req/s**.
- Erros HTTP: **0%**.
- Todos os 1.491 checks retornaram HTTP 200.

Entretanto, a telemetria revela um problema mais grave:

- Heap utilizado: cresceu de **46,6 MB para 1.148,8 MB**.
- RSS: cresceu de **112,1 MB para 1.242,1 MB**.
- CPU: apresentou picos próximos de 95,7%, mas sem saturação sustentada.
- Event Loop: utilização relativamente baixa, com ELU geralmente entre 0,05 e 0,30.

### **2. Diagnóstico arquitetural**

O principal indício é o crescimento praticamente linear do heap, sem redução significativa após as coletas de lixo (GC).

Isso sugere que objetos estão permanecendo referenciados mesmo após o processamento das requisições. Portanto, existe suspeita de **vazamento de memória (Memory Leak)** ou acúmulo de estruturas de dados em memória.

Os ciclos de GC não conseguem recuperar o volume acumulado, fazendo o RSS acompanhar o crescimento do heap.

A latência ainda não demonstra degradação significativa porque o teste foi curto e a aplicação não chegou a apresentar saturação evidente. Entretanto, mantendo essa tendência, o processo poderá atingir o limite de memória, provocar pausas maiores de GC ou sofrer encerramento por falta de memória (OOM).

### **3. O que investigar no código**

Os desenvolvedores devem verificar:

- **Caches sem limite:** Maps, arrays e objetos globais que acumulam dados indefinidamente.
- **Listeners e eventos:** listeners registrados repetidamente e nunca removidos.
- **Consultas ao banco:** resultados excessivamente grandes mantidos em memória.
- **Acúmulo de requisições:** filas, Promises ou tarefas assíncronas sem controle de concorrência.
- **Retenção de referências:** closures e variáveis globais impedindo a liberação de objetos.

Recomenda-se repetir o teste com duração maior, acompanhar o heap após GC e utilizar heap snapshots para identificar os objetos retidos.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: vazamento de memória (Memory Leak)
- Confiança: alta
- Alternativas: cache sem limite; acúmulo de resultados ou tarefas assíncronas em memória
