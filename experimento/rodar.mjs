#!/usr/bin/env node
// Executa o teste de carga de cada cenário e grava os dados que alimentam os
// prompts em ../coleta/dados/<cenario>/:
//   k6_summary.json   resumo do K6 (--summary-export)
//   telemetria.log    telemetria do servidor durante o teste, em texto
//
// Para cada cenário: sobe um processo novo da API, espera o aquecimento, roda o
// K6, espera o resfriamento e encerra a API. Os arquivos brutos ficam em
// resultados/<data-hora>/.
//
// Uso:
//   node rodar.mjs                 todos os cenários de ../coleta/config.json
//   node rodar.mjs --cenario S2    só um cenário
//   node rodar.mjs --forcar        grava mesmo que a coleta já tenha começado
//
// Recomendado rodar no container (ver LEIA-ME.md), que fixa Linux, Node e K6.

import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const BASE = dirname(fileURLToPath(import.meta.url));
const COLETA = join(BASE, '..', 'coleta');
const P = JSON.parse(readFileSync(join(BASE, 'parametros.json'), 'utf8'));
const configColeta = JSON.parse(readFileSync(join(COLETA, 'config.json'), 'utf8'));

const argv = process.argv.slice(2);
const forcar = argv.includes('--forcar');
const iCenario = argv.indexOf('--cenario');
const filtro = iCenario >= 0 ? argv[iCenario + 1] : null;

const cenarios = configColeta.cenarios.filter((c) => !filtro || c.id === filtro);
if (!cenarios.length) {
  console.error(`Cenário desconhecido: ${filtro}`);
  process.exit(1);
}

// Depois que a coleta começa, os dados que geraram os prompts não podem mudar.
if (existsSync(join(COLETA, 'saida', 'registro.csv')) && !forcar) {
  console.error('A coleta já começou (coleta/saida/registro.csv existe). Nada foi alterado.');
  console.error('Use --forcar só se for refazer a coleta inteira.');
  process.exit(1);
}

const k6Versao = spawnSync('k6', ['version'], { encoding: 'utf8' });
if (k6Versao.error) {
  console.error('k6 não encontrado. Rode pelo container (ver LEIA-ME.md) ou instale o k6.');
  process.exit(1);
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const carimbo = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const RESULTADOS = join(BASE, 'resultados', carimbo);
mkdirSync(RESULTADOS, { recursive: true });

writeFileSync(
  join(RESULTADOS, 'ambiente.json'),
  JSON.stringify(
    {
      inicio: new Date().toISOString(),
      node: process.version,
      k6: k6Versao.stdout.trim(),
      so: `${os.type()} ${os.release()} ${os.arch()}`,
      cpus: os.cpus().length,
      cpu_modelo: os.cpus()[0]?.model,
      memoria_gb: +(os.totalmem() / 2 ** 30).toFixed(1),
      node_options: process.env.NODE_OPTIONS ?? '',
      parametros: P,
      cenarios,
    },
    null,
    2,
  ) + '\n',
);

async function esperarSaude(url, limiteMs = 10000) {
  const fim = Date.now() + limiteMs;
  while (Date.now() < fim) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await dormir(200);
  }
  throw new Error(`API não respondeu em ${url}`);
}

function executar(cmd, args, opcoes) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, opcoes);
    p.on('error', reject);
    p.on('exit', (codigo) => resolve(codigo));
  });
}

// Converte a telemetria bruta (JSON por linha) no texto enviado aos modelos,
// mantendo só as amostras do período do teste, com tempo relativo ao início.
function formatarTelemetria(brutaPath, tInicio, tFim) {
  const amostras = readFileSync(brutaPath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .filter((a) => a.ts > tInicio && a.ts <= tFim + P.telemetria_intervalo_ms);

  const n = (v, d = 1) => v.toFixed(d);
  const linhas = amostras.map((a) => {
    const t = ((a.ts - tInicio) / 1000).toFixed(1).padStart(4, '0');
    return (
      `[t=${t}s] heap_used=${n(a.heap_used_mb)}MB rss=${n(a.rss_mb)}MB ` +
      `cpu_proc=${n(a.cpu_proc_pct)}% elu=${n(a.elu, 2)} ` +
      `el_delay_p50=${n(a.el_delay_p50_ms)}ms el_delay_p99=${n(a.el_delay_p99_ms)}ms ` +
      `el_delay_max=${n(a.el_delay_max_ms)}ms gc=${a.gc_count} (${n(a.gc_ms)}ms)`
    );
  });

  const cabecalho = [
    `# Telemetria do processo Node.js, uma amostra a cada ${P.telemetria_intervalo_ms / 1000} s; t = segundos desde o início do teste.`,
    '# heap_used, rss: memória do processo | cpu_proc: CPU do processo (100% = 1 núcleo)',
    '# elu: utilização do event loop (0 a 1) | el_delay: atraso do event loop (p50, p99, máximo)',
    '# gc: coletas de lixo no intervalo (tempo total gasto)',
  ];
  return { texto: [...cabecalho, ...linhas].join('\n') + '\n', amostras };
}

const resumo = [];

for (const c of cenarios) {
  console.log(`\n=== ${c.id}: ${c.descricao} (${c.rota}) ===`);
  const dirBruto = join(RESULTADOS, c.id);
  mkdirSync(dirBruto, { recursive: true });
  const telemetriaBruta = join(dirBruto, 'telemetria_bruta.jsonl');
  const summaryPath = join(dirBruto, 'k6_summary.json');

  const api = spawn(process.execPath, [join(BASE, 'api', 'servidor.mjs')], {
    env: { ...process.env, CENARIO: c.id, ROTA: c.rota, TELEMETRIA_ARQ: telemetriaBruta },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  const apiSaiu = new Promise((r) => api.on('exit', r));

  try {
    await esperarSaude(`http://127.0.0.1:${P.porta}/saude`);
    await dormir(P.aquecimento_ms);

    const tInicio = Date.now();
    const codigo = await executar(
      'k6',
      [
        'run', '--quiet', '--summary-export', summaryPath,
        '-e', `URL=http://127.0.0.1:${P.porta}${c.rota}`,
        '-e', `VUS=${P.vus}`, '-e', `DURACAO=${P.duracao}`,
        '-e', `PAUSA_S=${P.pausa_s}`, '-e', `LIMIAR_MS=${P.limiar_p95_ms}`,
        join(BASE, 'k6', 'teste.js'),
      ],
      { stdio: ['ignore', 'inherit', 'inherit'] },
    );
    const tFim = Date.now();
    // 0 = ok; 99 = limiar violado (esperado nos cenários degradados).
    if (codigo !== 0 && codigo !== 99) throw new Error(`k6 terminou com código ${codigo}`);

    await dormir(P.resfriamento_ms);
    api.kill('SIGTERM');
    await apiSaiu;

    const { texto, amostras } = formatarTelemetria(telemetriaBruta, tInicio, tFim);
    writeFileSync(join(dirBruto, 'telemetria.log'), texto);
    writeFileSync(
      join(dirBruto, 'janela.json'),
      JSON.stringify({ tInicio, tFim, codigo_k6: codigo }, null, 2) + '\n',
    );

    const destino = join(COLETA, 'dados', c.id);
    mkdirSync(destino, { recursive: true });
    copyFileSync(summaryPath, join(destino, 'k6_summary.json'));
    writeFileSync(join(destino, 'telemetria.log'), texto);

    const m = JSON.parse(readFileSync(summaryPath, 'utf8')).metrics;
    resumo.push({
      cenario: c.id,
      reqs: m.http_reqs?.count,
      p95_ms: +m.http_req_duration?.['p(95)']?.toFixed(1),
      media_ms: +m.http_req_duration?.avg?.toFixed(1),
      falhas: m.http_req_failed?.value ?? m.http_req_failed?.rate,
      heap_ini_mb: +amostras[0]?.heap_used_mb.toFixed(0),
      heap_fim_mb: +amostras.at(-1)?.heap_used_mb.toFixed(0),
      cpu_max_pct: +Math.max(...amostras.map((a) => a.cpu_proc_pct)).toFixed(0),
      el_p99_max_ms: +Math.max(...amostras.map((a) => a.el_delay_p99_ms)).toFixed(1),
      amostras: amostras.length,
    });
  } catch (erro) {
    api.kill('SIGTERM');
    await apiSaiu;
    console.error(`Falha no cenário ${c.id}: ${erro.message}`);
    process.exitCode = 1;
    break;
  }
}

writeFileSync(join(RESULTADOS, 'resumo.json'), JSON.stringify(resumo, null, 2) + '\n');
console.log('\nResumo:');
console.table(resumo);
console.log(`Brutos em ${RESULTADOS}`);
if (!process.exitCode) console.log('Dados copiados para coleta/dados/. Próximo passo: node gerar_prompts.mjs em coleta/.');
