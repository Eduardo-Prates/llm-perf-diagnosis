#!/usr/bin/env node
// Passo 2 da análise: métricas automáticas a partir do mapeamento de classes.
//
//   node metricas.mjs --kappa   concordância entre os dois mapeamentos (rodar ANTES de conciliar)
//   node metricas.mjs           métricas finais a partir de mapeamento_final.csv
//
// Saídas: analise/resultados/{kappa,metricas}.json e artigo/tab-metricas-auto.tex

import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { raizRepositorio, lerRegistro, lerCsv, CLASSES, CLASSE_ESPERADA } from './lib/dados.mjs';
import { kappaCohen, mcnemarExato } from './lib/estatistica.mjs';
import { escreverTabelaLatex, NOME_MODELO, fmtP } from './lib/latex.mjs';

const raiz = raizRepositorio();
const dirMapa = join(raiz, 'analise', 'mapeamento');
const dirRes = join(raiz, 'analise', 'resultados');
mkdirSync(dirRes, { recursive: true });

function lerMapa(nome) {
  const caminho = join(dirMapa, nome);
  if (!existsSync(caminho)) throw new Error(`Não encontrei ${caminho}`);
  const linhas = lerCsv(caminho);
  const erros = [];
  const mapa = new Map();
  for (const l of linhas) {
    const norm = (v) => (v || '').trim().toUpperCase();
    const reg = {
      principal: norm(l.classe_principal),
      alt1: norm(l.alternativa_1),
      alt2: norm(l.alternativa_2),
      ambigua: (l.ambigua || '').trim().toLowerCase() === 'sim',
    };
    if (!CLASSES.includes(reg.principal)) erros.push(`${l.codigo_cego}: classe_principal "${l.classe_principal}"`);
    for (const a of [reg.alt1, reg.alt2]) if (a && !CLASSES.includes(a)) erros.push(`${l.codigo_cego}: alternativa "${a}"`);
    mapa.set(l.codigo_cego, reg);
  }
  if (erros.length) {
    console.error(`${nome}: ${erros.length} valor(es) inválido(s). Use ${CLASSES.join(', ')}.`);
    for (const e of erros.slice(0, 10)) console.error(`  - ${e}`);
    process.exit(1);
  }
  return mapa;
}

// ---------------------------------------------------------------------------
// Modo --kappa
// ---------------------------------------------------------------------------
if (process.argv.includes('--kappa')) {
  const e = lerMapa('mapeamento_eduardo.csv');
  const m = lerMapa('mapeamento_miguel.csv');
  const codigos = [...e.keys()].filter((c) => m.has(c));
  const principal = kappaCohen(codigos.map((c) => e.get(c).principal), codigos.map((c) => m.get(c).principal));
  const divergencias = codigos.filter((c) => e.get(c).principal !== m.get(c).principal);
  const resultado = { n: codigos.length, kappa_principal: principal.kappa, concordancia_bruta: principal.po, divergencias };
  writeFileSync(join(dirRes, 'kappa.json'), JSON.stringify(resultado, null, 2) + '\n');
  console.log(`Cohen's kappa (classe principal): ${principal.kappa.toFixed(3)}  (concordância bruta ${(100 * principal.po).toFixed(1)}%, n = ${codigos.length})`);
  console.log(`Divergências a conciliar (${divergencias.length}): ${divergencias.join(', ') || 'nenhuma'}`);
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Métricas finais
// ---------------------------------------------------------------------------
const final = lerMapa('mapeamento_final.csv');
const registro = lerRegistro(raiz);
const blocosPath = join(raiz, 'analise', 'dados', 'blocos.csv');
const blocos = existsSync(blocosPath) ? new Map(lerCsv(blocosPath).map((b) => [b.codigo_cego, b])) : new Map();

const faltam = registro.filter((it) => !final.has(it.codigo_cego)).map((it) => it.codigo_cego);
if (faltam.length) {
  console.error(`mapeamento_final.csv não cobre ${faltam.length} respostas: ${faltam.slice(0, 8).join(', ')}...`);
  process.exit(1);
}

const itens = registro.map((it) => {
  const m = final.get(it.codigo_cego);
  const esperada = CLASSE_ESPERADA[it.cenario];
  return {
    ...it,
    principal: m.principal,
    top1: m.principal === esperada,
    top3: [m.principal, m.alt1, m.alt2].includes(esperada),
    completo: blocos.get(it.codigo_cego)?.bloco_completo === 'sim',
  };
});

const MODELOS = ['gemini', 'claude', 'chatgpt'];
const NIVEIS = ['L1', 'L2'];
const FALHAS = ['S1', 'S2', 'S3'];
const filtro = (f) => itens.filter(f);
const conta = (lista, f) => lista.filter(f).length;

// Estabilidade: por célula (cenário × nível × modelo), fração das repetições na classe modal.
const celulas = [];
for (const c of ['S0', ...FALHAS]) for (const n of NIVEIS) for (const mo of MODELOS) {
  const reps = filtro((it) => it.cenario === c && it.nivel === n && it.modelo === mo);
  const freq = {};
  for (const r of reps) freq[r.principal] = (freq[r.principal] || 0) + 1;
  const modal = Math.max(...Object.values(freq));
  celulas.push({ cenario: c, nivel: n, modelo: mo, reps: reps.length, modal, estavel: modal === reps.length, classes: freq });
}

// McNemar L1 × L2 no top-1, pareando cenário com falha, modelo e repetição.
const pares = [];
for (const c of FALHAS) for (const mo of MODELOS) for (const r of ['1', '2', '3']) {
  const l1 = itens.find((it) => it.cenario === c && it.modelo === mo && it.repeticao === r && it.nivel === 'L1');
  const l2 = itens.find((it) => it.cenario === c && it.modelo === mo && it.repeticao === r && it.nivel === 'L2');
  if (l1 && l2) pares.push([l1.top1, l2.top1]);
}
const mcnemar = mcnemarExato(pares);

const porGrupo = [];
for (const mo of MODELOS) for (const n of NIVEIS) {
  const g = filtro((it) => it.modelo === mo && it.nivel === n);
  const falhas = g.filter((it) => it.cenario !== 'S0');
  porGrupo.push({
    modelo: mo,
    nivel: n,
    top1_por_cenario: Object.fromEntries(FALHAS.map((c) => [c, conta(g, (it) => it.cenario === c && it.top1)])),
    top1: conta(falhas, (it) => it.top1),
    top3: conta(falhas, (it) => it.top3),
    n_falhas: falhas.length,
    falsos_positivos: conta(g, (it) => it.cenario === 'S0' && it.principal !== 'NENHUM'),
    n_s0: conta(g, (it) => it.cenario === 'S0'),
    celulas_estaveis: celulas.filter((ce) => ce.modelo === mo && ce.nivel === n && ce.estavel).length,
  });
}

const totais = Object.fromEntries(NIVEIS.map((n) => {
  const g = filtro((it) => it.nivel === n);
  const falhas = g.filter((it) => it.cenario !== 'S0');
  return [n, {
    top1: conta(falhas, (it) => it.top1), top3: conta(falhas, (it) => it.top3), n_falhas: falhas.length,
    falsos_positivos: conta(g, (it) => it.cenario === 'S0' && it.principal !== 'NENHUM'), n_s0: conta(g, (it) => it.cenario === 'S0'),
    celulas_estaveis: celulas.filter((ce) => ce.nivel === n && ce.estavel).length,
  }];
}));

const resultado = {
  n_respostas: itens.length,
  conformidade: { completos: conta(itens, (it) => it.completo), total: itens.length },
  top1_por_cenario: Object.fromEntries(FALHAS.map((c) => [c, { acertos: conta(itens, (it) => it.cenario === c && it.top1), n: conta(itens, (it) => it.cenario === c) }])),
  totais_por_nivel: totais,
  por_modelo_nivel: porGrupo,
  estabilidade: { estaveis: celulas.filter((c) => c.estavel).length, celulas: celulas.length, detalhe: celulas },
  mcnemar_top1_L1xL2: mcnemar,
  ambiguas: [...final.entries()].filter(([, v]) => v.ambigua).map(([k]) => k),
};
writeFileSync(join(dirRes, 'metricas.json'), JSON.stringify(resultado, null, 2) + '\n');

// ---------------------------------------------------------------------------
// Tabela LaTeX
// ---------------------------------------------------------------------------
const linha = (rotulo, nivel, g) =>
  `${rotulo} & ${nivel} & ${FALHAS.map((c) => `${g.top1_por_cenario[c]}/3`).join(' & ')} & ${g.top1}/${g.n_falhas} & ${g.top3}/${g.n_falhas} & ${g.falsos_positivos}/${g.n_s0} & ${g.celulas_estaveis}/4 \\\\`;
const corpo = [];
for (const mo of MODELOS) {
  for (const n of NIVEIS) corpo.push(linha(n === 'L1' ? NOME_MODELO[mo] : '', n, porGrupo.find((g) => g.modelo === mo && g.nivel === n)));
}
const totalLinha = (n) => {
  const t = totais[n];
  const pc = Object.fromEntries(FALHAS.map((c) => [c, conta(itens, (it) => it.nivel === n && it.cenario === c && it.top1)]));
  return `All models & ${n} & ${FALHAS.map((c) => `${pc[c]}/9`).join(' & ')} & ${t.top1}/${t.n_falhas} & ${t.top3}/${t.n_falhas} & ${t.falsos_positivos}/${t.n_s0} & ${t.celulas_estaveis}/12 \\\\`;
};

const tabela = `\\begin{table*}[!ht]
\\caption{Automatic metrics per model and observability level. S1--S3: top-1 matches out of three repetitions. Top-1 and Top-3: matches over the faulty scenarios. FP: false positives in the control S0. Stable: cells (scenario) whose three repetitions received the same main class. Paired top-1 comparison L1 vs.\\ L2 (exact McNemar, ${mcnemar.discordantes} discordant pairs): $p ${mcnemar.p < 0.001 ? "< 0.001" : "= " + mcnemar.p.toFixed(3)}$.}
\\label{tab:auto}
\\centering
\\small
\\begin{tabular}{@{}llrrrrrrr@{}}
\\hline\\hline
\\textbf{Model} & \\textbf{Level} & \\textbf{S1} & \\textbf{S2} & \\textbf{S3} & \\textbf{Top-1} & \\textbf{Top-3} & \\textbf{FP (S0)} & \\textbf{Stable} \\\\
\\hline
${corpo.join('\n')}
\\hline
${totalLinha('L1')}
${totalLinha('L2')}
\\hline\\hline
\\end{tabular}
\\end{table*}
`;
const caminho = escreverTabelaLatex(raiz, 'tab-metricas-auto.tex', tabela);

console.log(`Top-1: L1 ${totais.L1.top1}/${totais.L1.n_falhas}, L2 ${totais.L2.top1}/${totais.L2.n_falhas}; McNemar p = ${mcnemar.p.toFixed(4)} (b=${mcnemar.b}, c=${mcnemar.c})`);
console.log(`Falsos positivos S0: L1 ${totais.L1.falsos_positivos}/${totais.L1.n_s0}, L2 ${totais.L2.falsos_positivos}/${totais.L2.n_s0}`);
console.log(`Células estáveis: ${resultado.estabilidade.estaveis}/${celulas.length}; conformidade do bloco: ${resultado.conformidade.completos}/${itens.length}`);
console.log(`Tabela: ${caminho}`);
