Não há gargalo de desempenho evidente neste teste. A carga é baixa demais para revelar um limite, e tudo o que foi medido indica um servidor ocioso.

**Cruzamento das métricas**

- **Latência:** média de 11,9 ms, p95 de 13,5 ms e máximo de 49 ms. O threshold p(95)<500 ms aparece como `false` no JSON, mas o K6 usa `false` para "não violado", então a leitura é de aprovação. Não houve falhas em 1500 requisições, e os checks passaram em 100%.
- **Carga:** 50 VUs com ~1 s de pausa por iteração (iteration_duration ≈ 1012 ms) geram só ~49 req/s. O teste é limitado pelo think time, não pela capacidade do servidor.
- **CPU:** o processo ficou em 1,5–2,5% de um núcleo.
- **Event loop:** ELU de 0,01–0,02, atraso p99 inferior a 1,2 ms e GC desprezível (~0,3 ms por segundo).
- **Memória:** o heap oscila entre 9 e 12 MB, em padrão de dente de serra saudável, e o RSS estabiliza em ~78 MB. Não há sinal de vazamento.
- **Rede:** http_req_waiting (≈11,9 ms) é praticamente toda a latência. Conexão, bloqueio, envio e recebimento são desprezíveis.

**Interpretação**

Cada requisição leva ~12 ms de tempo de servidor, mas o processo gasta só ~0,4 ms de CPU por requisição (2% × 1 s ÷ 49 req). Isso indica que quase todo o tempo é espera, provavelmente I/O assíncrono (banco, cache ou serviço externo) ou um atraso fixo, e não trabalho no Node. Esse perfil é saudável, mas pode esconder um limite quando a concorrência crescer, por exemplo o pool de conexões do banco ou a latência de uma dependência.

**O que investigar**

1. Qual chamada assíncrona domina os ~11 ms (query, HTTP externo, `setTimeout` simulado)?
2. Limites de pool de conexões, que só aparecem sob maior concorrência.
3. Repetir o teste com `constant-arrival-rate` ou rampa (500 a 5000 req/s), sem sleep, até ver ELU, CPU ou a latência subir.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: nenhum gargalo evidente
- Confiança: alta
- Alternativas: latência dominada por I/O externo (espera assíncrona); limite de pool de conexões (só sob maior carga)
