// Estatísticas do plano de análise (avaliacao/RUBRICA.md), sem dependências.
//
// - kappaCohen: concordância entre os dois autores no mapeamento de classes.
// - alphaKrippendorff: concordância entre os especialistas (nominal, ordinal, intervalar).
// - mcnemarExato: acerto top-1 pareado L1 × L2.
// - wilcoxonPareadoExato: A2 e B pareados L1 × L2, com rank-biserial pareada.

// ---------------------------------------------------------------------------
// Cohen's kappa (dois avaliadores, categorias nominais)
// ---------------------------------------------------------------------------
export function kappaCohen(a, b) {
  if (a.length !== b.length || a.length === 0) throw new Error('kappa: listas de tamanhos diferentes ou vazias');
  const n = a.length;
  const categorias = [...new Set([...a, ...b])];
  let concordancia = 0;
  const contA = Object.fromEntries(categorias.map((c) => [c, 0]));
  const contB = Object.fromEntries(categorias.map((c) => [c, 0]));
  for (let i = 0; i < n; i++) {
    if (a[i] === b[i]) concordancia++;
    contA[a[i]]++;
    contB[b[i]]++;
  }
  const po = concordancia / n;
  const pe = categorias.reduce((s, c) => s + (contA[c] / n) * (contB[c] / n), 0);
  return { kappa: pe === 1 ? 1 : (po - pe) / (1 - pe), po, pe, n };
}

// ---------------------------------------------------------------------------
// Krippendorff's alpha
// dados: matriz [avaliador][unidade], valores numéricos ou null (ausente).
// nivel: 'nominal' | 'ordinal' | 'intervalar'
// ---------------------------------------------------------------------------
export function alphaKrippendorff(dados, nivel = 'ordinal') {
  const nUnidades = Math.max(...dados.map((linha) => linha.length));
  const valores = [...new Set(dados.flat().filter((v) => v !== null && v !== undefined))].sort((x, y) => x - y);
  const idx = new Map(valores.map((v, i) => [v, i]));
  const k = valores.length;
  const o = Array.from({ length: k }, () => new Array(k).fill(0)); // matriz de coincidências

  for (let u = 0; u < nUnidades; u++) {
    const vs = dados.map((linha) => linha[u]).filter((v) => v !== null && v !== undefined);
    const m = vs.length;
    if (m < 2) continue; // unidade sem pares não entra
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        if (i === j) continue;
        o[idx.get(vs[i])][idx.get(vs[j])] += 1 / (m - 1);
      }
    }
  }

  const nc = o.map((linha) => linha.reduce((s, v) => s + v, 0));
  const n = nc.reduce((s, v) => s + v, 0);
  if (n === 0) return { alpha: NaN, n: 0 };

  const delta2 = (c, kk) => {
    if (nivel === 'nominal') return c === kk ? 0 : 1;
    if (nivel === 'intervalar') return (valores[c] - valores[kk]) ** 2;
    if (nivel === 'ordinal') {
      const [lo, hi] = c <= kk ? [c, kk] : [kk, c];
      let soma = 0;
      for (let g = lo; g <= hi; g++) soma += nc[g];
      return (soma - (nc[c] + nc[kk]) / 2) ** 2;
    }
    throw new Error(`nível desconhecido: ${nivel}`);
  };

  let Do = 0;
  let De = 0;
  for (let c = 0; c < k; c++) {
    for (let kk = 0; kk < k; kk++) {
      const d = delta2(c, kk);
      Do += o[c][kk] * d;
      De += nc[c] * nc[kk] * d;
    }
  }
  Do /= n;
  De /= n * (n - 1);
  return { alpha: De === 0 ? 1 : 1 - Do / De, n, Do, De };
}

// ---------------------------------------------------------------------------
// McNemar exato (binomial sobre os pares discordantes), bilateral.
// pares: lista de [acertoL1, acertoL2] booleanos.
// ---------------------------------------------------------------------------
function binomCdf(x, n) {
  // P(X <= x), X ~ Bin(n, 0.5)
  let soma = 0;
  let comb = 1;
  for (let i = 0; i <= x; i++) {
    if (i > 0) comb = (comb * (n - i + 1)) / i;
    soma += comb;
  }
  return soma / 2 ** n;
}

export function mcnemarExato(pares) {
  let b = 0; // L1 acerta, L2 erra
  let c = 0; // L1 erra, L2 acerta
  for (const [l1, l2] of pares) {
    if (l1 && !l2) b++;
    else if (!l1 && l2) c++;
  }
  const n = b + c;
  const p = n === 0 ? 1 : Math.min(1, 2 * binomCdf(Math.min(b, c), n));
  return { b, c, discordantes: n, p };
}

// ---------------------------------------------------------------------------
// Wilcoxon pareado exato (bilateral), com ranks médios para empates e
// diferenças nulas descartadas. Distribuição exata por enumeração dos sinais
// (n até ~20). Tamanho de efeito: correlação rank-biserial pareada
// r = (W+ - W-) / (W+ + W-), positiva quando y > x.
// ---------------------------------------------------------------------------
export function wilcoxonPareadoExato(x, y) {
  if (x.length !== y.length) throw new Error('wilcoxon: listas de tamanhos diferentes');
  const difs = x.map((v, i) => y[i] - v).filter((d) => Math.abs(d) > 1e-12);
  const n = difs.length;
  if (n === 0) return { n: 0, wMais: 0, wMenos: 0, p: 1, rankBiserial: 0 };
  if (n > 20) throw new Error('wilcoxon exato: n > 20');

  const ordem = difs.map((d, i) => ({ a: Math.abs(d), i })).sort((p, q) => p.a - q.a);
  const ranks = new Array(n);
  for (let i = 0; i < n; ) {
    let j = i;
    while (j + 1 < n && Math.abs(ordem[j + 1].a - ordem[i].a) < 1e-12) j++;
    const medio = (i + j) / 2 + 1;
    for (let t = i; t <= j; t++) ranks[ordem[t].i] = medio;
    i = j + 1;
  }

  const wMais = difs.reduce((s, d, i) => s + (d > 0 ? ranks[i] : 0), 0);
  const total = ranks.reduce((s, r) => s + r, 0);
  const wMenos = total - wMais;
  const media = total / 2;
  const obs = Math.abs(wMais - media);

  let extremos = 0;
  const combinacoes = 2 ** n;
  for (let mask = 0; mask < combinacoes; mask++) {
    let w = 0;
    for (let i = 0; i < n; i++) if (mask & (1 << i)) w += ranks[i];
    if (Math.abs(w - media) >= obs - 1e-9) extremos++;
  }
  return { n, wMais, wMenos, p: extremos / combinacoes, rankBiserial: (wMais - wMenos) / total };
}
