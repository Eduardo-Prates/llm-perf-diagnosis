#!/usr/bin/env node
// Traz de volta uma planilha de mapeamento preenchida no Google Sheets.
//
//   node importar_mapeamento.mjs <planilha.csv> <eduardo|miguel|final>
//
// <planilha.csv> é a aba "mapeamento" baixada como CSV (Arquivo > Fazer download > CSV).
// Grava analise/mapeamento/mapeamento_<quem>.csv no formato que metricas.mjs lê,
// e lista linhas sem classe principal ou com valores fora da lista.

import { join } from 'node:path';
import { raizRepositorio, lerCsv, escreverCsv, CLASSES } from './lib/dados.mjs';

const [arquivo, quem] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!arquivo || !['eduardo', 'miguel', 'final'].includes(quem)) {
  console.log('Uso: node importar_mapeamento.mjs <planilha.csv> <eduardo|miguel|final>');
  process.exit(1);
}

const raiz = raizRepositorio();
const COLUNAS = ['codigo_cego', 'classe_principal_texto', 'alternativas_texto', 'texto_completo_se_sem_bloco', 'classe_principal', 'alternativa_1', 'alternativa_2', 'ambigua', 'observacao'];

// A planilha base (gerada por extrair.mjs) garante os 72 códigos e os textos originais.
const base = new Map(lerCsv(join(raiz, 'analise', 'mapeamento', 'mapeamento_eduardo.csv')).map((l) => [l.codigo_cego, l]));
const planilha = lerCsv(arquivo, ',');
const norm = (v) => (v || '').trim().toUpperCase();

const problemas = [];
const saida = [];
const vistos = new Set();
for (const l of planilha) {
  if (!l.codigo_cego) continue;
  const b = base.get(l.codigo_cego);
  if (!b) { problemas.push(`${l.codigo_cego}: código desconhecido`); continue; }
  vistos.add(l.codigo_cego);
  const reg = {
    codigo_cego: l.codigo_cego,
    classe_principal_texto: b.classe_principal_texto,
    alternativas_texto: b.alternativas_texto,
    texto_completo_se_sem_bloco: b.texto_completo_se_sem_bloco,
    classe_principal: norm(l.classe_principal),
    alternativa_1: norm(l.alternativa_1),
    alternativa_2: norm(l.alternativa_2),
    ambigua: (l.ambigua || '').trim().toLowerCase(),
    observacao: (l.observacao || '').trim(),
  };
  if (!reg.classe_principal) problemas.push(`${l.codigo_cego}: sem classe_principal`);
  for (const c of ['classe_principal', 'alternativa_1', 'alternativa_2']) {
    if (reg[c] && !CLASSES.includes(reg[c])) problemas.push(`${l.codigo_cego}: ${c} = "${reg[c]}"`);
  }
  if (reg.ambigua && !['sim', 'nao'].includes(reg.ambigua)) problemas.push(`${l.codigo_cego}: ambigua = "${reg.ambigua}"`);
  saida.push(reg);
}
for (const c of base.keys()) if (!vistos.has(c)) problemas.push(`${c}: não está na planilha`);

const destino = join(raiz, 'analise', 'mapeamento', `mapeamento_${quem}.csv`);
escreverCsv(destino, COLUNAS, saida);
const preenchidas = saida.filter((r) => r.classe_principal).length;
console.log(`Gravado ${destino}: ${preenchidas}/${base.size} com classe principal.`);
if (problemas.length) console.log(`Conferir (${problemas.length}):\n  - ${problemas.join('\n  - ')}`);
