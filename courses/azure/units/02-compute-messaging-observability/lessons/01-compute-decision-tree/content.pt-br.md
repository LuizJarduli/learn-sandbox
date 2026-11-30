# Árvore de Decisão de Compute: App Service, Container Apps, Functions & AKS

## 1. Por Que Isso Importa em um Time Real

Escolher o serviço de compute é uma das decisões mais caras de reverter depois que pipelines de CI/CD, rede e observabilidade já estão amarrados à plataforma. Em times de produto reais, exagerar na infraestrutura — como subir um cluster **AKS** para um time de 4 engenheiros manter cinco APIs REST — cria um imposto permanente de upgrades de Kubernetes, patches de nós, ingress e depuração de CNI que consome a velocidade do time por anos. Por outro lado, rodar webhooks em rajadas num plano sempre ligado desperdiça orçamento, enquanto jogar workers pesados no tier serverless errado gera dores de cabeça com cold-start e timeout. A regra de ouro de quem é sênior: **escolha o serviço gerenciado mais simples que atende seus requisitos de escala, rede e controle.**

## 2. Conceito, Arquitetura e Árvore de Decisão

Comece toda revisão de arquitetura percorrendo a árvore de decisão do menor custo operacional até o maior nível de controle:

```text
Carga de Trabalho
       │
       ├── Curta duração, em rajadas, orientada a eventos (webhooks, timers, blobs)?
       │     └──► Azure Functions (Flex Consumption)  [paga por execução, VNet, elástico]
       │
       ├── Aplicação web clássica / API monolítica (deployment slots, EasyAuth, tráfego estável)?
       │     └──► Azure App Service                   [plano previsível, zero operação de container]
       │
       ├── Microsserviços em container, APIs + workers KEDA, scale-to-zero?
       │     └──► Azure Container Apps                [Envoy + KEDA + Dapr gerenciados, sem operar K8s]
       │
       └── Precisa de APIs Kubernetes, CRDs/Operators customizados, DaemonSets ou pools GPU?
             └──► Azure Kubernetes Service (AKS)      [controle total do cluster, alta carga operacional]
```

### Comparativo Lado a Lado de Compute

| Critério | Azure Functions (Flex Consumption) | Azure App Service | Azure Container Apps | Azure Kubernetes Service (AKS) |
|---|---|---|---|---|
| **Melhor uso** | Rajadas de webhooks/eventos, agendamentos, integrações pontuais | Apps web ASP.NET Core / Node e APIs REST de tráfego constante | Microsserviços containerizados, APIs + workers KEDA, scale-to-zero em dev | CRDs/Operators customizados, DaemonSets, pools GPU, portabilidade K8s multi-cloud |
| **Modelo de escala** | Elástico por execução + instâncias always-ready opcionais | Número de instâncias no App Service Plan (CPU/memória/horário) | Concorrência HTTP, CPU/memória e scalers **KEDA** (ex.: tamanho da fila do Service Bus) | HPA, VPA, KEDA e Cluster Autoscaler sobre node pools gerenciados |
| **Escala a zero?** | Sim (paga apenas quando executa) | Não (plano roda 24/7) | Sim (réplicas ociosas caem para `0`) | Apenas com add-ons; o system node pool continua de pé |
| **Carga operacional** | Mínima | Baixa (TLS nativo, deployment slots, EasyAuth) | Baixa–Média (revisions, traffic splitting, Envoy/Dapr gerenciados) | Alta (upgrades de K8s, CNI, ingress, hardening de nós, time de plataforma) |
| **Evite quando** | Processos stateful longos (exceto com Durable Functions) | Precisar de scale-to-zero ou escala KEDA por fila em microsserviços | Precisar de `kubectl` direto, CRDs customizados ou ajuste no SO dos nós | Times pequenos de produto sem engenheiros dedicados de plataforma Kubernetes |

### Por Que Container Apps Costuma Vencer AKS em Times de Produto

O **Azure Container Apps** roda, por baixo dos panos, sobre Kubernetes gerenciado, Envoy, KEDA e Dapr — a Microsoft opera o control plane, o SO dos nós e os upgrades enquanto entrega abstrações diretas para o time:

- **KEDA nativo:** Escale containers workers diretamente pelo tamanho de uma fila do Service Bus ou atraso no Event Hubs sem instalar ou manter operators KEDA manualmente.
- **Revisions e traffic splitting:** Faça deploys canário (`90%` estável / `10%` nova versão) de forma declarativa em Bicep ou CLI.
- **Scale-to-zero:** Ambientes de `dev`/homologação custam quase zero de madrugada e acordam automaticamente na primeira requisição ou mensagem.

Já o **Azure Functions (Flex Consumption)** resolve as limitações do plano Consumption antigo: mantém cobrança por execução para cargas em rajadas (ociosas 95% do dia), mas adiciona integração com VNet, escala por função e instâncias always-ready configuráveis para controlar cold-start.

### Exemplo Concreto: Escala KEDA Declarativa no Container Apps

Um dos motivos pelos quais times enxutos escolhem Container Apps é a simplicidade para escalar um worker pela fila do Service Bus (sem nenhum Helm chart ou operator KEDA para manter):

```bicep
scale: {
  minReplicas: 0        // Escala para zero em dev quando a fila está vazia
  maxReplicas: 10
  rules: [
    {
      name: 'servicebus-orders-scaler'
      custom: {
        type: 'azure-servicebus'
        metadata: {
          queueName: 'orders-queue'
          messageCount: '20'
        }
      }
    }
  ]
}
```

## 3. Atenção de Sênior: Kubernetes por Currículo

> **Armadilha de Produção:** O antipadrão nº 1 em revisões de arquitetura é escolher **AKS** só porque *"nossa aplicação usa Docker"* ou *"precisamos de HTTPS e APIs .NET"*. Todos os serviços PaaS do Azure rodam containers e terminam TLS nativamente — o AKS só se paga quando você realmente depende de primitivos da plataforma Kubernetes.
>
> ```text
> ❌ Evite (Superdimensionado para um time de 4 pessoas):
>    5 APIs .NET + 1 worker Service Bus
>      └──► Cluster AKS de 3 nós + node pools manuais + NGINX Ingress + cert-manager + Helm do KEDA
>           (Conta fixa alta + imposto recorrente de upgrades e patches de K8s)
>
> ✅ Prefira (Compute gerenciado na medida certa):
>    5 APIs .NET + 1 worker Service Bus
>      └──► Azure Container Apps Environment
>           (TLS gerenciado, revisions, scaler KEDA nativo para Service Bus, scale-to-zero em dev)
> ```

## 4. Tour Guiado pelos Cenários

No painel de cenários à direita, você vai avaliar **três pedidos reais de arquitetura** como referência técnica da migração para o Azure:

1. **Cenário 1 — Microsserviços e Workers em Time Pequeno:** Avalia se você reconhece quando escala via KEDA e scale-to-zero apontam para containers gerenciados em vez de operar um cluster Kubernetes próprio.
2. **Cenário 2 — Endpoint Webhook em Rajadas:** Avalia otimização de custo e operação para um webhook isolado com picos pontuais e 95% de ociosidade diária.
3. **Cenário 3 — O Limite Real para Adotar AKS:** Avalia qual requisito técnico realmente justifica assumir a operação do AKS versus necessidades comuns de hospedagem web.

## 5. Sua Missão Guiada

1. Leia com atenção as restrições de cada cenário — observe principalmente **tamanho do time**, **ociosidade vs. rajadas**, **gatilho de escala (como fila do Service Bus com KEDA)** e **primitivos de plataforma exigidos**.
2. Percorra a árvore de decisão acima de cima para baixo e descarte qualquer opção que adicione custo fixo 24/7 ou carga operacional sem necessidade.
3. Responda aos três cenários no painel à direita e leia cada explicação para consolidar o modelo mental de compute cobrado no `AZ-204` e `AZ-305`.
