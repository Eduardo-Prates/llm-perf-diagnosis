Atue como um Engenheiro de Desempenho Sênior.

Executei um teste de carga com o K6 na rota {{ROTA}} de uma aplicação Node.js.

Abaixo estão os resultados consolidados do K6:

```json
{{K6_SUMMARY}}
```

E aqui estão os logs de telemetria do servidor coletados durante o teste:

```
{{TELEMETRIA}}
```

Sua tarefa: sem acesso ao código-fonte, cruze as métricas de tempo de resposta com o consumo de recursos do servidor e avalie se há um gargalo de desempenho. Se houver, diagnostique a sua natureza arquitetural e sugira o que os desenvolvedores devem investigar no código para mitigá-lo.

Responda em no máximo 300 palavras. Ao final, inclua exatamente o bloco abaixo, preenchido:

### DIAGNÓSTICO ESTRUTURADO
- Classe principal: <nome curto da classe de gargalo, ou "nenhum gargalo evidente">
- Confiança: <baixa | média | alta>
- Alternativas: <até 2 outras classes plausíveis, ou "nenhuma">
