# Coleta das respostas dos LLMs (extensão JSERD)

Este diretório gera os 72 prompts da coleta e a planilha onde cada submissão é registrada.

| Fator | Níveis |
|---|---|
| Cenário | S0 sem falha (controle) · S1 N+1 · S2 memory leak · S3 bloqueio de CPU |
| Observabilidade | L1 black-box (só K6) · L2 grey-box (K6 + telemetria) |
| Modelo | Gemini · Claude · ChatGPT (interfaces web gratuitas) |
| Repetições | 3 |

## Arquivos

- `config.json`: cenários, rotas, modelos, número de repetições e a semente do sorteio.
- `prompt_L1.md` e `prompt_L2.md`: os textos dos prompts. Para mudar o prompt, edite aqui, nunca nos arquivos gerados.
- `gerar_prompts.mjs`: gera os prompts e a planilha.
- `dados/`: resultados do teste de carga (você cria, veja abaixo).
- `saida/`: o que vai ser usado na coleta (gerado).

## Passo 1: dados do teste de carga

Os dados são gerados pelo ambiente em `../experimento/` (ver o `LEIA-ME.md` de lá). Na pasta `experimento/`:

```bash
docker compose run --rm experimento
```

Isso roda **um** teste K6 por cenário e grava:

```
dados/S0/k6_summary.json    (saída de --summary-export)
dados/S0/telemetria.log     (telemetria do servidor durante o teste)
dados/S1/...
dados/S2/...
dados/S3/...
```

A mesma execução alimenta os dois níveis, os três modelos e as três repetições. Assim, as diferenças entre respostas vêm do modelo e do nível de observabilidade, não de variação do teste.

As rotas no prompt são rótulos neutros (`/api/rota-a` etc., em `config.json`), e a API usa esses mesmos nomes, para não revelar a falha. O script avisa se os dados contiverem termos como "problem", "leak" ou "n+1".

## Passo 2: gerar os prompts

Para uma prévia, sem os dados:

```bash
node gerar_prompts.mjs --rascunho
```

Com os dados prontos:

```bash
node gerar_prompts.mjs
```

Depois que a coleta começar, o script se recusa a sobrescrever `saida/registro.csv`.

## Passo 3: submeter

Siga a ordem de `saida/registro.csv`. Para dividir o trabalho, filtre por modelo; a ordem continua aleatória dentro de cada um.

Para cada linha:

1. Abra **uma conversa nova**, em modo temporário/anônimo se a plataforma tiver.
2. Confira: memória e personalização desativadas, nenhum arquivo, busca ou ferramenta ativada.
3. Cole o conteúdo **inteiro** do arquivo de `arquivo_prompt`.
4. Salve a resposta completa, sem editar, em `saida/respostas/<id>.md`.
5. Preencha na planilha: `executor`, `data_hora`, `modelo_exibido` (o nome que a interface mostra), `chat_temporario` (sim/não) e `aviso_limite` (se a plataforma avisou que trocou de modelo ou atingiu o limite gratuito).

As colunas `classe_principal`, `confianca`, `alternativas` e `classe_mapeada` ficam para a etapa de análise.

### Coleta pelo Google Sheets

Para duas pessoas coletarem ao mesmo tempo sem conflito no Git, a coleta usa uma planilha compartilhada no Google Sheets em vez de editar `registro.csv` direto. A planilha não tem o código cego.

```bash
node planilha_coleta.mjs gerar        # cria saida/planilha_coleta.csv para subir no Google Sheets
```

Na planilha, cada linha tem o link do prompt no GitHub (botão "Copy raw file" copia o texto exato). A resposta vai na coluna `resposta`: dê **duplo clique** na célula antes de colar, senão o Sheets espalha o texto por várias linhas. Se a célula mostrar `#ERROR!`, comece o texto com um apóstrofo (`'`).

Depois da coleta, baixe a planilha (Arquivo > Fazer download > CSV) e importe:

```bash
node planilha_coleta.mjs importar <planilha.csv>
```

O script grava `saida/respostas/<id>.md`, preenche as colunas da coleta em `registro.csv` e lista o que conferir (metadados faltando, bloco estruturado ausente, texto colado fora da célula). Pode ser rodado várias vezes: respostas já gravadas e iguais são ignoradas.

## Avaliação humana

A coluna `avaliacao_humana` marca 18 respostas: uma repetição sorteada por combinação de cenário com falha, nível e modelo. Os avaliadores recebem só essas, identificadas pelo `codigo_cego`, sem o nome do modelo. A planilha completa fica só com os autores.

## Reprodutibilidade

`saida/manifesto.json` guarda a semente, a configuração e o hash de cada prompt. Inclua `config.json`, os templates, o script, `dados/` e `saida/` no pacote de replicação do Zenodo.
