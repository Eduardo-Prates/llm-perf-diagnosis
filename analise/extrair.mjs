#!/usr/bin/env node
// Passo 1 da análise (depois da coleta): extrai o bloco estruturado de cada
// resposta e gera as duas planilhas cegas de mapeamento de classes.
//
// Saídas:
//   analise/dados/blocos.csv                     bloco extraído de cada resposta (com modelo e cenário)
//   analise/mapeamento/mapeamento_eduardo.csv    planilha cega para o 1º autor
//   analise/mapeamento/mapeamento_miguel.csv     planilha cega para o 2º autor
//
// Uso: node extrair.mjs [--forcar]
// As planilhas de mapeamento não são sobrescritas sem --forcar, porque podem
// já estar preenchidas.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { raizRepositorio, lerRegistro, lerResposta, extrairBloco, escreverCsv, embaralhar } from './lib/dados.mjs';

const raiz = raizRepositorio();
const forcar = process.argv.includes('--forcar');
const MAPEADORES = [
  { nome: 'eduardo', semente: 101 },
  { nome: 'miguel', semente: 202 },
];

const registro = lerRegistro(raiz);
const faltando = [];
const blocos = registro.map((item) => {
  const texto = lerResposta(raiz, item);
  if (texto === null) faltando.push(item.arquivo_resposta);
  const b = extrairBloco(texto);
  return {
    codigo_cego: item.codigo_cego,
    id: item.id,
    cenario: item.cenario,
    nivel: item.nivel,
    modelo: item.modelo,
    repeticao: item.repeticao,
    resposta_existe: texto !== null ? 'sim' : 'nao',
    bloco_completo: b.completo ? 'sim' : 'nao',
    classe_principal_texto: b.principal ?? '',
    confianca: b.confianca ?? '',
    confianca_texto: b.confianca_texto ?? '',
    alternativas_texto: b.alternativas ?? '',
    palavras: texto ? texto.trim().split(/\s+/).length : '',
    texto,
  };
});

if (faltando.length) {
  console.error(`Faltam ${faltando.length} de ${registro.length} respostas, por exemplo:`);
  for (const f of faltando.slice(0, 5)) console.error(`  - ${f}`);
  console.error('Termine a coleta antes de gerar as planilhas de mapeamento.');
  process.exit(1);
}

escreverCsv(
  join(raiz, 'analise', 'dados', 'blocos.csv'),
  ['codigo_cego', 'id', 'cenario', 'nivel', 'modelo', 'repeticao', 'bloco_completo',
    'classe_principal_texto', 'confianca', 'confianca_texto', 'alternativas_texto', 'palavras'],
  blocos,
);

// Planilhas cegas: só código e texto, em ordem diferente para cada autor.
// Quando o bloco está incompleto, vai o texto inteiro, para mapear pela conclusão.
const COLUNAS_MAPA = [
  'codigo_cego', 'classe_principal_texto', 'alternativas_texto', 'texto_completo_se_sem_bloco',
  'classe_principal', 'alternativa_1', 'alternativa_2', 'ambigua', 'observacao',
];
for (const m of MAPEADORES) {
  const destino = join(raiz, 'analise', 'mapeamento', `mapeamento_${m.nome}.csv`);
  if (existsSync(destino) && !forcar) {
    console.log(`Mantida (já existe): ${destino}`);
    continue;
  }
  const linhas = embaralhar(blocos, m.semente).map((b) => ({
    codigo_cego: b.codigo_cego,
    classe_principal_texto: b.classe_principal_texto,
    alternativas_texto: b.alternativas_texto,
    texto_completo_se_sem_bloco: b.bloco_completo === 'sim' ? '' : b.texto,
  }));
  escreverCsv(destino, COLUNAS_MAPA, linhas);
  console.log(`Gerada: ${destino}`);
}

const completos = blocos.filter((b) => b.bloco_completo === 'sim').length;
console.log(`\n${blocos.length} respostas; bloco completo em ${completos} (${((100 * completos) / blocos.length).toFixed(0)}%).`);
for (const b of blocos.filter((x) => x.bloco_completo !== 'sim')) console.log(`  sem bloco completo: ${b.codigo_cego}`);
