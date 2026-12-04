#!/usr/bin/env node
// Coleta pelo Google Sheets: gera a planilha de coleta e importa as respostas de volta.
//
//   node planilha_coleta.mjs gerar
//       Cria saida/planilha_coleta.csv (separada por vírgula) para enviar ao Google Sheets.
//       A planilha não tem o código cego, só o que quem coleta precisa.
//
//   node planilha_coleta.mjs importar <planilha.csv> [--forcar]
//       Lê a planilha baixada do Google Sheets (Arquivo > Fazer download > CSV),
//       grava saida/respostas/<id>.md e preenche as colunas da coleta em saida/registro.csv.
//       Não sobrescreve uma resposta já gravada com texto diferente, a não ser com --forcar.

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerCsv, escreverCsv, extrairBloco } from '../analise/lib/dados.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const saida = join(dir, 'saida');
const registroPath = join(saida, 'registro.csv');
const REPO = 'https://github.com/Eduardo-Prates/llm-perf-diagnosis/blob/main/coleta/saida/';
const RESPONSAVEL = { chatgpt: 'Miguel', gemini: 'Eduardo', claude: 'Eduardo' };
const COLUNAS = ['ordem', 'id', 'modelo', 'plataforma', 'quem_coleta', 'link_do_prompt', 'data_hora', 'modelo_exibido', 'chat_temporario', 'aviso_limite', 'resposta', 'observacoes'];
// Colunas da planilha que vão para o registro.
const PARA_REGISTRO = { quem_coleta: 'executor', data_hora: 'data_hora', modelo_exibido: 'modelo_exibido', chat_temporario: 'chat_temporario', aviso_limite: 'aviso_limite', observacoes: 'observacoes' };

const registro = lerCsv(registroPath);
const [modo, arquivo] = process.argv.slice(2);

if (modo === 'gerar') {
  const linhas = registro.map((it) => ({
    ordem: it.ordem, id: it.id, modelo: it.modelo, plataforma: it.plataforma,
    quem_coleta: it.executor || RESPONSAVEL[it.modelo],
    link_do_prompt: REPO + it.arquivo_prompt,
    data_hora: it.data_hora, modelo_exibido: it.modelo_exibido, chat_temporario: it.chat_temporario,
    aviso_limite: it.aviso_limite, resposta: '', observacoes: it.observacoes,
  }));
  const campo = (v) => { const s = v == null ? '' : String(v); return /[,"\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
  const texto = [COLUNAS.join(','), ...linhas.map((l) => COLUNAS.map((c) => campo(l[c])).join(','))].join('\r\n') + '\r\n';
  writeFileSync(join(saida, 'planilha_coleta.csv'), texto, 'utf8');
  console.log(`Gerado saida/planilha_coleta.csv (${linhas.length} linhas).`);
} else if (modo === 'importar' && arquivo) {
  const forcar = process.argv.includes('--forcar');
  const planilha = lerCsv(arquivo, ',');
  const porId = new Map(registro.map((it) => [it.id, it]));
  const problemas = [];
  let gravadas = 0;
  let iguais = 0;
  mkdirSync(join(saida, 'respostas'), { recursive: true });

  for (const [i, l] of planilha.entries()) {
    const linhaPlanilha = i + 2;
    const resposta = (l.resposta || '').replace(/\r\n/g, '\n').trim();
    if (!l.id) {
      if (Object.values(l).some((v) => v)) problemas.push(`linha ${linhaPlanilha}: conteúdo sem id (resposta colada fora da célula? cole com duplo clique na célula)`);
      continue;
    }
    const it = porId.get(l.id);
    if (!it) { problemas.push(`linha ${linhaPlanilha}: id desconhecido "${l.id}"`); continue; }
    if (!resposta) continue;

    const caminho = join(saida, it.arquivo_resposta);
    if (existsSync(caminho)) {
      const atual = readFileSync(caminho, 'utf8').replace(/\r\n/g, '\n').trim();
      if (atual === resposta) iguais++;
      else if (!forcar) { problemas.push(`${l.id}: já existe ${it.arquivo_resposta} com texto diferente (use --forcar para substituir)`); continue; }
    }
    writeFileSync(caminho, resposta + '\n', 'utf8');
    gravadas++;

    for (const [col, campoReg] of Object.entries(PARA_REGISTRO)) if (l[col] !== undefined) it[campoReg] = l[col];
    const bloco = extrairBloco(resposta);
    it.classe_principal = bloco.principal || '';
    it.confianca = bloco.confianca_texto || '';
    it.alternativas = bloco.alternativas || '';

    const faltam = ['quem_coleta', 'data_hora', 'modelo_exibido', 'chat_temporario', 'aviso_limite'].filter((c) => !l[c]);
    if (faltam.length) problemas.push(`${l.id}: falta preencher ${faltam.join(', ')}`);
    if (!bloco.completo) problemas.push(`${l.id}: bloco "DIAGNÓSTICO ESTRUTURADO" ${bloco.encontrado ? 'incompleto' : 'não encontrado'} (não reenvie; anote em observacoes)`);
    if (resposta.length < 200) problemas.push(`${l.id}: resposta muito curta (${resposta.length} caracteres); confira se colou tudo`);
  }

  const colunas = readFileSync(registroPath, 'utf8').replace(/^﻿/, '').split(/\r?\n/)[0].split(';');
  escreverCsv(registroPath, colunas, registro);

  const coletadas = registro.filter((it) => existsSync(join(saida, it.arquivo_resposta)));
  const porModelo = {};
  for (const it of coletadas) porModelo[it.modelo] = (porModelo[it.modelo] || 0) + 1;
  console.log(`Gravadas ${gravadas} respostas (${iguais} já estavam iguais). Total no repositório: ${coletadas.length}/72 ${JSON.stringify(porModelo)}`);
  if (problemas.length) {
    console.log(`\nConferir (${problemas.length}):`);
    for (const p of problemas) console.log(`  - ${p}`);
  }
} else {
  console.log('Uso: node planilha_coleta.mjs gerar | importar <planilha.csv> [--forcar]');
  process.exit(1);
}
