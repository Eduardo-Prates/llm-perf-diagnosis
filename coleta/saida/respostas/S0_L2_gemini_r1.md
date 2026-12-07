**Não há gargalo evidente** no processo Node.js para o nível de carga testado (~49,3 req/s com 50 VUs). A latência está baixa (`med` de 11,3 ms, `p95` de 13,5 ms e `max` de 49,3 ms) e todos os 1.500 requests retornaram `status 200`.

### Cruzamento: Latência vs. Recursos do Servidor

* **CPU e Event Loop ociosos:** `cpu_proc` fica entre 1,5% e 4,8% (maioria em ~1,6%–2,6%) e `elu` gira em 0,01–0,02 após o aquecimento inicial. O atraso do event loop (`el_delay_p99` em ~0,3–1,2 ms) confirma ausência de bloqueio síncrono.
* **Memória e GC estáveis:** `heap_used` oscila de forma saudável entre ~8,7 MB e 12,0 MB, com coletas curtas (~0,3–0,4 ms) e sem vazamento.
* **Onde está o tempo:** Quase 100% de `http_req_duration` está em `http_req_waiting` (~11,9 ms de média), enquanto conexão, envio e recebimento são residuais (`http_req_connecting` ~0 ms). Cada resposta transfere ~31,8 KB (`47,7 MB / 1500`), indicando trabalho normal de I/O externo (banco, cache ou serviço interno) e serialização.

### O que investigar para escalar com segurança

Como o teste atual não estressou o sistema, vale checar pontos preventivos antes de subir a carga:

1. **Dependências externas:** medindo o tempo real de queries/chamadas de rede dentro do handler (a latência atual reflete essa espera).
2. **Tamanho do payload:** verificar se os ~31,8 KB por resposta têm campos desnecessários ou paginação ausente.
3. **Concorrência maior:** repetir o teste com mais RPS/VUs (e sem *sleep* fixo de ~1 s por iteração, se o objetivo for estresse) para observar o ponto de saturação de CPU, *event loop* e *connection pools*.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: nenhum gargalo evidente
* Confiança: alta
* Alternativas: latência de I/O externo, serialização de payload grande
