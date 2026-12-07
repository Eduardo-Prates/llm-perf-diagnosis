**Conclusão: nenhum gargalo evidente neste teste.**

**Cruzamento das métricas**
- **Latência:** p95 de 13,5 ms, mediana de 11,3 ms e zero falhas em 1500 requisições. O `false` no threshold `p(95)<500` significa que ele não foi violado.
- **CPU e event loop:** o processo usou cerca de 2% de um núcleo, com ELU de 0,01 a 0,02 e atraso p99 do event loop abaixo de 1,2 ms. O máximo de 15 ms aparece só em t=0,9 s, provavelmente aquecimento do JIT e das conexões, e coincide com o máximo de 49 ms do k6.
- **Memória e GC:** o heap oscila em dente de serra (8 a 12 MB), com no máximo uma coleta de cerca de 0,4 ms por segundo. O RSS estabiliza em cerca de 78 MB depois dos primeiros 10 s, sem sinal de vazamento.
- **Carga aplicada:** os 49 req/s vêm de 50 VUs com iterações de ~1012 ms, ou seja, um `sleep(1)` no script. A taxa foi limitada pelo cliente, não pela capacidade do servidor.

**Observações**
1. Cada requisição consome cerca de 0,4 ms de CPU (2% de núcleo ÷ 49 req/s), mas leva ~11 ms para responder. Os ~10 ms restantes são quase todos tempo de espera (`http_req_waiting` ≈ 11,9 ms), que não aparece como CPU. É compatível com I/O externo (banco, cache, API downstream) ou um atraso fixo. Não é problema agora, mas é o primeiro lugar onde a latência pode crescer sob carga.
2. As respostas têm ~32 KB cada (47,7 MB ÷ 1500). O tempo de recebimento é desprezível, mas o tamanho pode pesar em serialização e banda em cargas maiores.

**O que os desenvolvedores devem investigar**
- Medir, por trecho, o que ocorre nos ~10 ms de espera: queries, chamadas HTTP e timers.
- Verificar o tamanho do pool de conexões ao banco e aos serviços downstream.
- Avaliar paginação ou compressão do payload.

**Limite da análise:** o teste não satura o sistema. Para achar o ponto de ruptura, use um modelo de chegada constante (`constant-arrival-rate` ou `ramping-arrival-rate`) sem `sleep`, subindo a taxa até ver ELU, atraso do event loop ou latência crescerem.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: nenhum gargalo evidente
- Confiança: alta (para a carga testada de ~50 req/s)
- Alternativas: Latência dominada por espera de I/O externo (banco/downstream); Teste subdimensionado (carga limitada pelo cliente)
