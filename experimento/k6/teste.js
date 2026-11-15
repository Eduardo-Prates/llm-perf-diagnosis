// Teste de carga usado em todos os cenários. Os parâmetros chegam por -e,
// a partir de parametros.json, pelo rodar.mjs.
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: Number(__ENV.VUS),
  duration: __ENV.DURACAO,
  thresholds: {
    http_req_duration: [`p(95)<${__ENV.LIMIAR_MS}`],
  },
};

export default function () {
  const resposta = http.get(__ENV.URL);
  check(resposta, { 'status 200': (r) => r.status === 200 });
  sleep(Number(__ENV.PAUSA_S));
}
