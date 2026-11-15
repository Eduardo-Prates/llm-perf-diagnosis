// API de laboratório com quatro cenários. Cada processo serve um único cenário,
// na rota neutra recebida por variável de ambiente, para que o nome da rota não
// revele a falha injetada.
//
// Todos os cenários partem da mesma resposta de referência (S0): usuários com
// seus pedidos, obtidos em UM acesso ao banco simulado. Cada cenário com falha
// muda uma única coisa em relação a S0:
//   S1  acesso N+1: 1 acesso para os usuários + 1 acesso sequencial por usuário
//   S2  vazamento de memória: S0 + retenção de um array grande em escopo global
//   S3  bloqueio de CPU: S0 + computação síncrona de duração fixa na thread principal
//
// Variáveis de ambiente: CENARIO (S0..S3), ROTA, TELEMETRIA_ARQ.

import http from 'node:http';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { iniciarTelemetria } from './telemetria.mjs';

const BASE = dirname(fileURLToPath(import.meta.url));
const P = JSON.parse(readFileSync(join(BASE, '..', 'parametros.json'), 'utf8'));
const { CENARIO, ROTA, TELEMETRIA_ARQ } = process.env;
const porta = Number(process.env.PORTA || P.porta);

// ---------------------------------------------------------------------------
// Banco de dados simulado em memória: dados determinísticos e atraso fixo por
// acesso, sem rede, disco ou SGBD.
// ---------------------------------------------------------------------------
const usuarios = Array.from({ length: P.usuarios }, (_, i) => ({
  id: i + 1,
  nome: `Usuario ${i + 1}`,
  email: `usuario${i + 1}@exemplo.com`,
}));
const STATUS = ['pago', 'pendente', 'enviado'];
const pedidos = Array.from({ length: P.pedidos }, (_, i) => ({
  id: i + 1,
  usuarioId: (i % P.usuarios) + 1,
  valor: ((i * 37) % 1000) + 10,
  status: STATUS[i % 3],
}));

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const banco = {
  // Um único acesso que já traz usuários e pedidos (equivalente a um JOIN).
  async usuariosComPedidos() {
    await esperar(P.atraso_acesso_ms);
    return usuarios.map((u) => ({ ...u, pedidos: pedidos.filter((p) => p.usuarioId === u.id) }));
  },
  async listarUsuarios() {
    await esperar(P.atraso_acesso_ms);
    return usuarios.map((u) => ({ ...u }));
  },
  async pedidosDoUsuario(usuarioId) {
    await esperar(P.atraso_acesso_ms);
    return pedidos.filter((p) => p.usuarioId === usuarioId);
  },
};

// ---------------------------------------------------------------------------
// Cenários
// ---------------------------------------------------------------------------
const retidos = []; // S2: referências globais que nunca são liberadas
let contador = 0;

// S3: trabalho síncrono de duração fixa, que ocupa a thread principal.
function computacaoSincrona(ms) {
  const fim = performance.now() + ms;
  let acc = 0;
  while (performance.now() < fim) acc = (acc * 31 + 7) % 1000003;
  return acc;
}

const cenarios = {
  async S0() {
    return { usuarios: await banco.usuariosComPedidos() };
  },
  async S1() {
    const lista = await banco.listarUsuarios();
    for (const u of lista) u.pedidos = await banco.pedidosDoUsuario(u.id);
    return { usuarios: lista };
  },
  async S2() {
    const resposta = { usuarios: await banco.usuariosComPedidos() };
    retidos.push(new Array(P.vazamento_itens_por_req).fill(`sessao-${++contador}`));
    return resposta;
  },
  async S3() {
    const resposta = { usuarios: await banco.usuariosComPedidos() };
    resposta.verificacao = computacaoSincrona(P.cpu_ms_por_req);
    return resposta;
  },
};

const tratar = cenarios[CENARIO];
if (!tratar || !ROTA) {
  console.error(`Defina CENARIO (${Object.keys(cenarios).join(', ')}) e ROTA.`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Servidor HTTP
// ---------------------------------------------------------------------------
const servidor = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/saude') {
      res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
    } else if (req.method === 'GET' && req.url === ROTA) {
      const corpo = JSON.stringify(await tratar());
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(corpo);
    } else {
      res.writeHead(404).end();
    }
  } catch (erro) {
    console.error(erro);
    res.writeHead(500).end();
  }
});

const pararTelemetria = TELEMETRIA_ARQ
  ? iniciarTelemetria(TELEMETRIA_ARQ, P.telemetria_intervalo_ms)
  : () => {};

servidor.listen(porta, '127.0.0.1', () => {
  console.log(`cenario ${CENARIO} em http://127.0.0.1:${porta}${ROTA}`);
});

for (const sinal of ['SIGTERM', 'SIGINT']) {
  process.on(sinal, () => {
    pararTelemetria();
    servidor.close();
    process.exit(0);
  });
}
