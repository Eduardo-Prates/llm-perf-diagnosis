A análise indica a existência de um **gargalo de CPU associado à execução síncrona no Event Loop do Node.js**, provavelmente causado por processamento computacional intensivo ou operações bloqueantes.

### **Análise das métricas**

**1. Tempo de resposta**

- Tempo médio: 297,41 ms.
- Percentil 90 (p90): 285,54 ms.
- Percentil 95 (p95): 288,63 ms.
- Máximo: 1.846,51 ms.
- O threshold `p(95)<500ms` falhou.

Embora a maioria das requisições apresente tempos relativamente estáveis, existem picos expressivos de latência, indicando degradação durante o processamento.

**2. Consumo de recursos**

- CPU: permanece próxima de 100% durante praticamente todo o teste.
- Event Loop Utilization (ELU): atinge 1.00, indicando ocupação contínua do Event Loop.
- Event Loop Delay: p99 frequentemente próximo de 170 ms, evidenciando atrasos significativos na execução de tarefas.
- Memória: heap relativamente estável entre 9 MB e 13 MB, sem evidências de crescimento descontrolado.
- Garbage Collection: apresenta baixo tempo total de execução, descartando GC como principal suspeito.

**3. Diagnóstico arquitetural**

O comportamento caracteriza um possível bloqueio do Event Loop por operações síncronas ou processamento intensivo de CPU. Como o Node.js utiliza um Event Loop para coordenar operações assíncronas, tarefas computacionais demoradas podem impedir que outras requisições sejam atendidas oportunamente.

Os desenvolvedores devem investigar:

- Loops extensos, cálculos complexos e processamento excessivo de dados na rota.
- Uso de APIs síncronas, especialmente operações de arquivos e criptografia.
- Serialização e desserialização de grandes objetos JSON.
- Processamento de dados que deveria ser delegado a Worker Threads ou processos separados.

A memória estável e o baixo custo de GC reforçam a hipótese de saturação computacional, não de pressão de memória.

**Observação:** sem acesso ao código, não é possível determinar qual operação específica provoca a saturação. Também seria importante verificar a configuração de CPU e a concorrência do ambiente de execução.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: Saturação de CPU / Bloqueio do Event Loop
- Confiança: alta
- Alternativas: processamento síncrono intensivo de dados; contenção de CPU por operações externas ou infraestrutura
