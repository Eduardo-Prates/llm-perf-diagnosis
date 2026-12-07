## **Análise de desempenho**

**Há um gargalo evidente relacionado ao consumo e à retenção de memória**, embora os tempos de resposta ainda sejam bons durante o teste.

O principal sinal é o crescimento contínuo da memória:

- **Heap:** aumenta de 46,6 MB para aproximadamente 1.149 MB em 30 segundos.
- **RSS:** aumenta de 112 MB para aproximadamente 1.242 MB no mesmo período.
- **Garbage Collection (GC):** ocorre repetidamente, mas não consegue reduzir significativamente o heap. Isso sugere que os objetos alocados continuam referenciados ou que existe uma estrutura acumulando dados.
- **CPU:** apresenta picos próximos de 96%, mas não permanece saturada.
- **Event Loop:** a utilização fica predominantemente baixa, entre 5% e 30%, sem sinais de bloqueio contínuo.
- **Resposta HTTP:** média de 23,3 ms e p95 de 86,9 ms, indicando latência relativamente baixa. A taxa de 48 requisições/s também não demonstra, isoladamente, saturação.

Portanto, não há evidência forte de um gargalo de processamento ou de bloqueio do Event Loop. O problema mais preocupante é o crescimento de memória, que pode provocar pressão sobre o GC, aumento de latência e, em testes mais longos, encerramento do processo por falta de memória.

### **O que investigar no código**

Os desenvolvedores devem procurar:

1. **Estruturas globais acumulativas:** arrays, Maps, Sets ou objetos que armazenam dados de cada requisição sem descarte.
2. **Caches sem limite:** ausência de TTL, política de expiração ou limite máximo de entradas.
3. **Referências indevidas:** listeners, closures, timers ou callbacks que impedem a liberação de objetos.
4. **Processamento de dados:** retenção de resultados de consultas, objetos JSON e buffers após o envio da resposta.

Também é necessário verificar a inconsistência do threshold: o p95 informado (86,9 ms) deveria satisfazer `p(95)<500`, mas o resultado aparece como falso. A configuração e a saída original do K6 devem ser conferidas.

**Ressalva:** o teste é curto e não permite afirmar definitivamente que existe um memory leak; um cache crescente ou uma inicialização de dados também pode explicar parte do comportamento.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: retenção crescente de memória
- Confiança: alta
- Alternativas: cache sem limite; alocação excessiva de objetos em processamento de requisições
