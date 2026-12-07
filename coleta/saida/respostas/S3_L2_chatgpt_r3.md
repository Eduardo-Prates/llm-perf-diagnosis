## **Análise de desempenho**

**Sim, há um gargalo de desempenho evidente, predominantemente relacionado à saturação da CPU e ao bloqueio do Event Loop do Node.js.**

O principal indício está na correlação entre as métricas do K6 e a telemetria do servidor:

1\. **Saturação da CPU:** o processo Node.js permanece próximo de 100% de utilização de CPU durante praticamente todo o teste. Isso indica que um único núcleo está saturado, impedindo que novas requisições sejam processadas eficientemente.

2\. **Bloqueio do Event Loop:** a utilização do Event Loop (ELU) permanece em 1.00, ou seja, 100%. Além disso, o atraso p99 chega a aproximadamente 170 ms. Isso é um forte indicativo de operações síncronas ou computacionalmente intensivas bloqueando a thread principal.

3\. **Tempo de resposta:** o p95 de 288,63 ms parece razoável isoladamente, mas não atende ao limite configurado de 500 ms? Na verdade, atende. Portanto, existe uma inconsistência: o resultado apresenta `p(95)<500` como falso, embora o p95 informado seja 288,63 ms. É necessário verificar a configuração e a avaliação do threshold no K6.

4\. **Memória e GC:** o RSS estabiliza próximo de 80 MB, enquanto o heap permanece entre 9 e 13 MB. As coletas de lixo consomem pouco tempo, tornando improvável que memória ou GC sejam o gargalo principal.

### **Recomendações de investigação**

Os desenvolvedores devem investigar:

- Loops extensos, cálculos complexos e processamento síncrono na rota `/api/rota-d`.
- Uso de funções bloqueantes, como operações síncronas de arquivos (`fs.*Sync`).
- Serialização e transformação excessiva de objetos JSON.
- Consultas e processamento de grandes volumes de dados na própria thread principal.
- Possibilidade de transferir tarefas computacionalmente intensivas para Worker Threads ou processos separados.
- Necessidade de otimizar algoritmos e reduzir operações desnecessárias por requisição.

A prioridade deve ser identificar o trecho de código que mantém a thread principal ocupada. Aumentar o número de requisições simultâneas ou instâncias pode aliviar a pressão, mas não resolve a causa estrutural.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: saturação de CPU / bloqueio do Event Loop
- Confiança: alta
- Alternativas: processamento síncrono intensivo; consultas ou transformações computacionalmente custosas
