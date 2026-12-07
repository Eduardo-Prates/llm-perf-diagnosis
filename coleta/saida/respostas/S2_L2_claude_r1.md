**Análise**

Os tempos de resposta parecem saudáveis à primeira vista: mediana de 12 ms, p95 de 87 ms (threshold de 500 ms respeitado) e 0% de falhas. O problema está nos recursos do servidor, não na latência.

**Evidências**

- **Vazamento de memória:** o heap cresce de forma linear e monotônica, de 46 MB para 1,15 GB em ~30 s (cerca de 37 MB/s). O RSS acompanha. Com ~48 req/s, isso dá algo como ~0,8 MB retidos por requisição. O GC roda, mas quase nada é liberado: o heap nunca cai.
- **Padrão bimodal de latência:** a mediana (12 ms) contrasta com p90/p95 (~80–87 ms). O máximo do event loop (~70–83 ms) coincide com as coletas de GC (gc ≈ 75–120 ms por intervalo). Essas pausas de *stop-the-world* explicam a cauda: requisições que chegam durante o GC esperam.
- **CPU e event loop:** a CPU sobe de ~5% para até ~96% nos intervalos com GC, e cai de volta em seguida. A ELU é baixa (0,05–0,30), então o servidor não está saturado por trabalho útil; o custo extra é de coleta de lixo cada vez mais pesada sobre um heap crescente.
- O pico de CPU durante o GC aumenta com o tamanho do heap (14% → 96%), um sinal clássico de custo de marcação crescente.

**Conclusão**

Há um gargalo latente: retenção de memória por requisição. Com 50 VUs e carga baixa, ele ainda não afetou a taxa de sucesso, mas em testes mais longos levaria a pausas de GC maiores, degradação da latência e, por fim, OOM (o limite padrão do heap do V8 é de ~2–4 GB).

**O que investigar no código**

- Caches, Maps ou arrays em escopo de módulo que crescem sem limite ou política de expiração.
- Buffers/payloads grandes alocados por requisição e mantidos em closures, listeners de eventos ou timers não removidos.
- Respostas grandes (~32 KB por requisição, pelo data_received) montadas inteiras em memória; considerar streaming/paginação.
- Perfil com `--heapsnapshot` ou `clinic heapprofiler` comparando snapshots antes e depois da carga.

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: Vazamento de memória (retenção por requisição) com pressão de GC
- Confiança: alta
- Alternativas: Cache sem limite de tamanho; Alocação excessiva de payloads grandes por requisição
