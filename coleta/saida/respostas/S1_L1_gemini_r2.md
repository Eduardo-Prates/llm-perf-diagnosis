Há indícios fortes de **latência fixa / espera em I/O ou processamento síncrono (~500 ms)** na rota `/api/rota-b`, e não de saturação severa de rede ou CPU da aplicação sob 50 VUs.

### Análise das métricas

* **Tempo de resposta (`http_req_duration`):** Média de **522,0 ms**, mediana de **521,4 ms**, mínimo de **512,3 ms**, **p(95) de 529,4 ms** e máximo de **552,0 ms**. A faixa estreita (~40 ms entre mínimo e máximo) e o piso acima de 500 ms indicam uma parcela constante ou previsível de atraso por requisição.
* **Composição da latência:** `http_req_waiting` (TTFB) concentra quase todo o tempo (**média de 521,9 ms**), enquanto `http_req_connecting` (~0,01 ms méd.), `http_req_sending` (~0,015 ms méd.) e `http_req_receiving` (~0,05 ms méd.) são desprezíveis. Payload de saída relevante (~31,8 MB no total, ~31,8 KB por resposta), sem falhas (`checks` 100% `status 200`).
* **Throughput e iterações:** 1.000 requisições em ~30,5 s (~32,8 req/s) com 50 VUs constantes e `iteration_duration` médio de **~1.522,7 ms** (~1 s de *sleep* ou espera extra por iteração além dos ~522 ms da requisição).

### Natureza arquitetural e investigação no código

A constância do TTFB em torno de 520 ms sugere **espera externa bloqueante/I/O ou atraso artificial/rate-limit**, mais do que bloqueio do *event loop* por CPU intensa (que tenderia a espalhar mais o *p(95)* e o *max* sob carga contínua).

O que os desenvolvedores devem investigar:

1. **Chamadas externas ou banco de dados:** *Queries* lentas, *locks*, *pool* de conexões ou APIs externas com latência base próxima de 500 ms.
2. **Atrasos intencionais, *retries* ou *throttling*:** `setTimeout`/delays, *middlewares* de *rate limit* ou *backpressure*.
3. **Serialização/processamento da resposta (~31,8 KB):** *Serialization* pesada ou *middlewares* síncronos antes do envio.

### DIAGNÓSTICO ESTRUTURADO

* Classe principal: latência base em I/O ou espera externa
* Confiança: média
* Alternativas: bloqueio do event loop por CPU, contenção em pool ou lock
