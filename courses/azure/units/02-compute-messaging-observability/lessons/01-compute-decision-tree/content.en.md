# Compute Decision Tree: App Service, Container Apps, Functions & AKS

On `AZ-204` and `AZ-305`, the winning compute choice is the **simplest managed tier** that satisfies your scaling, networking, and control needs:

| Host | Best fit | Avoid when |
|---|---|---|
| **Azure Functions** | Event/queue triggers, cron jobs, bursty webhooks (pay-per-execution) | Long-running stateful orchestrations without Durable Functions |
| **App Service** | Traditional web apps & APIs needing built-in slots, EasyAuth, predictable VM billing | Scale-to-zero or KEDA queue-depth microservices |
| **Azure Container Apps** | Microservices, APIs + KEDA workers, scale-to-zero containers, zero K8s control-plane ops | You need custom Kubernetes CRDs, DaemonSets, or node-level OS control |
| **AKS** | Custom K8s Operators/CRDs, DaemonSets, GPU pools, strict multi-cloud K8s portability | Small product teams without platform engineers |

Practice choosing the right host across three architecture scenarios.
