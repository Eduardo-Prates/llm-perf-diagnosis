## **Análise de desempenho**

**Há um gargalo evidente de memória, mas não há evidências de saturação de CPU ou de degradação significativa do tempo de resposta durante o teste.**

As métricas do K6 mostram um desempenho aparentemente bom: tempo médio de resposta de **23,3 ms**, mediana de **12 ms** e P95 de **86,9 ms**. Foram concluídas 1.491 requisições, todas com status HTTP 200, sem falhas registradas.

Entretanto, a telemetria revela um comportamento preocupante:

- **Heap:** cresceu continuamente de 46,6 MB para aproximadamente 1,15 GB.
- **RSS:** acompanhou esse crescimento, passando de 112 MB para aproximadamente 1,24 GB.
- **Garbage Collector:** executou diversas coletas, mas a memória utilizada continuou aumentando, sugerindo retenção de objetos.
- **CPU e Event Loop:** a CPU apresentou picos próximos de 100%, mas não permaneceu saturada. A utilização do Event Loop também ficou relativamente baixa, atingindo no máximo 30%.

### **Diagnóstico técnico**

O principal suspeito é um **vazamento de memória ou crescimento de estruturas mantidas em memória sem controle**, possivelmente associado ao processamento da rota `/api/rota-c`.

Os desenvolvedores devem investigar principalmente:

1. Objetos, arrays e buffers criados por requisição e mantidos após seu processamento.
2. Caches sem política de expiração ou limite de tamanho.
3. Acúmulo de listeners, callbacks, timers ou referências globais.
4. Consultas que carregam grandes volumes de dados e mantêm resultados desnecessariamente em memória.

O crescimento observado pode provocar pressão de memória, coletas de lixo mais frequentes, aumento de latência e até encerramento do processo por falta de memória em testes prolongados.

A confirmação exige comparar heap snapshots e memória após GC em diferentes momentos. Também convém revisar o resultado do threshold `p(95)<500`, marcado como falso apesar do P95 informado de 86,9 ms.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: vazamento ou retenção excessiva de memória
- Confiança: média
- Alternativas: cache sem limites; alocação excessiva por requisição
