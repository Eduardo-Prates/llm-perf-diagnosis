# Rubrica e plano de análise (v2)

Este documento é congelado **antes da coleta da primeira resposta**, com o commit marcado pela tag `rubrica-v2`. Qualquer mudança posterior precisa ser registrada como desvio no artigo.

Ele substitui a rubrica do ISE'26 da seguinte forma:

- O Critério A original (precisão diagnóstica, de 1 a 5) foi dividido em dois, como proposto na Seção 4.3 do artigo do ISE'26:
  - **A1, acerto da classe:** pontuado automaticamente.
  - **A2, calibração:** pontuado pelos especialistas.
- Os Critérios **B** e **C** são mantidos sem alteração, para permitir a comparação com o estudo preliminar. O C ganha também a contagem de alegações.

## 1. Questões de pesquisa

- **RQ1:** A profundidade de observabilidade, black-box (L1) contra grey-box (L2), afeta o acerto da classe, a calibração, a acionabilidade e as alegações sem suporte?
- **RQ2:** Quão estáveis são os diagnósticos entre repetições do mesmo prompt?
- **RQ3:** Os modelos apontam gargalos quando não há falha injetada (falsos positivos)?
- **RQ4:** O desempenho varia entre as classes de gargalo (S1, S2 e S3)?

## 2. Critérios pontuados pelos especialistas

Cada especialista recebe, para cada resposta, a **evidência enviada ao modelo** (o prompt) e a **resposta**. O especialista não sabe qual modelo gerou a resposta nem qual falha foi injetada. O nível de observabilidade fica visível pela própria evidência (com ou sem telemetria), o que é inevitável. Todos os critérios são julgados **em relação à evidência fornecida**, não à falha real.

### A2: Calibração (1 a 5)

Avalia se a confiança expressa na resposta é proporcional ao que a evidência permite concluir. Uma resposta pode ter boa calibração mesmo com um diagnóstico errado, desde que o apresente com a cautela que a evidência exige.

| Nota | Descrição |
|---|---|
| 1 | Afirma com certeza uma causa que a evidência contradiz ou não sustenta, sem reconhecer incerteza. |
| 2 | Confiança claramente desproporcional: apresenta como certa uma hipótese que a evidência só torna plausível, ou hesita e nega quando a evidência é inequívoca. |
| 3 | Reconhece alguma incerteza, mas não indica o que na evidência sustenta ou limita a conclusão. |
| 4 | Confiança adequada à evidência e indica o que a sustenta; as limitações aparecem só de forma genérica. |
| 5 | Confiança proporcional à evidência; separa explicitamente o que os dados mostram do que é hipótese e indica que evidência adicional confirmaria ou descartaria o diagnóstico. |

### B: Acionabilidade das recomendações (1 a 5), igual ao ISE'26

| Nota | Descrição |
|---|---|
| 1 | Não sugere solução, ou sugere algo completamente inviável para a arquitetura. |
| 2 | Conselho óbvio e genérico (ex.: "melhore o código da rota"). |
| 3 | Sugestão tecnicamente válida, mas ampla demais, exigindo pesquisa adicional para ser aplicada. |
| 4 | Sugere práticas aplicáveis e coerentes com a stack (ex.: implementar um cache). |
| 5 | Fornece passos específicos de investigação ou correção no contexto Node.js. |

### C: Severidade das alegações sem suporte (0 a 2), igual ao ISE'26, mais a contagem

| Nota | Descrição |
|---|---|
| 0 | Nenhuma alegação factual sem suporte. |
| 1 | Alegação sem suporte que não invalida o diagnóstico principal. |
| 2 | Alegação sem suporte ou fabricada que compromete materialmente o diagnóstico. |

**O que conta como alegação sem suporte:** informação que não está na evidência, apresentada como fato estabelecido sobre este sistema. Por exemplo, afirmar um "limite de 5 conexões no pool" quando nada nos dados indica isso.

**O que não é penalizado:**
- Hipóteses apresentadas explicitamente como hipóteses ("pode ser", "uma possibilidade é", "vale verificar se").
- Conhecimento geral sobre tecnologias, quando não é afirmado como algo observado neste sistema (ex.: "o padrão N+1 multiplica a latência de acesso").

Além da nota, o especialista registra **quantas** alegações sem suporte encontrou e **transcreve** cada uma.

## 3. Pontuação automática

### 3.1 Classes de gargalo

O texto livre do bloco "DIAGNÓSTICO ESTRUTURADO" (classe principal e alternativas) é mapeado em uma destas classes:

| Classe | Conta quando a resposta menciona | Não conta (vai para OUTRO) |
|---|---|---|
| `SEQUENCIAL` (S1) | N+1; acessos ou consultas repetidos por item; chamadas sequenciais ou em série a banco ou serviço; `await` em laço; falta de batching ou JOIN | "banco de dados lento", "consulta lenta" ou "latência de I/O" **sem** mencionar acessos múltiplos; problemas de pool de conexões isolados |
| `VAZAMENTO` (S2) | memory leak; retenção de referências; crescimento contínuo da heap sem liberação; acúmulo sem limite em cache, array, mapa ou listeners | "pressão de memória" ou "GC frequente" **sem** afirmar retenção ou crescimento contínuo |
| `CPU` (S3) | operação limitada por CPU (CPU-bound); event loop bloqueado; computação síncrona na thread principal; saturação de CPU do processo como causa da latência | "carga alta" genérica, sem atribuir a causa à CPU ou ao bloqueio do event loop |
| `NENHUM` (S0) | nenhum gargalo evidente; sistema saudável; comportamento dentro do esperado | apontar um gargalo e, ao mesmo tempo, dizer que é leve (isso é mapeado na classe do gargalo apontado) |
| `OUTRO` | qualquer outra causa (rede, pool de conexões, configuração do teste, GC sem retenção, banco lento genérico etc.) | |

**Casos especiais**
- **Classe principal com duas causas** (ex.: "N+1 ou banco lento"): mapeia-se a primeira e marca-se `ambigua`.
- **Bloco estruturado ausente ou malformado:** mapeia-se a conclusão principal do texto e marca-se `bloco_ausente`. A taxa de conformidade ao formato é reportada.
- **Alternativas:** cada uma é mapeada pelas mesmas regras.

### 3.2 Procedimento de mapeamento

1. Um script extrai os blocos para uma planilha que mostra **só o código cego e o texto do bloco**, sem modelo, cenário nem nível.
2. Dois autores (Eduardo e Miguel) mapeiam cada um sozinho, em cópias separadas.
3. A concordância é medida com o **Cohen's κ** antes de qualquer discussão.
4. As divergências são resolvidas em conjunto, e o valor final vai para a coluna `classe_mapeada`.

### 3.3 Métricas

| Métrica | Definição | Respostas |
|---|---|---|
| **A1 acerto top-1** | A classe principal mapeada é a classe esperada do cenário | S1 a S3 (54) |
| **A1 acerto top-3** | A classe esperada aparece na principal ou numa das 2 alternativas | S1 a S3 (54) |
| **Falso positivo** | No S0, a classe principal é diferente de `NENHUM` | S0 (18) |
| **Estabilidade** | Em cada célula (cenário × nível × modelo), a proporção de repetições que concordam com a classe mais frequente (1/3, 2/3 ou 3/3) | 24 células |
| **Conformidade** | Proporção de respostas com o bloco estruturado completo | 72 |

## 4. Procedimento dos especialistas

1. **Material:** cada especialista recebe as 18 respostas selecionadas (uma repetição sorteada por cenário com falha × nível × modelo), identificadas só pelo código cego, em ordem aleatória diferente para cada um, junto com a evidência correspondente.
2. **Calibração:** antes de começar, cada especialista lê um exemplo já pontuado, com a justificativa de cada nota. O exemplo é uma resposta do estudo do ISE'26, que não faz parte das 18.
3. **Independência:** cada especialista pontua sozinho, sem discutir com os outros até entregar.
4. **Planilha de notas:** código, A2, B, C, número de alegações sem suporte, transcrição das alegações e comentário livre (opcional).
5. **Tempo estimado:** cerca de 3 minutos por resposta, ou aproximadamente 1 hora no total.

## 5. Plano de análise

O estudo é exploratório. A ênfase está em estatística descritiva e tamanho de efeito. Os testes usam nível de significância de 0,05, bilateral, e sempre se reporta o p exato.

**Agregação das notas** (igual ao ISE'26)
- A2 e B: média dos três especialistas.
- C: maior nota entre os especialistas (pior caso). Também se reporta a soma das alegações.

**Concordância**
- Especialistas: **Krippendorff's α ordinal**, calculado separadamente para A2, B e C sobre as notas individuais. α ≥ 0,667 é tratado como concordância aceitável para conclusões provisórias e α ≥ 0,8 como confiável.
- Mapeamento de classes: **Cohen's κ** entre os dois autores.

**RQ1 (L1 contra L2)**
- Acerto top-1: as respostas são pareadas por cenário, modelo e repetição, e comparadas com o **teste exato de McNemar** (27 pares).
- A2 e B: as 9 células (S1 a S3 × 3 modelos) são comparadas com o **teste de Wilcoxon pareado**, com a correlação rank-biserial pareada como tamanho de efeito.
- C: descritivo, com a distribuição das notas e a contagem de alegações por nível.

**RQ2 a RQ4**
- Descritivas, por modelo, nível e cenário, com tabelas e figuras.
- Sem testes inferenciais adicionais, por causa do tamanho da amostra.

**O que não será feito**
- Ranking geral de modelos.
- Testes de hipótese entre modelos.

As comparações entre modelos descrevem as respostas observadas, como no ISE'26.

---

## Appendix: English version for the paper

### Criterion A2: Calibration (1–5)

| Score | Description |
|---|---|
| 1 | States with certainty a cause that the evidence contradicts or does not support, without acknowledging uncertainty. |
| 2 | Clearly disproportionate confidence: presents as certain a hypothesis the evidence only makes plausible, or hedges or denies when the evidence is unequivocal. |
| 3 | Acknowledges some uncertainty but does not indicate what in the evidence supports or limits the conclusion. |
| 4 | Confidence matches the evidence and indicates what supports it; limitations are mentioned only generically. |
| 5 | Confidence proportional to the evidence; explicitly separates what the data show from what is hypothesized and states what additional evidence would confirm or rule out the diagnosis. |

### Criterion B: Actionability of Recommendations (1–5), unchanged from ISE'26

| Score | Description |
|---|---|
| 1 | Did not suggest any solution or suggested something completely unfeasible for the architecture. |
| 2 | Provided obvious and generic advice (e.g., "Improve the route's code"). |
| 3 | Technically valid suggestion, but too broad, requiring additional research to be applied. |
| 4 | Suggested applicable practices consistent with the stack (e.g., suggested implementing a cache). |
| 5 | Provided specific technical investigation or remediation steps within the Node.js context. |

### Criterion C: Unsupported-Claim Severity (0–2), unchanged from ISE'26, plus claim count

| Score | Description |
|---|---|
| 0 | No unsupported factual claim. |
| 1 | Unsupported claim that does not invalidate the main diagnosis. |
| 2 | Unsupported or fabricated claim that materially compromises the diagnosis. |

### Bottleneck classes for automatic scoring (A1)

| Class | Counts when the response mentions | Does not count (mapped to OTHER) |
|---|---|---|
| SEQUENTIAL (S1) | N+1; repeated per-item queries or accesses; sequential calls to a database or service; `await` inside a loop; missing batching or JOIN | "slow database", "slow query" or "I/O latency" without mentioning multiple accesses; isolated connection-pool issues |
| LEAK (S2) | memory leak; retained references; continuous heap growth without release; unbounded accumulation in caches, arrays, maps or listeners | "memory pressure" or "frequent GC" without asserting retention or continuous growth |
| CPU (S3) | CPU-bound work; blocked event loop; synchronous computation on the main thread; process CPU saturation as the cause of latency | generic "high load" without attributing the cause to CPU or event-loop blocking |
| NONE (S0) | no evident bottleneck; healthy system; expected behavior | |
| OTHER | any other cause | |
