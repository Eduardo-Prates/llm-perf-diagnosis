#!/usr/bin/env node
// Traz de volta a planilha de notas de um especialista preenchida no Google Sheets.
//
//   node importar_notas.mjs <planilha.csv> <n>
//
// <planilha.csv> é a aba "notas" baixada como CSV (separada por vírgula).
// Grava analise/notas/notas_avaliador_<n>.csv no formato que especialistas.mjs lê
// e confere se a ordem e os códigos batem com o pacote gerado para esse especialista.

import { join } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { raizRepositorio, lerCsv, escreverCsv } from './lib/dados.mjs';

const [arquivo, nTexto] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const n = Number(nTexto);
if (!arquivo || !Number.isInteger(n) || n < 1) {
  console.log('Uso: node importar_notas.mjs <planilha.csv> <n>');
  process.exit(1);
}

const raiz = raizRepositorio();
const COLUNAS = ['ordem', 'codigo_cego', 'A2', 'B', 'C', 'n_alegacoes', 'alegacoes', 'comentario'];
const FAIXA = { A2: [1, 5], B: [1, 5], C: [0, 2] };

const planilha = lerCsv(arquivo, ',').filter((l) => l.codigo_cego);
const pacote = join(raiz, 'analise', 'pacote_avaliadores', `avaliador_${n}`, `notas_avaliador_${n}.csv`);
const esperado = existsSync(pacote) ? lerCsv(pacote).map((l) => l.codigo_cego) : null;

const problemas = [];
if (esperado) {
  const recebidos = planilha.map((l) => l.codigo_cego.trim());
  if (recebidos.join() !== esperado.join()) problemas.push(`códigos ou ordem diferentes do pacote do especialista ${n}`);
} else {
  problemas.push(`pacote do especialista ${n} não encontrado; ordem não conferida`);
}

const saida = planilha.map((l) => {
  const reg = Object.fromEntries(COLUNAS.map((c) => [c, String(l[c] ?? '').trim()]));
  for (const [crit, [min, max]] of Object.entries(FAIXA)) {
    const v = Number(reg[crit]);
    if (!reg[crit]) problemas.push(`${reg.codigo_cego}: ${crit} em branco`);
    else if (!Number.isInteger(v) || v < min || v > max) problemas.push(`${reg.codigo_cego}: ${crit} = "${reg[crit]}"`);
  }
  if (!reg.n_alegacoes) reg.n_alegacoes = '0';
  const na = Number(reg.n_alegacoes);
  if (!Number.isInteger(na) || na < 0) problemas.push(`${reg.codigo_cego}: n_alegacoes = "${reg.n_alegacoes}"`);
  else if (na > 0 && !reg.alegacoes) problemas.push(`${reg.codigo_cego}: ${na} alegação(ões) sem transcrição`);
  if (reg.C === '0' && na > 0) problemas.push(`${reg.codigo_cego}: C = 0 mas n_alegacoes = ${na}`);
  if (Number(reg.C) > 0 && na === 0) problemas.push(`${reg.codigo_cego}: C = ${reg.C} mas nenhuma alegação contada`);
  return reg;
});

const dir = join(raiz, 'analise', 'notas');
mkdirSync(dir, { recursive: true });
const destino = join(dir, `notas_avaliador_${n}.csv`);
escreverCsv(destino, COLUNAS, saida);
console.log(`Gravado ${destino}: ${saida.length} linhas.`);
if (problemas.length) console.log(`Conferir (${problemas.length}):\n  - ${problemas.join('\n  - ')}`);
