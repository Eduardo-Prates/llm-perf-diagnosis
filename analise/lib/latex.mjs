// Escrita das tabelas LaTeX na pasta local do artigo (artigo/, fora do Git).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const NOME_MODELO = { gemini: 'Gemini', claude: 'Claude', chatgpt: 'ChatGPT' };
export const NOME_CENARIO = { S0: 'S0 -- Control', S1: 'S1 -- Sequential', S2: 'S2 -- Leak', S3: 'S3 -- CPU' };

export function escreverTabelaLatex(raiz, nomeArquivo, conteudo) {
  const dir = join(raiz, 'artigo');
  mkdirSync(dir, { recursive: true });
  const caminho = join(dir, nomeArquivo);
  writeFileSync(caminho, `% Gerado por analise/*.mjs. Não edite à mão: rode o script de novo.\n${conteudo}`, 'utf8');
  return caminho;
}

export const fmt = (v, d = 2) => (v === null || v === undefined || Number.isNaN(v) ? '--' : v.toFixed(d));
export const fmtP = (p) => (p < 0.001 ? '$<$0.001' : p.toFixed(3));
