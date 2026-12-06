# Reference Digest: Azure Compute Selection & Scaling

## 1. Azure Compute Platform Matrix

| Dimension | Azure Functions (Flex Consumption) | Azure App Service | Azure Container Apps (ACA) | Azure Kubernetes Service (AKS) |
|---|---|---|---|---|
| **Runtime unit** | Event/HTTP function code or custom container | Web app or single container (`Linux` / `Windows`) | One or more containers in a managed pod/revision | Full Kubernetes Pods, Deployments, DaemonSets |
| **Billing model** | Per-execution + memory-GB-s (or Always-Ready) | Fixed hourly App Service Plan (`B`, `P1v3`–`P3v3`) | Active vCPU/memory-s + requests (idle drops near zero) | Node VMs 24/7 + optional Standard tier control plane |
| **Scale-to-zero** | Yes (0 replicas when idle) | No (minimum 1 instance on plan) | Yes (`minReplicas: 0` on Consumption workload profile) | System node pool stays running; user pools can scale to 0 |
| **Autoscaling triggers** | Event-driven scale controller + per-function scaling | CPU, memory, HTTP queue length, schedule rules | HTTP concurrency, CPU/memory, built-in **KEDA** scalers | HPA, VPA, Cluster Autoscaler, self-managed KEDA |
| **Cold-start mitigation** | `alwaysReady` per function group | `alwaysOn: true` + deployment slot warm-up | `minReplicas: 1` (billed at lower idle rate) | Pre-provisioned pods & node pools |
| **Networking & TLS** | VNet integration + Private Endpoints | VNet integration, Private Endpoints, managed TLS | VNet-injected `managedEnvironments`, managed Envoy TLS | Custom CNI (Azure CNI / Overlay), Ingress/Gateway API |
| **K8s API access** | None | None | None (abstraction over managed K8s/Envoy/KEDA/Dapr) | Full `kubectl`, CRDs, Operators, custom admissions |

## 2. Workload-to-Compute Decision Guide

| Workload Signal | Recommended Service | Why It Wins |
|---|---|---|
| Isolated webhook, timer, Blob/Queue trigger; idle >80% of the day | **Functions (Flex Consumption)** | Pay-per-execution cost with VNet integration and fast elastic burst |
| Monolith ASP.NET Core / Node web app with steady traffic & staging swaps | **App Service** | Zero container-orchestration boilerplate; built-in deployment slots & EasyAuth |
| Multiple microservices + background workers scaling on Service Bus/Kafka | **Container Apps** | Native KEDA scalers, traffic-split revisions, Dapr sidecars, no cluster ops |
| Custom Kubernetes Operators/CRDs, DaemonSets, GPU pools, multi-cloud K8s | **AKS** | Only tier exposing raw Kubernetes control plane and node-level primitives |

## 3. Copy-Pasteable Bicep Scaling Patterns

### Container App with HTTP + KEDA Service Bus Scaler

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
        { name: 'http', instanceCount: 1 } // Eliminates cold start on HTTP webhooks
      ]
    }
    runtime: { name: 'dotnet-isolated', version: '10.0' }
  }
}
```

## 4. Production & Reliability Gotchas

- **Avoid premature AKS ("Resume-Driven Kubernetes"):** Running containers does *not* require AKS. App Service, Functions, and Container Apps all run OCI containers natively without charging your team a Kubernetes upgrade/CNI/ingress tax.
- **Scale-to-zero vs. P99 latency:** Setting `minReplicas: 0` saves cost in `dev`/batch jobs, but cold starts take 1–5s depending on container image size. Keep `minReplicas: 1` (or `alwaysReady` in Flex Consumption) for latency-sensitive `prod` APIs.
- **App Service vs. KEDA queue scaling:** App Service autoscales on host CPU/memory or Storage Queue metrics, not natively on arbitrary Service Bus/Kafka lag with per-worker burst like Container Apps KEDA rules.
- **Workload profiles in ACA:** Use Consumption profile for spiky/scale-to-zero services; switch to Dedicated profiles only when you need GPU, larger RAM (>4 GiB), or predictable single-tenant VMs.
