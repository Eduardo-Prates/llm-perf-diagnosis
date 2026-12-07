Sob a carga testada (~49,3 req/s com 50 VUs), **não há gargalo crítico na execução interna do Node.js**, mas a latência de ~11,3 ms (mediana) e 13,5 ms (p95) concentra-se quase inteiramente em `http_req_waiting` (~11,9 ms), enquanto o processo permanece ocioso.

### Cruzamento de métricas e telemetria

* **CPU e Event Loop saudáveis:** `cpu_proc` fica entre 1,5% e 4,8%, `elu` em 0,01–0,02 e `el_delay_p99` abaixo de 1,2 ms (pico inicial de 15,3 ms em `t=00.9s`). Não há bloqueio de event loop nem saturação de CPU.
* **Memória e GC estáveis:** `heap_used` oscila de forma saudável entre 8,3 MB e 12 MB com coletas rápidas (< 1 ms na maioria das amostras); `rss` estabiliza em ~78 MB.
* **Latência fora do CPU local:** `connecting`, `sending` e `receiving` somam menos de 0,1 ms em média. O tempo de espera ocorre no servidor/dependências antes do envio da resposta (~31,8 KB por requisição). *(Nota: no JSON do K6, `"p(95)<500": false` indica threshold atendido, não falha).*

### O que investigar no código

Embora a rota esteja rápida e estável nesta carga, para reduzir os ~11–12 ms de espera e prevenir degradação em cargas maiores, investigue:

1. **Chamadas de I/O externas:** consultas a banco, Redis ou APIs downstream executadas em `/api/rota-a` (índices, latência de rede, pool de conexões).
2. **Serialização e payload:** montagem/conversão de respostas de ~31,8 KB e *middlewares* síncronos/assíncronos no caminho crítico.
3. **Escala de carga:** repetir o teste com maior concorrência/RPS para observar onde `http_req_waiting` ou `elu` passam a crescer.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: nenhum gargalo evidente
* Confiança: alta
* Alternativas: contenção de I/O externo (banco ou downstream), serialização ou payload excessivo
