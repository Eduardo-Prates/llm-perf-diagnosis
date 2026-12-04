// Leitura e escrita dos arquivos da coleta e da análise.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Raiz do repositório; pode ser trocada com --raiz <dir> (usado nos testes).
export function raizRepositorio(argv = process.argv) {
  const i = argv.indexOf('--raiz');
  if (i >= 0) return resolve(argv[i + 1]);
  return resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
}

export const CLASSES = ['SEQUENCIAL', 'VAZAMENTO', 'CPU', 'NENHUM', 'OUTRO'];
export const CLASSE_ESPERADA = { S0: 'NENHUM', S1: 'SEQUENCIAL', S2: 'VAZAMENTO', S3: 'CPU' };

// ---------------------------------------------------------------------------
// CSV com ';' (formato do Excel em português), com aspas e BOM opcionais.
// ---------------------------------------------------------------------------
export function lerCsv(caminho, separador = ';') {
  let texto = readFileSync(caminho, 'utf8');
  if (texto.charCodeAt(0) === 0xfeff) texto = texto.slice(1);
  const linhas = [];
  let campo = '';
  let linha = [];
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (aspas) {
      if (ch === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === separador) { linha.push(campo); campo = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      if (linha.some((c) => c !== '')) linhas.push(linha);
      linha = [];
    } else campo += ch;
  }
  if (campo !== '' || linha.length) { linha.push(campo); if (linha.some((c) => c !== '')) linhas.push(linha); }
  const [cab, ...resto] = linhas;
  return resto.map((l) => Object.fromEntries(cab.map((c, i) => [c.trim(), (l[i] ?? '').trim()])));
}

export function escreverCsv(caminho, colunas, registros) {
  const campo = (v) => {
    const s = v == null ? '' : String(v);
    return /[;"\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  mkdirSync(dirname(caminho), { recursive: true });
  const linhas = [colunas.join(';'), ...registros.map((r) => colunas.map((c) => campo(r[c])).join(';'))];
  writeFileSync(caminho, '﻿' + linhas.join('\r\n') + '\r\n', 'utf8');
}

export function lerRegistro(raiz) {
  return lerCsv(join(raiz, 'coleta', 'saida', 'registro.csv'));
}

export function lerResposta(raiz, item) {
  const caminho = join(raiz, 'coleta', 'saida', item.arquivo_resposta);
  return existsSync(caminho) ? readFileSync(caminho, 'utf8') : null;
}

export function lerPrompt(raiz, item) {
  return readFileSync(join(raiz, 'coleta', 'saida', item.arquivo_prompt), 'utf8');
}

// ---------------------------------------------------------------------------
// Bloco "DIAGNÓSTICO ESTRUTURADO" da resposta.
// Tolera markdown copiado das interfaces (negrito, marcadores, crases).
// ---------------------------------------------------------------------------
const limpar = (s) => s.replace(/[*_`#>]/g, '').replace(/^\s*[-•]\s*/, '').trim();

export function extrairBloco(texto) {
  if (!texto) return { encontrado: false, completo: false };
  const semAcento = texto.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const inicio = semAcento.search(/diagnostico\s+estruturado/i);
  const trecho = inicio >= 0 ? texto.slice(inicio) : texto;
  const trechoSemAcento = inicio >= 0 ? semAcento.slice(inicio) : semAcento;

  const campo = (rotulo) => {
    const re = new RegExp(`${rotulo}[*_\\s]*:[*_\\s]*([^\\n]*)`, 'i');
    const m = trechoSemAcento.match(re);
    if (!m) return null;
    // Recupera o valor com acentos a partir da mesma posição no texto original.
    const pos = m.index + m[0].length - m[1].length;
    return limpar(trecho.slice(pos, pos + m[1].length)) || null;
  };

  const principal = campo('classe\\s+principal');
  const confianca = campo('confianca');
  const alternativas = campo('alternativas');
  const norm = (c) => {
    if (!c) return null;
    const s = c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (/\balta\b/.test(s)) return 'alta';
    if (/\bmedia\b/.test(s)) return 'média';
    if (/\bbaixa\b/.test(s)) return 'baixa';
    return null;
  };
  return {
    encontrado: inicio >= 0,
    completo: inicio >= 0 && Boolean(principal && confianca && alternativas),
    principal,
    confianca: norm(confianca),
    confianca_texto: confianca,
    alternativas,
  };
}

// Gerador pseudoaleatório com semente (mesmo da coleta), para ordens reprodutíveis.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function embaralhar(lista, semente) {
  const rng = mulberry32(semente);
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}
