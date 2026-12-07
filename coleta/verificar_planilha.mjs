#!/usr/bin/env node
// Confere a planilha de coleta (CSV baixado do Google Sheets) antes da importação.
//
//   node verificar_planilha.mjs <planilha.csv>
//
// Para cada linha preenchida, verifica:
//   - metadados obrigatórios e valores sim/nao;
//   - bloco "DIAGNÓSTICO ESTRUTURADO" completo e limite de ~300 palavras;
//   - se a resposta cita os números do cenário certo (contagem de requisições, p95, média),
//     e não os de outro cenário (sinal de prompt trocado);
//   - se uma resposta L1 cita valores de telemetria que o prompt L1 não tem;
//   - respostas duplicadas e responsável diferente do combinado.

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerCsv, extrairBloco } from '../analise/lib/dados.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const arquivo = process.argv[2];
if (!arquivo) { console.log('Uso: node verificar_planilha.mjs <planilha.csv>'); process.exit(1); }

const registro = new Map(lerCsv(join(dir, 'saida', 'registro.csv')).map((r) => [r.id, r]));
const RESPONSAVEL = { chatgpt: 'Miguel', gemini: 'Eduardo', claude: 'Eduardo' };

// Assinatura numérica de cada cenário, lida dos próprios dados do K6.
const assinatura = {};
for (const s of ['S0', 'S1', 'S2', 'S3']) {
  const j = JSON.parse(readFileSync(join(dir, 'dados', s, 'k6_summary.json'), 'utf8'));
  const d = j.metrics.http_req_duration;
  assinatura[s] = { count: j.metrics.http_reqs.count, p95: d['p(95)'], avg: d.avg, med: d.med };
}

// Números citados no texto, aceitando "1.500", "1500", "13,48", "13.48".
function numeros(texto) {
  const out = [];
  for (const m of texto.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/g)) {
    let s = m[0];
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replaceAll('.', '').replace(',', '.');
    else s = s.replace(',', '.');
    out.push(Number(s));
  }
  return out;
}
const cita = (nums, alvo, tolRel) => nums.some((n) => Math.abs(n - alvo) <= Math.max(0.051, alvo * tolRel));
function pontuacao(nums, s) {
  const a = assinatura[s];
  return [cita(nums, a.count, 0), cita(nums, a.p95, 0.01), cita(nums, a.avg, 0.01), cita(nums, a.med, 0.01)].filter(Boolean).length;
}
const TELEMETRIA = /heap|\brss\b|\belu\b|el_delay|cpu_proc|utiliza[cç][aã]o do event loop|atraso do event loop|cpu[^.\n]{0,25}\d+(?:[.,]\d+)?\s*%/i;

const linhas = lerCsv(arquivo, ',');
const vistos = new Map();
const problemas = [];
const avisos = [];
const exibidos = {};
const faltando = [];
let preenchidas = 0;
const porModelo = {};

for (const l of linhas) {
  const resposta = (l.resposta || '').replace(/\r\n/g, '\n').trim();
  const temAlgo = resposta || l.data_hora || l.modelo_exibido || l.chat_temporario || l.aviso_limite;
  if (!temAlgo) { faltando.push(`${l.ordem} ${l.id}`); continue; }
  const it = registro.get(l.id);
  const p = [];
  if (!it) { problemas.push(`${l.id || '(sem id)'}: id desconhecido`); continue; }
  if (!resposta) p.push('metadados preenchidos mas sem resposta');
  else {
    preenchidas++;
    porModelo[it.modelo] = (porModelo[it.modelo] || 0) + 1;
    const k = `${it.modelo}: ${l.modelo_exibido || "?"}`; exibidos[k] = (exibidos[k] || 0) + 1;
    const faltam = ['data_hora', 'modelo_exibido', 'chat_temporario', 'aviso_limite'].filter((c) => !l[c]);
    if (faltam.length) p.push(`falta ${faltam.join(', ')}`);
    for (const c of ['chat_temporario', 'aviso_limite']) if (l[c] && !['sim', 'nao'].includes(l[c])) p.push(`${c} = "${l[c]}" (use sim/nao)`);
    if (l.chat_temporario === 'nao') p.push('chat_temporario = nao (protocolo pede temporário)');
    if (l.aviso_limite === 'sim' && !l.observacoes) p.push('aviso_limite = sim sem explicação em observacoes');
    if (l.quem_coleta && l.quem_coleta !== RESPONSAVEL[it.modelo]) p.push(`quem_coleta = ${l.quem_coleta} (combinado: ${RESPONSAVEL[it.modelo]})`);

    const bloco = extrairBloco(resposta);
    if (!bloco.completo) p.push(`bloco estruturado ${bloco.encontrado ? 'incompleto' : 'ausente'}`);
    const palavras = resposta.split(/\s+/).filter(Boolean).length;
    if (palavras > 360) avisos.push(`${l.id}: ${palavras} palavras`);
    if (resposta.length < 300) p.push(`resposta curta (${resposta.length} caracteres); colou tudo?`);

    const nums = numeros(resposta);
    const pontos = Object.fromEntries(Object.keys(assinatura).map((s) => [s, pontuacao(nums, s)]));
    const melhor = Object.entries(pontos).sort((a, b) => b[1] - a[1])[0];
    if (melhor[1] > 0 && melhor[0] !== it.cenario && melhor[1] > pontos[it.cenario]) {
      p.push(`PROMPT TROCADO? os números citados são do ${melhor[0]}, não do ${it.cenario} (pontos ${JSON.stringify(pontos)})`);
    } else if (pontos[it.cenario] === 0) {
      p.push(`não cita nenhum número característico do ${it.cenario}; confira se é a resposta certa`);
    }
    if (it.nivel === 'L1' && TELEMETRIA.test(resposta)) {
      const trecho = resposta.match(new RegExp(`.{0,40}(?:${TELEMETRIA.source}).{0,40}`, 'i'))?.[0].replace(/\s+/g, ' ');
      p.push(`L1 mas menciona telemetria; prompt trocado ou alegação sem suporte? "${trecho}"`);
    }
    const chave = resposta.slice(0, 400);
    if (vistos.has(chave)) p.push(`resposta igual à de ${vistos.get(chave)}`);
    vistos.set(chave, l.id);
  }
  if (p.length) problemas.push(`${String(l.ordem).padStart(2)} ${l.id}: ${p.join(' | ')}`);
}

console.log(`Respostas preenchidas: ${preenchidas}/72 ${JSON.stringify(porModelo)}`);
console.log(`Modelos exibidos: ${JSON.stringify(exibidos)}`);
if (faltando.length) console.log(`Faltam (${faltando.length}): ${faltando.join(', ')}`);
console.log(problemas.length ? `\nConferir (${problemas.length}):\n  - ${problemas.join('\n  - ')}` : '\nNenhum problema de coleta encontrado.');
if (avisos.length) console.log(`\nAcima de 300 palavras (comportamento do modelo: não reenviar) (${avisos.length}): ${avisos.join(', ')}`);
