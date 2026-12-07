# Mapeamento das classes (A1)

Cada autor preenche **a sua** planilha (`mapeamento_eduardo.csv` ou `mapeamento_miguel.csv`) **sozinho**, sem consultar a do outro nem o `registro.csv`. As regras estão na Seção 3.1 de [`avaliacao/RUBRICA.md`](../../avaliacao/RUBRICA.md).

## Colunas a preencher

| Coluna | Valor |
|---|---|
| `classe_principal` | `SEQUENCIAL`, `VAZAMENTO`, `CPU`, `NENHUM` ou `OUTRO` |
| `alternativa_1`, `alternativa_2` | Mesmas classes, na ordem em que aparecem; em branco se não houver |
| `ambigua` | `sim` se a classe principal cita duas causas (mapeia-se a primeira); senão `nao` |
| `observacao` | Opcional |

Quando `texto_completo_se_sem_bloco` estiver preenchido, a resposta não trouxe o bloco completo: mapeie pela conclusão principal do texto.

## Resumo das regras

- **SEQUENCIAL**: N+1, acessos repetidos por item, chamadas sequenciais/em série, `await` em laço, falta de batching ou JOIN. "Banco lento" sem acessos múltiplos é **OUTRO**.
- **VAZAMENTO**: memory leak, retenção de referências, heap crescendo sem liberar, acúmulo sem limite. "Pressão de memória" ou "GC frequente" sem retenção é **OUTRO**.
- **CPU**: CPU-bound, event loop bloqueado, computação síncrona na thread principal, saturação de CPU como causa. "Carga alta" genérica é **OUTRO**.
- **NENHUM**: nenhum gargalo evidente, sistema saudável.
- **OUTRO**: qualquer outra causa.

## Depois que os dois terminarem

1. Rode `node analise/metricas.mjs --kappa` para medir a concordância **antes** de conversar.
2. Discutam só as divergências e salvem o resultado em `mapeamento_final.csv` (mesmas colunas).
3. Rode `node analise/metricas.mjs`.

## Pelo Google Sheets

As duas planilhas também existem no Google Sheets ("Mapeamento de classes - Eduardo" e "- Miguel"), com listas suspensas e uma aba "regras". Cada uma é compartilhada só com quem a preenche. Ao terminar, baixe a aba "mapeamento" como CSV e importe:

```bash
node analise/importar_mapeamento.mjs <planilha.csv> eduardo   # ou miguel
```
