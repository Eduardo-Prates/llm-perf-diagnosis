**Não há um gargalo de desempenho evidente** sob a carga testada (~49,35 req/s com 50 VUs, 100% de sucesso e 0% de falhas). A latência `http_req_duration` é baixa e estável (`med`: ~11,29 ms, `p(95)`: ~13,48 ms, `avg`: ~11,96 ms), e o limiar `p(95)<500` foi atendido (`false` no K6 indica que a threshold não foi violada).

### Leitura das métricas

* **Tempo de espera (`http_req_waiting`):** concentra ~99,5% da duração (`med`: ~11,24 ms, `p(95)`: ~13,45 ms), refletindo o tempo de processamento no Node.js e/ou chamadas externas/banco.
* **Rede e conexões:** `http_req_connecting`, `http_req_blocked`, `http_req_sending` e `http_req_receiving` são residuais (médias de ~0,005 ms a ~0,051 ms), indicando reuso eficiente de conexões.
* **Cauda e payload:** o `max` de ~49,29 ms (~4,4x a mediana) sugere picos pontuais, e cada resposta envia ~31,8 KB (`47,7 MB / 1.500` requisições). Com `iteration_duration` médio de ~1.012 ms (provável `sleep(1s)`), a concorrência real é moderada.

### O que investigar no código (para escalar ou reduzir picos)

* **Picos de latência (`max` ~49 ms):** verificar bloqueios eventuais do *event loop* em Node.js (operações síncronas, serialização pesada ou *garbage collection*) e consultas lentas pontuais em banco/cache.
* **Payload de ~31,8 KB:** avaliar paginação, projeção de campos e compressão (`gzip`/`brotli`) para reduzir banda e serialização em maior throughput.
* **Teste de estresse/escalabilidade:** repetir o teste removendo *sleep* ou elevando a taxa de requisições para observar se `http_req_waiting` cresce de forma não linear.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: nenhum gargalo evidente
* Confiança: alta
* Alternativas: contenção de event loop ou I/O downstream sob maior carga; sobrecarga de serialização ou payload de resposta
