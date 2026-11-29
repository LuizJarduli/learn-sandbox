# Árvore de Decisão de Compute: App Service, Container Apps, Functions & AKS

Em `AZ-204` e `AZ-305`, a escolha certa de compute é o **serviço gerenciado mais simples** que atende escala, rede e controle:

| Serviço | Melhor uso | Evite quando |
|---|---|---|
| **Azure Functions** | Triggers de fila/evento, crons, webhooks em rajadas (por execução) | Orquestrações longas stateful sem Durable Functions |
| **App Service** | Web apps e APIs tradicionais com slots nativos e cobrança previsível | Microsserviços KEDA ou scale-to-zero |
| **Azure Container Apps** | Microsserviços, APIs + workers KEDA, containers scale-to-zero sem operar K8s | Precisa de CRDs/Operators K8s ou controle de nó |
| **AKS** | Operators/CRDs K8s, DaemonSets, GPUs ou portabilidade multi-cloud | Times enxutos sem time dedicado de plataforma |

Pratique escolher o serviço certo em três cenários de arquitetura.
