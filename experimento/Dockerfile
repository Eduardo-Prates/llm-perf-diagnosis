# Ambiente fixo do experimento: Linux + Node.js + K6 no mesmo container,
# para timers precisos e reprodutibilidade (no Windows, setTimeout tem
# resolução de ~15,6 ms).
FROM grafana/k6:1.0.0 AS k6

FROM node:24.18.0-alpine
COPY --from=k6 /usr/bin/k6 /usr/bin/k6
WORKDIR /trabalho/experimento
