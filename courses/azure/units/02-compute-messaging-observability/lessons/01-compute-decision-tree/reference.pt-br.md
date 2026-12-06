# Guia de Referência: Seleção e Escala de Compute no Azure

## 1. Matriz das Plataformas de Compute do Azure

| Critério | Azure Functions (Flex Consumption) | Azure App Service | Azure Container Apps (ACA) | Azure Kubernetes Service (AKS) |
|---|---|---|---|---|
| **Unidade de execução** | Código por evento/HTTP ou container customizado | App web ou container único (`Linux` / `Windows`) | Um ou mais containers em um pod/revisão gerenciada | Pods, Deployments e DaemonSets completos de Kubernetes |
| **Modelo de cobrança** | Por execução + GB-s de memória (ou Always-Ready) | Plano fixo por hora (`B`, `P1v3`–`P3v3`) | vCPU/memória ativa por segundo + requisições (ocioso perto de zero) | VMs de nós 24/7 + tier Standard opcional de control plane |
| **Scale-to-zero** | Sim (0 réplicas quando ocioso) | Não (mínimo 1 instância no plano) | Sim (`minReplicas: 0` no perfil Consumption) | System node pool fica ativo; user pools podem cair a 0 |
| **Gatilhos de escala** | Controlador orientado a eventos + escala por função | CPU, memória, fila HTTP, regras agendadas | Concorrência HTTP, CPU/memória e scalers **KEDA** nativos | HPA, VPA, Cluster Autoscaler, KEDA autogerenciado |
| **Mitigação de cold-start** | `alwaysReady` por grupo de funções | `alwaysOn: true` + aquecimento de deployment slot | `minReplicas: 1` (cobrado em taxa menor quando ocioso) | Pods e node pools pré-provisionados |
| **Rede e TLS** | Integração VNet + Private Endpoints | Integração VNet, Private Endpoints, TLS gerenciado | `managedEnvironments` injetados em VNet, TLS Envoy gerenciado | CNI customizado (Azure CNI / Overlay), Ingress/Gateway API |
| **Acesso à API K8s** | Nenhum | Nenhum | Nenhum (abstração sobre K8s/Envoy/KEDA/Dapr gerenciados) | Completo (`kubectl`, CRDs, Operators, webhooks de admissão) |

## 2. Guia Rápido de Decisão por Carga de Trabalho

| Sinal da Carga de Trabalho | Serviço Recomendado | Por Que Vence |
|---|---|---|
| Webhook isolado, timer ou gatilho Blob/Queue; ocioso >80% do dia | **Functions (Flex Consumption)** | Cobrança por execução com suporte a VNet e explosão elástica rápida |
| Monólito web ASP.NET Core / Node com tráfego constante e slots de staging | **App Service** | Zero boilerplate de orquestração; deployment slots e EasyAuth nativos |
| Múltiplos microsserviços + workers escalando por fila Service Bus/Kafka | **Container Apps** | Scalers KEDA nativos, traffic splitting por revisão, Dapr e zero ops de K8s |
| Operators/CRDs customizados, DaemonSets, pools GPU, portabilidade K8s | **AKS** | Único serviço que expõe o control plane Kubernetes e controle dos nós |

## 3. Snippets Bicep Prontos para Copiar

### Container App com Scaler KEDA para Service Bus

```bicep
resource invoiceWorker 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-invoice-worker'
  location: location
  properties: {
    managedEnvironmentId: environment.id
    template: {
      containers: [
        {
          name: 'worker'
          image: 'myregistry.azurecr.io/invoice-worker:1.4.0'
          resources: { cpu: json('0.5'), memory: '1Gi' }
        }
      ]
      scale: {
        minReplicas: env == 'prod' ? 1 : 0
        maxReplicas: 15
        rules: [
          {
            name: 'sb-queue-depth'
            custom: {
              type: 'azure-servicebus'
              metadata: {
                queueName: 'invoices'
                namespace: 'sb-billing-prod'
                messageCount: '10'
              }
            }
          }
        ]
      }
    }
  }
}
```

### Functions Flex Consumption (`Microsoft.Web/sites@2023-12-01`)

```bicep
properties: {
  serverFarmId: flexPlan.id
  functionAppConfig: {
    deployment: { storage: { type: 'blobContainer', value: '${storage.properties.primaryEndpoints.blob}deploy' } }
    scaleAndConcurrency: {
      maximumInstanceCount: 100
      instanceMemoryMB: 2048
      alwaysReady: [
        { name: 'http', instanceCount: 1 } // Elimina cold-start em webhooks HTTP
      ]
    }
    runtime: { name: 'dotnet-isolated', version: '10.0' }
  }
}
```

## 4. Armadilhas de Produção e Custo

- **Evite AKS prematuro ("Kubernetes por Currículo"):** Rodar Docker/containers *não* exige AKS. App Service, Functions e Container Apps rodam containers OCI nativamente sem cobrar imposto de upgrades, CNI e ingress do time.
- **Scale-to-zero vs. latência P99:** Usar `minReplicas: 0` reduz custos em `dev` e jobs batch, mas cold-starts levam 1–5s conforme o tamanho da imagem. Mantenha `minReplicas: 1` (ou `alwaysReady` no Flex Consumption) em APIs `prod` sensíveis à latência.
- **App Service vs. escala KEDA por fila:** O App Service escala por CPU/memória do host ou filas do Storage, não nativamente por tamanho de fila do Service Bus ou lag de Kafka como as regras KEDA do Container Apps.
- **Perfis de workload no ACA:** Use o perfil Consumption para serviços em rajadas/scale-to-zero; adote perfis Dedicated apenas ao precisar de GPU, mais memória (>4 GiB) ou isolamento em VMs dedicadas.
