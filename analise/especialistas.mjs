#!/usr/bin/env node
// Passo 3 da análise: notas dos especialistas.
//
// Coloque as planilhas devolvidas em analise/notas/notas_avaliador_<n>.csv
// (uma por especialista, quantos forem; mínimo 2) e rode:
//   node especialistas.mjs
//
// Calcula, conforme o plano de análise (avaliacao/RUBRICA.md, Seção 5):
//   - Krippendorff's alpha ordinal para A2, B e C, sobre as notas individuais;
//   - agregação: média de A2 e B, maior C, soma das alegações;
//   - Wilcoxon pareado exato L1 × L2 para A2 e B nas 9 células, com rank-biserial;
//   - C descritivo por nível.
// Saídas: analise/resultados/especialistas.json, artigo/tab-especialistas.tex, artigo/tab-concordancia.tex

import { writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { raizRepositorio, lerRegistro, lerCsv } from './lib/dados.mjs';
import { alphaKrippendorff, wilcoxonPareadoExato } from './lib/estatistica.mjs';
import { escreverTabelaLatex, NOME_MODELO, NOME_CENARIO, fmt, fmtP } from './lib/latex.mjs';

const raiz = raizRepositorio();
const dirRes = join(raiz, 'analise', 'resultados');
mkdirSync(dirRes, { recursive: true });

const registro = lerRegistro(raiz).filter((it) => it.avaliacao_humana === 'sim');
const porCodigo = new Map(registro.map((it) => [it.codigo_cego, it]));
const codigos = registro.map((it) => it.codigo_cego);

const FAIXA = { A2: [1, 5], B: [1, 5], C: [0, 2] };
const dirNotas = join(raiz, 'analise', 'notas');
const numeros = existsSync(dirNotas)
  ? readdirSync(dirNotas).map((f) => f.match(/^notas_avaliador_(\d+)\.csv$/)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b)
  : [];
if (numeros.length < 2) {
  console.error(`São necessárias ao menos 2 planilhas notas_avaliador_<n>.csv em ${dirNotas} (encontradas: ${numeros.length}).`);
  process.exit(1);
}
console.log(`Especialistas: ${numeros.length} (${numeros.map((n) => `notas_avaliador_${n}.csv`).join(', ')})`);
const POR_EXTENSO = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const nEspecialistas = POR_EXTENSO[numeros.length] ?? String(numeros.length);
const notas = numeros.map((n) => {
  const caminho = join(dirNotas, `notas_avaliador_${n}.csv`);
  const linhas = lerCsv(caminho);
  const mapa = new Map();
  const erros = [];
  for (const l of linhas) {
    if (!porCodigo.has(l.codigo_cego)) { erros.push(`código desconhecido ${l.codigo_cego}`); continue; }
    const reg = {};
    for (const [crit, [min, max]] of Object.entries(FAIXA)) {
      const v = Number(String(l[crit]).replace(',', '.'));
      if (!Number.isInteger(v) || v < min || v > max) erros.push(`${l.codigo_cego}: ${crit} = "${l[crit]}"`);
      reg[crit] = v;
    }
    reg.alegacoes = Number(l.n_alegacoes || 0);
    if (!Number.isInteger(reg.alegacoes) || reg.alegacoes < 0) erros.push(`${l.codigo_cego}: n_alegacoes = "${l.n_alegacoes}"`);
    mapa.set(l.codigo_cego, reg);
  }
  const faltam = codigos.filter((c) => !mapa.has(c));
  if (erros.length || faltam.length) {
    console.error(`notas_avaliador_${n}.csv: ${erros.length} erro(s), ${faltam.length} resposta(s) sem nota.`);
    for (const e of erros.slice(0, 10)) console.error(`  - ${e}`);
    process.exit(1);
  }
  return mapa;
});

// Concordância
const alfa = Object.fromEntries(['A2', 'B', 'C'].map((crit) => [
  crit,
  alphaKrippendorff(notas.map((m) => codigos.map((c) => m.get(c)[crit])), 'ordinal').alpha,
]));

// Agregação por resposta
const media = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const mediana = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length / 2; return s.length % 2 ? s[Math.floor(m)] : (s[m - 1] + s[m]) / 2; };
const agregado = registro.map((it) => {
  const vs = notas.map((m) => m.get(it.codigo_cego));
  return {
    codigo_cego: it.codigo_cego, cenario: it.cenario, nivel: it.nivel, modelo: it.modelo,
    A2: media(vs.map((v) => v.A2)), B: media(vs.map((v) => v.B)), C: Math.max(...vs.map((v) => v.C)),
    alegacoes: vs.reduce((s, v) => s + v.alegacoes, 0),
  };
});

// Wilcoxon L1 × L2 nas 9 células (cenário com falha × modelo)
const MODELOS = ['gemini', 'claude', 'chatgpt'];
const FALHAS = ['S1', 'S2', 'S3'];
const celulas = [];
for (const c of FALHAS) for (const mo of MODELOS) {
  const l1 = agregado.find((a) => a.cenario === c && a.modelo === mo && a.nivel === 'L1');
  const l2 = agregado.find((a) => a.cenario === c && a.modelo === mo && a.nivel === 'L2');
  if (l1 && l2) celulas.push({ cenario: c, modelo: mo, l1, l2 });
}
const teste = Object.fromEntries(['A2', 'B'].map((crit) => {
  const x = celulas.map((ce) => ce.l1[crit]);
  const y = celulas.map((ce) => ce.l2[crit]);
  return [crit, { ...wilcoxonPareadoExato(x, y), mediana_L1: mediana(x), mediana_L2: mediana(y) }];
}));
const descritivoC = Object.fromEntries(['L1', 'L2'].map((n) => {
  const g = agregado.filter((a) => a.nivel === n);
  return [n, { c0: g.filter((a) => a.C === 0).length, c1: g.filter((a) => a.C === 1).length, c2: g.filter((a) => a.C === 2).length, alegacoes: g.reduce((s, a) => s + a.alegacoes, 0), n: g.length }];
}));

writeFileSync(join(dirRes, 'especialistas.json'), JSON.stringify({ n_especialistas: numeros.length, alfa, teste, descritivoC, agregado }, null, 2) + '\n');

// ---------------------------------------------------------------------------
// Tabelas LaTeX
// ---------------------------------------------------------------------------
const linhas = celulas.map((ce, i) =>
  `${i % 3 === 0 ? NOME_CENARIO[ce.cenario] : ''} & ${NOME_MODELO[ce.modelo]} & ${fmt(ce.l1.A2, 1)} & ${fmt(ce.l1.B, 1)} & ${ce.l1.C} & ${fmt(ce.l2.A2, 1)} & ${fmt(ce.l2.B, 1)} & ${ce.l2.C} \\\\`);
escreverTabelaLatex(raiz, 'tab-especialistas.tex', `\\begin{table*}[!ht]
\\caption{Expert ratings per faulty scenario, model and observability level: mean of the ${nEspecialistas} experts for A2 (calibration) and B (actionability), and the highest severity assigned for C (unsupported claims).}
\\label{tab:experts}
\\centering
\\small
\\begin{tabular}{@{}llrrrrrr@{}}
\\hline\\hline
 & & \\multicolumn{3}{c}{\\textbf{L1 (black-box)}} & \\multicolumn{3}{c}{\\textbf{L2 (grey-box)}} \\\\
\\textbf{Scenario} & \\textbf{Model} & \\textbf{A2} & \\textbf{B} & \\textbf{C} & \\textbf{A2} & \\textbf{B} & \\textbf{C} \\\\
\\hline
${linhas.join('\n')}
\\hline\\hline
\\end{tabular}
\\end{table*}
`);

const linhaTeste = (crit, nome) => {
  const t = teste[crit];
  return `${nome} & ${fmt(alfa[crit])} & ${fmt(t.mediana_L1, 1)} & ${fmt(t.mediana_L2, 1)} & ${t.n} & ${fmtP(t.p)} & ${fmt(t.rankBiserial)} \\\\`;
};
escreverTabelaLatex(raiz, 'tab-concordancia.tex', `\\begin{table}[!ht]
\\caption{Inter-rater agreement (ordinal Krippendorff's $\\alpha$) and paired comparison of L1 and L2 over the nine faulty cells (exact Wilcoxon signed-rank; $n$ excludes ties; $r$: matched-pairs rank-biserial correlation, positive when L2 scores higher). C is reported descriptively: its L1 and L2 columns give the number of cells whose highest rating across experts is 0/1/2.}
\\label{tab:agreement}
\\centering
\\small
\\setlength{\\tabcolsep}{4pt}
\\begin{tabular}{@{}lrrrrrr@{}}
\\hline\\hline
\\textbf{Criterion} & \\textbf{$\\alpha$} & \\textbf{Md L1} & \\textbf{Md L2} & \\textbf{$n$} & \\textbf{$p$} & \\textbf{$r$} \\\\
\\hline
${linhaTeste('A2', 'A2 Calibration')}
${linhaTeste('B', 'B Actionability')}
C Unsupp.\\ claims & ${fmt(alfa.C)} & ${descritivoC.L1.c0}/${descritivoC.L1.c1}/${descritivoC.L1.c2} & ${descritivoC.L2.c0}/${descritivoC.L2.c1}/${descritivoC.L2.c2} & -- & -- & -- \\\\
\\hline\\hline
\\end{tabular}
\\end{table}
`);

console.log(`alpha ordinal: A2 ${fmt(alfa.A2)}, B ${fmt(alfa.B)}, C ${fmt(alfa.C)}`);
for (const crit of ['A2', 'B']) {
  const t = teste[crit];
  console.log(`${crit}: mediana L1 ${fmt(t.mediana_L1, 1)} x L2 ${fmt(t.mediana_L2, 1)}; Wilcoxon p = ${t.p.toFixed(4)}, r = ${fmt(t.rankBiserial)}`);
}
console.log(`C: L1 ${JSON.stringify(descritivoC.L1)}; L2 ${JSON.stringify(descritivoC.L2)}`);
