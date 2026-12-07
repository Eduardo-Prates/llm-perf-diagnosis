**Sim, há um gargalo claro de saturação de CPU / bloqueio do Event Loop** na thread principal do Node.js.

### Cruzamento de métricas e telemetria

* **Saturação:** Durante quase todo o teste (`t=2.4s` a `30.3s`), `cpu_proc` fica cravado em ~100% (1 núcleo) e `elu=1.00`, caindo para ~0.5% e `elu=0.00` assim que o tráfego cessa.
* **Impacto na latência:** O atraso do event loop (`el_delay_p50` entre ~66–169 ms e `p99` ~144–173 ms, com pico de 1115 ms no início) se soma ao tempo de resposta (`med` ~280 ms, `p95` ~289 ms, `max` ~1846 ms) a ~37,7 req/s com até 50 VUs.
* **Descartes:** `heap_used` (~9–13 MB) e `gc` (0–3,9 ms por janela) são saudáveis, descartando vazamento de memória ou pressão de garbage collection como causa principal. Conexões também não explicam (`http_req_connecting` p95 = 0 ms).

### Natureza arquitetural e investigação no código

O gargalo é **CPU-bound ou de execução síncrona no Event Loop** em processo mononúcleo. Os desenvolvedores devem investigar:

1. **Bloqueio síncrono e custo de CPU por requisição:** Laços pesados, `JSON.parse`/`JSON.stringify` de cargas grandes (~31,8 KB/resposta), regex complexas, criptografia ou compressão síncrona executados no event loop.
2. **Subutilização de núcleos:** Se o processo roda sem `cluster`/múltiplas réplicas, um único núcleo limita o throughput mesmo havendo núcleos livres na máquina.
3. **Alívio / isolamento:** Mover trabalho intensivo de CPU para `worker_threads` ou serviço dedicado, otimizar serialização/payloads e escalar horizontalmente ou via cluster.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: saturação de CPU por bloqueio do Event Loop
* Confiança: alta
* Alternativas: subutilização de múltiplos núcleos, serialização/CPU-bound por requisição
