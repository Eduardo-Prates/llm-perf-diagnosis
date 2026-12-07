Há um gargalo, e ele parece ser de **latência por requisição**, não de saturação de capacidade.

**O que os números mostram**

- **Tempo concentrado em `http_req_waiting`** (média 297 ms, mediana 280 ms): o tempo de rede, TLS e transferência é desprezível (<0,2 ms). Todo o custo está no processamento do servidor.
- **Distribuição muito estreita no corpo**: mediana 280 ms, p90 285 ms e p95 288 ms. Esse piso quase fixo sugere um custo constante por requisição (um passo sequencial de duração previsível), e não variação por contenção.
- **Cauda longa isolada**: o máximo chega a 1,85 s e o mínimo é 47 ms. O mínimo mostra que o endpoint consegue responder rápido em algum caminho, enquanto o grosso das respostas leva ~280 ms. Isso aponta para um comportamento condicional (cache hit/miss, ramificação de lógica).
- **Sem degradação sob carga**: a vazão é baixa (~37 req/s) e a latência não sobe no p90/p95. O sistema não está saturado, e não há erros (100% de checks OK).
- **Payload grande**: ~37,5 MB recebidos em 1.180 requisições, ou seja, ~32 KB por resposta, o que sugere serialização de um volume considerável de dados. Como `http_req_receiving` é baixo, o custo está em produzir a resposta, não em transmiti-la.
- **Iteração de ~1,28 s** com 50 VUs: coerente com um `sleep` de ~1 s no script mais a resposta de ~280 ms.

**O que os desenvolvedores devem investigar**

1. **Consultas ao banco**: N+1, falta de índices, consultas sequenciais que poderiam ser paralelizadas (`Promise.all`).
2. **Chamadas a serviços externos** com latência fixa, sem cache nem timeout.
3. **Trabalho síncrono no event loop**: `JSON.stringify` de objetos grandes, loops pesados, criptografia ou compressão síncrona. Verifiquem com `--cpu-prof` ou `clinic.js`.
4. **Cache**: o mínimo de 47 ms sugere que um caminho com cache já existe; vale ampliar sua cobertura.
5. **Paginação ou redução do payload** de ~32 KB.
6. **Outliers de ~1,8 s**: correlacionar com GC, cold paths ou picos de bloqueio do event loop.

O p95 de 288 ms passa no threshold de 500 ms, mas o threshold aparece como `false` no JSON, o que costuma significar "não violado".

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Latência de processamento no servidor (trabalho de I/O ou CPU por requisição)
- Confiança: média
- Alternativas: Consulta de banco ineficiente (N+1/sem índice); Bloqueio do event loop por serialização/CPU síncrona
