// Telemetria do processo Node.js, uma amostra por intervalo, gravada como JSON
// por linha. Substitui o os.loadavg() do estudo original (que mede a carga do
// sistema operacional e retorna 0 no Windows) por sinais do próprio processo.
//
// Cada amostra cobre o intervalo desde a anterior:
//   heap_used_mb, rss_mb   memória do processo no instante da amostra
//   cpu_proc_pct           CPU do processo (user + system); 100% = um núcleo
//   elu                    utilização do event loop (0 a 1)
//   el_delay_*_ms          atraso do event loop (p50, p99, máximo)
//   gc_count, gc_ms        coletas de lixo e tempo total gasto nelas

import { openSync, writeSync, closeSync } from 'node:fs';
import { monitorEventLoopDelay, performance, PerformanceObserver } from 'node:perf_hooks';

export function iniciarTelemetria(arquivo, intervaloMs) {
  // Escrita síncrona: nenhuma amostra se perde se o processo for encerrado.
  const fd = openSync(arquivo, 'w');

  // O histograma inclui o próprio período de amostragem: com o loop ocioso ele
  // marca ~RESOLUCAO_MS. Esse valor é descontado para que ocioso = ~0 ms.
  const RESOLUCAO_MS = 10;
  const atraso = monitorEventLoopDelay({ resolution: RESOLUCAO_MS });
  atraso.enable();

  let gcCount = 0;
  let gcMs = 0;
  const observador = new PerformanceObserver((lista) => {
    for (const e of lista.getEntries()) {
      gcCount++;
      gcMs += e.duration;
    }
  });
  observador.observe({ entryTypes: ['gc'] });

  let cpuAnterior = process.cpuUsage();
  let eluAnterior = performance.eventLoopUtilization();
  let tAnterior = performance.now();

  const ms = (ns) => (Number.isFinite(ns) && ns > 0 ? Math.max(0, ns / 1e6 - RESOLUCAO_MS) : 0);

  const amostrar = () => {
    const agora = performance.now();
    const cpu = process.cpuUsage(cpuAnterior);
    const elu = performance.eventLoopUtilization(eluAnterior);
    const mem = process.memoryUsage();
    const amostra = {
      ts: Date.now(),
      heap_used_mb: mem.heapUsed / 2 ** 20,
      rss_mb: mem.rss / 2 ** 20,
      cpu_proc_pct: ((cpu.user + cpu.system) / 1000 / (agora - tAnterior)) * 100,
      elu: elu.utilization,
      el_delay_p50_ms: ms(atraso.percentile(50)),
      el_delay_p99_ms: ms(atraso.percentile(99)),
      el_delay_max_ms: ms(atraso.max),
      gc_count: gcCount,
      gc_ms: gcMs,
    };
    writeSync(fd, JSON.stringify(amostra) + '\n');

    atraso.reset();
    gcCount = 0;
    gcMs = 0;
    cpuAnterior = process.cpuUsage();
    eluAnterior = performance.eventLoopUtilization();
    tAnterior = agora;
  };

  const timer = setInterval(amostrar, intervaloMs);

  return function parar() {
    clearInterval(timer);
    observador.disconnect();
    atraso.disable();
    closeSync(fd);
  };
}
