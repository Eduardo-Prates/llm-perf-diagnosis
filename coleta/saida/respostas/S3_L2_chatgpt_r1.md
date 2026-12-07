Há um **gargalo de desempenho evidente, predominantemente relacionado à CPU e à saturação do Event Loop do Node.js**.

O principal indício é a correlação entre as métricas do servidor e os tempos de resposta:

- **CPU:** permanece próxima de 100% durante praticamente todo o teste. Isso indica que o processo está utilizando toda a capacidade de um núcleo disponível.
- **Event Loop:** ELU permanece em 1,00 (100%), acompanhado de atrasos p99 entre aproximadamente 144 e 172 ms. Isso sugere que o Event Loop está ocupado, com pouca oportunidade para processar novas tarefas.
- **Tempo de resposta:** p95 de aproximadamente 289 ms, com mediana de 280 ms. O tempo de espera (`http_req_waiting`) representa praticamente toda a duração da requisição, enquanto envio, recebimento e conexão têm impacto mínimo.
- **Memória e GC:** heap estável entre 9 e 12 MB, RSS sem crescimento significativo e pausas de GC muito pequenas. Não há evidência relevante de pressão de memória ou coleta de lixo excessiva.

**Diagnóstico arquitetural:** o cenário é compatível com uma operação CPU-bound ou bloqueante executada no processo principal do Node.js. Quando o Event Loop fica ocupado, novas requisições precisam aguardar processamento, elevando a latência.

Os desenvolvedores devem investigar na rota `/api/rota-d` operações síncronas, loops computacionalmente intensivos, transformações extensas de dados, serialização JSON, expressões regulares custosas e processamento criptográfico. Operações síncronas de arquivos também merecem atenção. Processamentos pesados podem ser transferidos para Worker Threads ou executados de forma assíncrona, conforme sua natureza.

**Observação:** o threshold `p(95)<500` aparece como falso, embora o p95 informado seja 288,6 ms. É necessário conferir a configuração e o resultado original do K6, pois há uma inconsistência.

### **DIAGNÓSTICO ESTRUTURADO**

- Classe principal: CPU-bound / saturação do Event Loop
- Confiança: alta
- Alternativas: limitação de CPU do container; processamento local intensivo em dependência interna
