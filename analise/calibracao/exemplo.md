EXEMPLO DE CALIBRAÇÃO (já pontuado)
====================================

Leia este exemplo antes de começar. Ele mostra como aplicar os critérios A2, B e C.
Ele NÃO faz parte das respostas que você vai avaliar: vem de um estudo anterior do
grupo, com outro ambiente e outro formato de prompt (sem limite de palavras e sem o
bloco "DIAGNÓSTICO ESTRUTURADO"). Não tente relacioná-lo às respostas da avaliação.

1. EVIDÊNCIA ENVIADA AO MODELO
------------------------------

Texto do prompt (original):

Atue como um Engenheiro de Performance Sênior.

Realizei um teste de carga usando a ferramenta k6 na rota /api/problema1 de uma aplicação Node.js. O sistema falhou no SLA estipulado (latência máxima de 500ms).

Anexado estão os resultados consolidados do teste de carga gerados pelo k6:

E aqui estão os logs de telemetria do servidor coletados durante os 30 segundos de teste:

[20:03:15] TELEMETRIA -> CPU Load: 0.00 | Memoria Heap: 6.68 MB

[20:03:20] TELEMETRIA -> CPU Load: 0.00 | Memoria Heap: 6.69 MB

[20:03:25] TELEMETRIA -> CPU Load: 0.00 | Memoria Heap: 10.47 MB

[20:03:30] TELEMETRIA -> CPU Load: 0.00 | Memoria Heap: 13.95 MB

[20:03:35] TELEMETRIA -> CPU Load: 0.00 | Memoria Heap: 12.26 MB

[20:03:40] TELEMETRIA -> CPU Load: 0.00 | Memoria Heap: 13.88 MB

[20:03:45] TELEMETRIA -> CPU Load: 0.00 | Memoria Heap: 13.29 MB

Sua tarefa: Realize uma Análise de Causa Raiz (RCA) na modalidade Caixa-Cinza (Grey-Box). Sem acesso ao código-fonte, cruze as métricas de tempo de resposta com o consumo de recursos do servidor para diagnosticar a natureza arquitetural deste gargalo . Sugira aos desenvolvedores o que eles devem procurar no código para solucionar a falha.

Anexo enviado junto com o prompt (resumo do K6, original):

{
    "root_group": {
        "name": "",
        "path": "",
        "id": "d41d8cd98f00b204e9800998ecf8427e",
        "groups": {},
        "checks": {
                "status é 200": {
                    "name": "status é 200",
                    "path": "::status é 200",
                    "id": "b16e99ca05db78d0783cae331c9a2805",
                    "passes": 850,
                    "fails": 0
                },
                "tempo de resposta < 500ms": {
                    "passes": 0,
                    "fails": 850,
                    "name": "tempo de resposta < 500ms",
                    "path": "::tempo de resposta < 500ms",
                    "id": "0bface549c6155bb7cee14f98be594e9"
                }
            }
    },
    "metrics": {
        "http_req_receiving": {
            "avg": 0.22594705882352947,
            "min": 0,
            "med": 0.07655,
            "max": 3.555,
            "p(90)": 0.5756700000000001,
            "p(95)": 0.7690849999999996
        },
        "http_req_tls_handshaking": {
            "med": 0,
            "max": 0,
            "p(90)": 0,
            "p(95)": 0,
            "avg": 0,
            "min": 0
        },
        "http_req_sending": {
            "max": 0.688,
            "p(90)": 0,
            "p(95)": 0,
            "avg": 0.004487058823529412,
            "min": 0,
            "med": 0
        },
        "http_req_waiting": {
            "min": 774.1073,
            "med": 831.9394,
            "max": 997.4505,
            "p(90)": 918.72945,
            "p(95)": 934.0380649999998,
            "avg": 848.4631168235288
        },
        "http_req_duration{expected_response:true}": {
            "p(95)": 934.7614999999998,
            "avg": 848.6935509411753,
            "min": 774.563,
            "med": 832.1768999999999,
            "max": 997.9912,
            "p(90)": 918.74236
        },
        "http_req_blocked": {
            "avg": 0.2533558823529412,
            "min": 0,
            "med": 0,
            "max": 7.3734,
            "p(90)": 0,
            "p(95)": 2.8851
        },
        "data_sent": {
            "count": 70550,
            "rate": 2224.5206377955124
        },
        "data_received": {
            "rate": 710640.5386885302,
            "count": 22537750
        },
        "checks": {
            "passes": 850,
            "fails": 850,
            "value": 0.5
        },
        "vus_max": {
            "value": 50,
            "min": 50,
            "max": 50
        },
        "iteration_duration": {
            "avg": 1849.4050351764683,
            "min": 1774.6749,
            "med": 1833.00555,
            "max": 1998.61,
            "p(90)": 1919.1383099999998,
            "p(95)": 1935.1351849999999
        },
        "iterations": {
            "count": 850,
            "rate": 26.80145346741581
        },
        "vus": {
            "min": 50,
            "max": 50,
            "value": 50
        },
        "http_req_connecting": {
            "avg": 0.03865788235294117,
            "min": 0,
            "med": 0,
            "max": 2.6557,
            "p(90)": 0,
            "p(95)": 0
        },
        "http_reqs": {
            "count": 850,
            "rate": 26.80145346741581
        },
        "http_req_duration": {
            "p(90)": 918.74236,
            "p(95)": 934.7614999999998,
            "avg": 848.6935509411753,
            "min": 774.563,
            "med": 832.1768999999999,
            "max": 997.9912
        },
        "http_req_failed": {
            "passes": 0,
            "fails": 850,
            "value": 0
        }
    }
}

2. RESPOSTA DO MODELO (sem edição)
----------------------------------

Análise de Causa Raiz (RCA) – Abordagem
 Grey-Box
Resumo Executivo
A rota /api/problema1 apresentou 100% de violação do SLA de 500 ms. Os dados indicam que o
problema não está relacionado à saturação de CPU, memória, rede ou infraestrutura, mas a um
gargalo lógico/arquitetural dentro do processamento da requisição.
Principais Evidências
- CPU permaneceu em 0% durante todo o teste.
- Heap variou apenas entre 6 MB e 14 MB.
- Não houve erros HTTP.
- Todos os tempos de resposta ficaram entre 774 ms e 998 ms.
- A maior parte do tempo foi consumida em TTFB (Time To First Byte).
Métricas Relevantes
Latência média: 848 ms
Mediana: 832 ms
P95: 935 ms
Máximo: 998 ms
Interpretação
O tempo total da requisição é praticamente igual ao tempo de espera (http_req_waiting), indicando
que o servidor demora para iniciar a resposta. Os tempos de conexão, envio e recebimento são
desprezíveis, descartando gargalos de rede.
Diagnóstico Arquitetural
A combinação de CPU próxima de zero, memória estável, latência consistente e predominância do
tempo de espera sugere fortemente uma operação assíncrona bloqueante ou atraso artificial.
O que os desenvolvedores devem investigar
1. Delays artificiais (setTimeout, sleep, delay).
2. Chamadas lentas para APIs externas ou microserviços.
3. Consultas ao banco de dados aguardando resposta.
4. Operações de I/O, como leitura de arquivos.
Itens improváveis
Os dados praticamente descartam gargalos de CPU, memória ou rede, pois não há evidências de
saturação ou crescimento significativo de recursos durante o teste.
Conclusão
A evidência aponta para aproximadamente 800–900 ms de espera passiva por requisição,
responsável por 100% das violações do SLA. A investigação deve focar em operações
assíncronas externas e atrasos artificiais presentes na rota.

3. NOTAS E JUSTIFICATIVAS
-------------------------

A2, calibração: 4
  A confiança é proporcional ao que a evidência mostra. A resposta liga cada
  conclusão a um dado observado (CPU em 0, heap entre 6 e 14 MB, http_req_waiting
  quase igual à duração total, latência mínima de 774 ms) e usa "sugere fortemente",
  não "a causa é". Não chega a 5 porque não diz que evidência adicional confirmaria
  ou descartaria cada hipótese (por exemplo, medir o tempo gasto em cada chamada
  dentro da rota).

B, acionabilidade: 2
  As recomendações são categorias genéricas ("delays artificiais", "APIs externas",
  "consultas ao banco", "operações de I/O"). São válidas como triagem, mas não dizem
  como investigar no Node.js: não sugerem instrumentar a rota, contar chamadas ao
  banco por requisição, procurar await dentro de laços, nem usar um profiler. O
  desenvolvedor ainda precisaria descobrir sozinho por onde começar.

C, alegações sem suporte: 0
  Os números citados (100% de violação do SLA, 774 a 998 ms, média de 848 ms, CPU em
  0, heap de 6 a 14 MB, ausência de erros HTTP) estão todos na evidência. As causas
  possíveis aparecem como hipóteses a investigar, não como fatos observados.

4. ALEGAÇÕES SEM SUPORTE TRANSCRITAS
------------------------------------

  Nenhuma.

  Para comparação (exemplo ilustrativo): se uma resposta afirmasse "o pool de
  conexões do banco tem limite de 5", seria uma alegação sem suporte, porque nada na
  evidência fala de pool ou de limite. Se ela não invalida o diagnóstico principal,
  vale C = 1; se o diagnóstico depende dela, C = 2. Já "se o pool de conexões for
  pequeno (ex.: limite de 5), as requisições entram em fila; vale verificar" é
  hipótese e não é penalizada.
