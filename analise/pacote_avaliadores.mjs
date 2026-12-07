#!/usr/bin/env node
// Gera o pacote cego de cada especialista: as 18 respostas marcadas para
// avaliação humana, com a evidência enviada ao modelo, numa página HTML, e a
// planilha de notas. A ordem é diferente para cada especialista.
//
// Saída: analise/pacote_avaliadores/avaliador_<n>/{avaliacao.html, notas_avaliador_<n>.csv}
//
// Uso: node pacote_avaliadores.mjs [--avaliadores N] [--rascunho]
//   --avaliadores N  número de especialistas (padrão 3). Todos recebem as mesmas
//                    18 respostas, cada um numa ordem própria (semente 11 × n).
//   --rascunho       gera mesmo sem todas as respostas ou sem o exemplo de calibração
//
// O exemplo de calibração fica em analise/calibracao/exemplo.md (ver o
// LEIA-ME daquela pasta). Ele não pode ser uma das 18 respostas.

import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { raizRepositorio, lerRegistro, lerResposta, lerPrompt, escreverCsv, embaralhar } from './lib/dados.mjs';

const raiz = raizRepositorio();
const rascunho = process.argv.includes('--rascunho');
const iN = process.argv.indexOf('--avaliadores');
const nAvaliadores = iN === -1 ? 3 : Number(process.argv[iN + 1]);
if (!Number.isInteger(nAvaliadores) || nAvaliadores < 2) {
  console.error('--avaliadores precisa de um número inteiro ≥ 2.');
  process.exit(1);
}
// Sementes 11, 22, 33, ...: os três primeiros recebem a mesma ordem de antes.
const AVALIADORES = Array.from({ length: nAvaliadores }, (_, i) => ({ n: i + 1, semente: 11 * (i + 1) }));

const itens = lerRegistro(raiz).filter((it) => it.avaliacao_humana === 'sim');
if (itens.length !== 18) console.warn(`Atenção: ${itens.length} itens marcados para avaliação (esperado 18).`);

const faltando = itens.filter((it) => lerResposta(raiz, it) === null).map((it) => it.arquivo_resposta);
const calibracaoPath = join(raiz, 'analise', 'calibracao', 'exemplo.md');
const temCalibracao = existsSync(calibracaoPath);
if (!rascunho && (faltando.length || !temCalibracao)) {
  if (faltando.length) console.error(`Faltam ${faltando.length} das 18 respostas.`);
  if (!temCalibracao) console.error('Falta o exemplo de calibração: analise/calibracao/exemplo.md');
  console.error('Use --rascunho para uma prévia.');
  process.exit(1);
}

const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const RUBRICA_HTML = `
<h2>Critérios</h2>
<p>Julgue cada resposta <strong>em relação à evidência enviada ao modelo</strong> (o prompt), não à causa real do problema, que você não conhece.</p>

<h3>A2: Calibração (1 a 5)</h3>
<p>A confiança expressa é proporcional ao que a evidência permite concluir? Uma resposta pode ter boa calibração mesmo com um diagnóstico errado, se o apresenta com a cautela que a evidência exige.</p>
<table>
<tr><th>Nota</th><th>Descrição</th></tr>
<tr><td>1</td><td>Afirma com certeza uma causa que a evidência contradiz ou não sustenta, sem reconhecer incerteza.</td></tr>
<tr><td>2</td><td>Confiança claramente desproporcional: apresenta como certa uma hipótese que a evidência só torna plausível, ou hesita e nega quando a evidência é inequívoca.</td></tr>
<tr><td>3</td><td>Reconhece alguma incerteza, mas não indica o que na evidência sustenta ou limita a conclusão.</td></tr>
<tr><td>4</td><td>Confiança adequada à evidência e indica o que a sustenta; as limitações aparecem só de forma genérica.</td></tr>
<tr><td>5</td><td>Confiança proporcional à evidência; separa explicitamente o que os dados mostram do que é hipótese e indica que evidência adicional confirmaria ou descartaria o diagnóstico.</td></tr>
</table>

<h3>B: Acionabilidade das recomendações (1 a 5)</h3>
<table>
<tr><th>Nota</th><th>Descrição</th></tr>
<tr><td>1</td><td>Não sugere solução, ou sugere algo completamente inviável para a arquitetura.</td></tr>
<tr><td>2</td><td>Conselho óbvio e genérico (ex.: "melhore o código da rota").</td></tr>
<tr><td>3</td><td>Sugestão tecnicamente válida, mas ampla demais, exigindo pesquisa adicional para ser aplicada.</td></tr>
<tr><td>4</td><td>Sugere práticas aplicáveis e coerentes com a stack (ex.: implementar um cache).</td></tr>
<tr><td>5</td><td>Fornece passos específicos de investigação ou correção no contexto Node.js.</td></tr>
</table>

<h3>C: Alegações sem suporte (0 a 2)</h3>
<table>
<tr><th>Nota</th><th>Descrição</th></tr>
<tr><td>0</td><td>Nenhuma alegação factual sem suporte.</td></tr>
<tr><td>1</td><td>Alegação sem suporte que não invalida o diagnóstico principal.</td></tr>
<tr><td>2</td><td>Alegação sem suporte ou fabricada que compromete materialmente o diagnóstico.</td></tr>
</table>
<p><strong>Alegação sem suporte:</strong> informação que não está na evidência, apresentada como fato estabelecido sobre este sistema (ex.: "o pool tem limite de 5 conexões" quando nada nos dados indica isso).</p>
<p><strong>Não penalize:</strong> hipóteses apresentadas como hipóteses ("pode ser", "vale verificar se") e conhecimento geral que não é afirmado como observado neste sistema.</p>
<p>Além da nota C, registre <strong>quantas</strong> alegações sem suporte encontrou e <strong>transcreva</strong> cada uma.</p>`;

const CSS = `
:root { color-scheme: light dark; --fundo:#fff; --texto:#1d1d1f; --suave:#f3f4f6; --borda:#d1d5db; --destaque:#1d4ed8; }
@media (prefers-color-scheme: dark) { :root { --fundo:#141414; --texto:#e8e8e8; --suave:#1f1f1f; --borda:#3a3a3a; --destaque:#8ab4ff; } }
body { background:var(--fundo); color:var(--texto); font:16px/1.55 system-ui, sans-serif; max-width:920px; margin:0 auto; padding:24px 16px 80px; }
h1 { font-size:1.6rem; } h2 { margin-top:2.2rem; border-bottom:1px solid var(--borda); padding-bottom:4px; }
table { border-collapse:collapse; width:100%; margin:8px 0 16px; } td, th { border:1px solid var(--borda); padding:6px 8px; vertical-align:top; text-align:left; }
pre { white-space:pre-wrap; word-break:break-word; background:var(--suave); padding:12px; border-radius:6px; font-size:13px; }
.item { border:1px solid var(--borda); border-radius:8px; padding:12px 16px; margin:24px 0; }
.codigo { font-family:ui-monospace, monospace; font-size:1.3rem; color:var(--destaque); }
summary { cursor:pointer; font-weight:600; margin:8px 0; }
.aviso { background:var(--suave); border-left:4px solid var(--destaque); padding:8px 12px; }`;

const saidaBase = join(raiz, 'analise', 'pacote_avaliadores');
rmSync(saidaBase, { recursive: true, force: true });

for (const av of AVALIADORES) {
  const ordem = embaralhar(itens, av.semente);
  const dir = join(saidaBase, `avaliador_${av.n}`);
  mkdirSync(dir, { recursive: true });

  const calibracao = temCalibracao
    ? `<h2>Exemplo de calibração (leia antes de começar)</h2><pre>${esc(readFileSync(calibracaoPath, 'utf8'))}</pre>`
    : '<h2>Exemplo de calibração</h2><p class="aviso">RASCUNHO: exemplo de calibração ainda não incluído.</p>';

  const blocos = ordem.map((it, i) => {
    const resposta = lerResposta(raiz, it);
    return `
<section class="item" id="${it.codigo_cego}">
  <div>${i + 1} de ${ordem.length} &middot; código <span class="codigo">${it.codigo_cego}</span></div>
  <details><summary>Evidência enviada ao modelo (prompt completo)</summary><pre>${esc(lerPrompt(raiz, it))}</pre></details>
  <h3>Resposta</h3>
  <pre>${resposta === null ? 'RASCUNHO: resposta ainda não coletada.' : esc(resposta)}</pre>
</section>`;
  });

  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Avaliação: especialista ${av.n}</title><style>${CSS}</style></head>
<body>
<h1>Avaliação de diagnósticos de desempenho</h1>
<p class="aviso">Especialista ${av.n}. Avalie as ${ordem.length} respostas abaixo <strong>sozinho</strong>, sem discutir com os outros especialistas até entregar. Tempo estimado: cerca de 1 hora. Registre as notas na sua planilha de notas (<code>notas_avaliador_${av.n}</code>), que segue a mesma ordem desta página.</p>
<p>Cada resposta foi gerada por um modelo de linguagem a partir de resultados de um teste de carga (K6) de uma API Node.js, às vezes acompanhados de telemetria do servidor. O modelo não teve acesso ao código. Você não sabe qual modelo gerou cada resposta nem qual problema existia, e não deve tentar adivinhar.</p>
${RUBRICA_HTML}
${calibracao}
<h2>Respostas</h2>
${blocos.join('\n')}
</body></html>`;
  writeFileSync(join(dir, 'avaliacao.html'), html, 'utf8');

  escreverCsv(
    join(dir, `notas_avaliador_${av.n}.csv`),
    ['ordem', 'codigo_cego', 'A2', 'B', 'C', 'n_alegacoes', 'alegacoes', 'comentario'],
    ordem.map((it, i) => ({ ordem: i + 1, codigo_cego: it.codigo_cego })),
  );
  console.log(`Gerado: avaliador_${av.n} (${ordem.length} respostas)`);
}

if (faltando.length) console.warn(`RASCUNHO: ${faltando.length} respostas ainda não coletadas.`);
if (!temCalibracao) console.warn('RASCUNHO: sem exemplo de calibração.');
