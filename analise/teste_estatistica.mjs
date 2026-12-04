// Confere a biblioteca contra valores de referência publicados ou calculáveis à mão.
// Uso: node teste_estatistica.mjs
import { kappaCohen, alphaKrippendorff, mcnemarExato, wilcoxonPareadoExato } from './lib/estatistica.mjs';

let falhas = 0;
function confere(nome, obtido, esperado, tol = 0.0015) {
  const ok = Math.abs(obtido - esperado) <= tol;
  if (!ok) falhas++;
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome}: obtido ${obtido.toFixed(4)}, esperado ${esperado}`);
}

// Exemplo canônico de Krippendorff ("Computing Krippendorff's Alpha-Reliability",
// 2011): 4 codificadores, 12 unidades, com valores ausentes.
// Referência: nominal 0,743; ordinal 0,815; intervalar 0,849.
const _ = null;
const kripp = [
  [1, 2, 3, 3, 2, 1, 4, 1, 2, _, _, _],
  [1, 2, 3, 3, 2, 2, 4, 1, 2, 5, _, 3],
  [_, 3, 3, 3, 2, 3, 4, 2, 2, 5, 1, _],
  [1, 2, 3, 3, 2, 4, 4, 1, 2, 5, 1, _],
];
confere('alpha nominal', alphaKrippendorff(kripp, 'nominal').alpha, 0.743);
confere('alpha ordinal', alphaKrippendorff(kripp, 'ordinal').alpha, 0.815);
confere('alpha intervalar', alphaKrippendorff(kripp, 'intervalar').alpha, 0.849);

// Kappa: 50 itens, tabela [[20,5],[10,15]] -> po = 0,70; pe = 0,50; kappa = 0,40.
const a = [...Array(20).fill('S'), ...Array(5).fill('S'), ...Array(10).fill('N'), ...Array(15).fill('N')];
const b = [...Array(20).fill('S'), ...Array(5).fill('N'), ...Array(10).fill('S'), ...Array(15).fill('N')];
confere('kappa', kappaCohen(a, b).kappa, 0.4);

// McNemar: b = 1, c = 7 -> p = 2 * P(X <= 1 | n = 8) = 2 * 9/256 = 0,0703.
const pares = [[true, false], ...Array(7).fill([false, true]), ...Array(10).fill([true, true])];
confere('mcnemar p', mcnemarExato(pares).p, 0.0703);

// Wilcoxon: 9 diferenças todas positivas e distintas -> p = 2/512 = 0,0039; r = 1.
const x = [1, 1, 1, 1, 1, 1, 1, 1, 1];
const y = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const w = wilcoxonPareadoExato(x, y);
confere('wilcoxon p (todas positivas)', w.p, 0.0039, 0.0002);
confere('wilcoxon rank-biserial', w.rankBiserial, 1);

// Wilcoxon: difs 1,2,3,-4 (n = 4, W+ = 6, W- = 4) -> p = 14/16 = 0,875.
confere('wilcoxon p (misto)', wilcoxonPareadoExato([0, 0, 0, 4], [1, 2, 3, 0]).p, 0.875);

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
