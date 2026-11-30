# Compute Decision Tree: App Service, Container Apps, Functions & AKS

## 1. Why This Matters on a Real Team

Choosing a compute platform is one of the highest-leverage decisions a backend team makes, because compute choices are expensive to reverse once CI/CD pipelines, networking, and observability are wired around them. On real product teams, over-engineering compute—like spinning up an **AKS** cluster for a 4-person team running five REST APIs—creates a permanent tax of Kubernetes upgrades, node patching, ingress management, and CNI debugging that steals velocity for years. On the flip side, stuffing bursty event webhooks onto an always-on VM tier wastes budget while stuffing stateful queue consumers onto the wrong serverless tier triggers cold-start and timeout headaches. The senior rule of thumb: **pick the simplest managed tier that satisfies your scaling, networking, and control constraints.**

## 2. Concept, Architecture & Decision Walkthrough

Start every architecture review by walking the Azure compute decision tree from lowest operational overhead to highest control:

```text
Incoming Workload
       │
       ├── Short-lived, spiky, event-driven triggers (webhooks, timers, blobs)?
       │     └──► Azure Functions (Flex Consumption)  [pay-per-execution, VNet, elastic]
       │
       ├── Classic web app / monolith API (deployment slots, EasyAuth, steady traffic)?
       │     └──► Azure App Service                   [predictable plan, zero container ops]
       │
       ├── Containerized microservices, APIs + KEDA queue workers, scale-to-zero?
       │     └──► Azure Container Apps                [managed Envoy + KEDA + Dapr, no K8s ops]
       │
       └── Need Kubernetes APIs, custom CRDs/Operators, DaemonSets, GPU node pools?
             └──► Azure Kubernetes Service (AKS)      [full cluster control, high ops ownership]
```

### Side-by-Side Compute Comparison

| Dimension | Azure Functions (Flex Consumption) | Azure App Service | Azure Container Apps | Azure Kubernetes Service (AKS) |
|---|---|---|---|---|
| **Best fit** | Event/webhook bursts, timer jobs, lightweight glue code | Standard ASP.NET Core / Node web apps & steady REST APIs | Containerized microservices, APIs + KEDA workers, scale-to-zero in dev | Custom CRDs/Operators, DaemonSets, GPU pools, strict multi-cloud K8s portability |
| **Scaling model** | Per-execution elastic scale + optional always-ready instances | Instance count on an App Service Plan (CPU/memory/schedule) | HTTP concurrency, CPU/memory, and **KEDA** event scalers (e.g., Service Bus queue depth) | HPA, VPA, KEDA, and Cluster Autoscaler over managed node pools |
| **Scale to zero?** | Yes (pay only when executing) | No (plan runs 24/7) | Yes (idle replicas drop to `0`) | Only with add-ons; system node pool still stays up |
| **Ops overhead** | Minimal | Low (built-in TLS, deployment slots, EasyAuth) | Low–Medium (revisions, traffic splitting, managed Envoy/Dapr) | High (K8s upgrades, CNI, ingress, node security, platform engineering) |
| **Avoid when** | Long-running stateful processes (unless using Durable Functions) | You need scale-to-zero or KEDA queue-depth scaling across microservices | You need direct `kubectl` access, custom CRDs, or node-level OS tuning | Small product teams with no dedicated Kubernetes platform engineers |

### Why Container Apps Often Beats AKS for Product Teams

**Azure Container Apps** actually runs on top of managed Kubernetes, Envoy, KEDA, and Dapr under the hood—Microsoft operates the control plane, node OS patching, and upgrades while giving your team clean abstractions:

- **KEDA built in:** Scale background worker containers directly off an Azure Service Bus queue length or Event Hub lag without installing or upgrading KEDA operators yourself.
- **Revisions & traffic splitting:** Ship canary releases (`90%` stable / `10%` candidate) declaratively in Bicep or CLI.
- **Scale to zero:** Dev/staging microservices cost almost nothing overnight and wake up automatically on the first request or message.

Meanwhile, **Azure Functions (Flex Consumption)** bridges the classic serverless gap: you keep pay-per-execution billing for spiky workloads (idle 95% of the day) while gaining VNet integration, per-function scaling, and configurable always-ready instances to tame cold starts.

### Concrete Syntax Peek: Declarative KEDA Scaling in Container Apps

One reason small teams love Container Apps is how little infrastructure code it takes to scale a worker off a Service Bus queue (zero Helm charts or KEDA operators to maintain):

```bicep
scale: {
  minReplicas: 0        // Scale to zero in dev when queue is empty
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

## 3. Senior Watch-Out: Resume-Driven Kubernetes

> **Production Gotcha:** The #1 architectural anti-pattern in design reviews is picking **AKS** solely because *"our app runs in Docker"* or *"we need HTTPS certificates and .NET APIs."* Every Azure PaaS compute tier runs containers and terminates TLS out of the box—AKS only pays for itself when you genuinely require Kubernetes platform primitives.
>
> ```text
> ❌ Avoid (Over-engineered for a 4-person team):
>    5 .NET APIs + 1 Service Bus worker
>      └──► 3-node AKS cluster + manual node pools + NGINX Ingress + cert-manager + KEDA Helm chart
>           (High fixed compute bill + recurring K8s upgrade/patching burden)
>
> ✅ Prefer (Right-sized managed compute):
>    5 .NET APIs + 1 Service Bus worker
>      └──► Azure Container Apps Environment
>           (Managed TLS, revisions, built-in KEDA Service Bus scaler, scale-to-zero in dev)
> ```

## 4. Guided Tour of the Scenarios

In the scenario panel on the right, you will evaluate **three realistic architecture requests** as the lead engineer on an Azure migration:

1. **Scenario 1 — Small-Team Microservices + Queue Workers:** Tests whether you can spot when KEDA-driven scaling and scale-to-zero point to managed containers rather than operating your own Kubernetes cluster.
2. **Scenario 2 — Spiky Webhook Endpoint:** Tests cost and ops optimization for an isolated HTTP webhook that handles brief bursts and sits idle 95% of the day.
3. **Scenario 3 — The Real AKS Threshold:** Tests which technical requirement actually justifies taking on AKS platform operations versus generic web-hosting needs.

## 5. Your Guided Mission

1. Read each scenario's constraints carefully—pay special attention to **team size**, **idle time vs. burst traffic**, **scaling triggers (like KEDA queue depth)**, and **required platform primitives**.
2. Walk the decision tree above from top to bottom and eliminate any tier that introduces unnecessary operational overhead or 24/7 idle cost.
3. Submit your answers across all three scenarios in the right pane and review each explanation to lock in the `AZ-204` / `AZ-305` compute mental model.
