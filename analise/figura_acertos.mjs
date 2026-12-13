#!/usr/bin/env node
// Figura do artigo: classe principal de cada resposta por cenário, modelo e nível.
//
// Lê analise/resultados/metricas.json (gerado por metricas.mjs) e escreve
// artigo/fig-acertos.tex (TikZ). Rode depois de metricas.mjs:
//   node figura_acertos.mjs
//
// Cada célula (cenário × modelo × nível) tem três quadrados, um por repetição,
// ordenados por classe (corretos primeiro), não pela ordem de envio.
// Cor = resultado (correto, outra classe nomeada, causa OTHER); letra = classe.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { raizRepositorio } from './lib/dados.mjs';
import { escreverTabelaLatex } from './lib/latex.mjs';

const raiz = raizRepositorio();
const metricas = JSON.parse(readFileSync(join(raiz, 'analise', 'resultados', 'metricas.json'), 'utf8'));

const CENARIOS = ['S0', 'S1', 'S2', 'S3'];
const ROTULO_CENARIO = { S0: 'S0 Control', S1: 'S1 Sequential', S2: 'S2 Leak', S3: 'S3 CPU' };
const ESPERADA = { S0: 'NENHUM', S1: 'SEQUENCIAL', S2: 'VAZAMENTO', S3: 'CPU' };
const LETRA = { SEQUENCIAL: 'S', VAZAMENTO: 'L', CPU: 'C', NENHUM: 'N', OUTRO: 'O' };
const MODELOS = [['gemini', 'Gemini'], ['claude', 'Claude'], ['chatgpt', 'ChatGPT']];
const NIVEIS = [['L1', 'L1'], ['L2', 'L2']];

const celula = new Map(metricas.estabilidade.detalhe.map((d) => [`${d.cenario}|${d.nivel}|${d.modelo}`, d.classes]));

const resultado = (cenario, classe) => {
  if (classe === ESPERADA[cenario]) return 'certo';
  if (classe === 'OUTRO') return 'outro';
  return 'errado';
};
const ORDEM = { certo: 0, errado: 1, outro: 2 };

// Geometria (cm).
const LADO = 0.34;
const PASSO = 0.40;          // lado + espaço entre quadrados
const LARG_CELULA = 3 * PASSO - (PASSO - LADO);
const ESP_COLUNA = 0.30;
const X0 = 0;                // primeira coluna de dados
const ALT_LINHA = 0.46;
const ESP_NIVEL = 0.30;

const marcas = [];
let y = 0;
const linhasY = [];
for (const [nivel, rotuloNivel] of NIVEIS) {
  const yInicio = y;
  for (const [modelo, nomeModelo] of MODELOS) {
    linhasY.push({ y, nomeModelo });
    CENARIOS.forEach((cen, j) => {
      const classes = celula.get(`${cen}|${nivel}|${modelo}`);
      if (!classes) throw new Error(`Célula ausente: ${cen} ${nivel} ${modelo}`);
      const respostas = Object.entries(classes)
        .flatMap(([classe, n]) => Array(n).fill(classe))
        .map((classe) => ({ classe, res: resultado(cen, classe) }))
        .sort((a, b) => ORDEM[a.res] - ORDEM[b.res] || a.classe.localeCompare(b.classe));
      respostas.forEach(({ classe, res }, k) => {
        const x = X0 + j * (LARG_CELULA + ESP_COLUNA) + k * PASSO;
        marcas.push(`\\node[q${res}] at (${(x + LADO / 2).toFixed(3)},${(-y).toFixed(3)}) {${LETRA[classe]}};`);
      });
    });
    y += ALT_LINHA;
  }
  const yFim = y - ALT_LINHA;
  marcas.push(`\\draw[gray!60] (-1.55,${(-yInicio + 0.17).toFixed(3)}) -- (-1.55,${(-yFim - 0.17).toFixed(3)});`);
  marcas.push(`\\node[rotate=90, font=\\footnotesize\\bfseries] at (-1.75,${(-(yInicio + yFim) / 2).toFixed(3)}) {${rotuloNivel}};`);
  y += ESP_NIVEL;
}
for (const { y: yl, nomeModelo } of linhasY) {
  marcas.push(`\\node[anchor=east, font=\\footnotesize] at (-0.12,${(-yl).toFixed(3)}) {${nomeModelo}};`);
}
CENARIOS.forEach((cen, j) => {
  const xc = X0 + j * (LARG_CELULA + ESP_COLUNA) + LARG_CELULA / 2;
  const [codigo, nome] = ROTULO_CENARIO[cen].split(' ');
  marcas.push(`\\node[font=\\footnotesize\\bfseries] at (${xc.toFixed(3)},0.68) {${codigo}};`);
  marcas.push(`\\node[font=\\scriptsize] at (${xc.toFixed(3)},0.38) {${nome}};`);
});

const yLegenda = -(y - ESP_NIVEL) - 0.15;
const legenda = [
  ['certo', '', 'correct class'],
  ['errado', '', 'another named class'],
  ['outro', '', 'other cause'],
];
const larguraDados = 4 * LARG_CELULA + 3 * ESP_COLUNA;
const xsLegenda = [-1.75, 0.55, 3.15];
legenda.forEach(([res, , texto], i) => {
  marcas.push(`\\node[q${res}, minimum size=0.26cm] at (${(xsLegenda[i] + 0.13).toFixed(3)},${yLegenda.toFixed(3)}) {};`);
  marcas.push(`\\node[anchor=west, font=\\scriptsize] at (${(xsLegenda[i] + 0.30).toFixed(3)},${yLegenda.toFixed(3)}) {${texto}};`);
});
marcas.push(`\\node[anchor=west, font=\\scriptsize, text width=${(larguraDados + 1.75).toFixed(2)}cm] at (-1.75,${(yLegenda - 0.38).toFixed(3)}) {Letters: S sequential, L leak, C CPU, N none, O other.};`);

const conteudo = `\\begin{figure}[!ht]
\\centering
\\definecolor{qcerto}{HTML}{257DE0}
\\definecolor{qerrado}{HTML}{F47230}
\\definecolor{qoutro}{HTML}{D4D4D4}
\\begin{tikzpicture}[
  q/.style={minimum size=${LADO}cm, inner sep=0pt, font=\\scriptsize\\sffamily, rounded corners=0.6pt},
  qcerto/.style={q, fill=qcerto, text=white},
  qerrado/.style={q, fill=qerrado, text=black},
  qoutro/.style={q, fill=qoutro, text=black!80},
]
${marcas.join('\n')}
\\end{tikzpicture}
\\caption{Main class of each of the 72 responses. Each cell holds the three repetitions of one scenario, model, and level, ordered by class rather than by submission. With the load-test summary alone (L1), no response to a faulty scenario named the injected fault; with telemetry (L2), every response did for S2 and S3, and none did for S1.}
\\label{fig:classes}
\\end{figure}
`;

const caminho = escreverTabelaLatex(raiz, 'fig-acertos.tex', conteudo);
console.log(`Figura escrita em ${caminho}`);
