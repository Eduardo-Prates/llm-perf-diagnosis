#!/usr/bin/env node
// Gera os prompts da coleta (cenário × nível × modelo × repetição), em ordem
// aleatória reprodutível, e a planilha de registro preenchida durante a coleta.
//
// Uso:
//   node gerar_prompts.mjs              gera em saida/ (exige todos os dados em dados/)
//   node gerar_prompts.mjs --rascunho   gera em saida_rascunho/ com marcadores no lugar dos dados
//   node gerar_prompts.mjs --forcar     sobrescreve saida/ mesmo que já exista um registro
//
// A ordem, a escolha das respostas para avaliação humana e os códigos cegos
// dependem só da semente em config.json: rodar de novo produz o mesmo resultado.

import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const BASE = dirname(fileURLToPath(import.meta.url));
const args = new Set(process.argv.slice(2));
const rascunho = args.has('--rascunho');
const forcar = args.has('--forcar');

const config = JSON.parse(readFileSync(join(BASE, 'config.json'), 'utf8'));
const templates = Object.fromEntries(
  config.niveis.map((n) => [n, readFileSync(join(BASE, `prompt_${n}.md`), 'utf8')]),
);

// Gerador pseudoaleatório com semente (mulberry32), para a ordem ser reprodutível.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(config.semente);
const sortear = (n) => Math.floor(rng() * n);

// ---------------------------------------------------------------------------
// Dados de cada cenário: uma única execução do K6 por cenário alimenta todos
// os níveis, modelos e repetições.
// ---------------------------------------------------------------------------
const faltando = [];
const avisos = [];
// Termos que revelariam a falha injetada se aparecessem nos dados enviados.
const TERMOS_SUSPEITOS = /problem|problema|leak|vazamento|n\+1|nmais1|cpu.?bound|bloqueio/gi;

function lerDado(cenario, arquivo, ehJson) {
  const caminho = join(BASE, 'dados', cenario, arquivo);
  const rel = `dados/${cenario}/${arquivo}`;
  if (!existsSync(caminho) || readFileSync(caminho, 'utf8').trim() === '') {
    if (rascunho) return `[RASCUNHO: conteúdo de ${rel} ainda não coletado]`;
    faltando.push(rel);
    return null;
  }
  const texto = readFileSync(caminho, 'utf8').trim();
  if (ehJson) {
    try {
      JSON.parse(texto);
    } catch (e) {
      faltando.push(`${rel} (JSON inválido: ${e.message})`);
      return null;
    }
  }
  const achados = [...new Set((texto.match(TERMOS_SUSPEITOS) || []).map((t) => t.toLowerCase()))];
  if (achados.length) avisos.push(`${rel} contém termos que podem revelar a falha: ${achados.join(', ')}`);
  return texto;
}

const dados = {};
for (const c of config.cenarios) {
  dados[c.id] = {
    k6: lerDado(c.id, 'k6_summary.json', true),
    telemetria: config.niveis.includes('L2') ? lerDado(c.id, 'telemetria.log', false) : null,
  };
}

if (faltando.length) {
  console.error('Faltam dados para gerar os prompts:');
  for (const f of faltando) console.error(`  - ${f}`);
  console.error('\nColoque os arquivos em dados/ ou rode com --rascunho para uma prévia.');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Monta os itens da coleta.
// ---------------------------------------------------------------------------
const hash = (s) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12);

function montarPrompt(cenario, nivel) {
  return templates[nivel]
    .replaceAll('{{ROTA}}', cenario.rota)
    .replaceAll('{{K6_SUMMARY}}', dados[cenario.id].k6)
    .replaceAll('{{TELEMETRIA}}', dados[cenario.id].telemetria ?? '');
}

const itens = [];
for (const c of config.cenarios) {
  for (const nivel of config.niveis) {
    const prompt = montarPrompt(c, nivel);
    for (const m of config.modelos) {
      // Uma repetição por célula é sorteada para a avaliação humana.
      const repAvaliada = c.avaliacao_humana ? 1 + sortear(config.repeticoes) : null;
      for (let r = 1; r <= config.repeticoes; r++) {
        itens.push({
          id: `${c.id}_${nivel}_${m.id}_r${r}`,
          cenario: c.id,
          nivel,
          modelo: m.id,
          plataforma: m.plataforma,
          repeticao: r,
          avaliacao_humana: r === repAvaliada ? 'sim' : 'nao',
          prompt,
          hash_prompt: hash(prompt),
        });
      }
    }
  }
}

// Códigos cegos únicos (sem caracteres ambíguos como 0/O e 1/I).
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const usados = new Set();
for (const it of itens) {
  let codigo;
  do {
    codigo = Array.from({ length: 4 }, () => ALFABETO[sortear(ALFABETO.length)]).join('');
  } while (usados.has(codigo));
  usados.add(codigo);
  it.codigo_cego = codigo;
}

// Ordem de submissão aleatória (Fisher–Yates).
for (let i = itens.length - 1; i > 0; i--) {
  const j = sortear(i + 1);
  [itens[i], itens[j]] = [itens[j], itens[i]];
}

// ---------------------------------------------------------------------------
// Grava a saída.
// ---------------------------------------------------------------------------
const SAIDA = join(BASE, rascunho ? 'saida_rascunho' : 'saida');
const registroPath = join(SAIDA, 'registro.csv');
if (!rascunho && existsSync(registroPath) && !forcar) {
  console.error(`Já existe ${registroPath}, que pode conter dados da coleta.`);
  console.error('Nada foi alterado. Use --forcar só se tiver certeza de que quer sobrescrever.');
  process.exit(1);
}
if (rascunho) rmSync(SAIDA, { recursive: true, force: true });
mkdirSync(join(SAIDA, 'prompts'), { recursive: true });
mkdirSync(join(SAIDA, 'respostas'), { recursive: true });

const COLUNAS = [
  'ordem', 'id', 'cenario', 'nivel', 'modelo', 'repeticao', 'avaliacao_humana', 'codigo_cego',
  'arquivo_prompt', 'hash_prompt', 'arquivo_resposta', 'plataforma',
  'executor', 'data_hora', 'modelo_exibido', 'chat_temporario', 'aviso_limite',
  'classe_principal', 'confianca', 'alternativas', 'classe_mapeada', 'observacoes',
];
const csvCampo = (v) => {
  const s = v == null ? '' : String(v);
  return /[;"\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

const linhas = [COLUNAS.join(';')];
itens.forEach((it, i) => {
  const ordem = String(i + 1).padStart(3, '0');
  it.ordem = ordem;
  it.arquivo_prompt = `prompts/${ordem}_${it.id}.txt`;
  it.arquivo_resposta = `respostas/${it.id}.md`;
  writeFileSync(join(SAIDA, it.arquivo_prompt), it.prompt, 'utf8');
  linhas.push(COLUNAS.map((c) => csvCampo(it[c])).join(';'));
});
// BOM + ';' para o Excel em português abrir as colunas corretamente.
writeFileSync(registroPath, '﻿' + linhas.join('\r\n') + '\r\n', 'utf8');

const manifesto = {
  gerado_em: new Date().toISOString(),
  rascunho,
  semente: config.semente,
  total: itens.length,
  avaliacao_humana: itens.filter((it) => it.avaliacao_humana === 'sim').length,
  prompts: Object.fromEntries(
    [...new Map(itens.map((it) => [`${it.cenario}_${it.nivel}`, it.hash_prompt]))].sort(),
  ),
  config,
};
writeFileSync(join(SAIDA, 'manifesto.json'), JSON.stringify(manifesto, null, 2) + '\n', 'utf8');

// ---------------------------------------------------------------------------
console.log(`${rascunho ? '[RASCUNHO] ' : ''}Gerados ${itens.length} prompts em ${SAIDA}`);
console.log(`  respostas para avaliação humana: ${manifesto.avaliacao_humana}`);
for (const m of config.modelos) {
  console.log(`  ${m.nome}: ${itens.filter((it) => it.modelo === m.id).length} submissões`);
}
for (const a of avisos) console.warn(`AVISO: ${a}`);
