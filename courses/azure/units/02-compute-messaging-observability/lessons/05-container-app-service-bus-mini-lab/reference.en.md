# Reference Digest: Container Apps, Managed Identity & Observability in Bicep

## 1. Core Bicep Resource Types & Schemas

| Resource Type & API Version | Required / Key Properties | Purpose in Architecture |
|---|---|---|
| `Microsoft.OperationalInsights/workspaces@2022-10-01` | `properties.sku.name: 'PerGB2018'`, `retentionInDays` | Central Log Analytics store for container logs & telemetry |
| `Microsoft.Insights/components@2020-02-02` | `kind: 'web'`, `properties.Application_Type: 'web'`, `properties.WorkspaceResourceId` | Workspace-based Application Insights (exposes `properties.ConnectionString`) |
| `Microsoft.ServiceBus/namespaces@2022-10-01-preview` | `sku.name: 'Standard' \| 'Premium'`, `properties.minimumTlsVersion: '1.2'` | Transactional broker; `Standard`/`Premium` enables Topics, Sessions, DLQ |
| `Microsoft.App/managedEnvironments@2024-03-01` | `properties.appLogsConfiguration` (`destination: 'log-analytics'`) | Shared Container Apps Environment routing stdout/stderr logs to LAW |
| `Microsoft.App/containerApps@2024-03-01` | `identity: { type: 'SystemAssigned' }`, `properties.managedEnvironmentId`, `template.containers[].env` | Managed microservice container with Entra ID identity (`identity.principalId`) |
| `Microsoft.Authorization/roleAssignments@2022-04-01` | `name: guid(...)`, `scope`, `properties.roleDefinitionId`, `principalId`, `principalType: 'ServicePrincipal'` | Least-privilege RBAC binding without static SAS connection strings |

## 2. Built-In Service Bus & Monitor RBAC Role GUIDs

| Built-In Role Name | Role Definition GUID | Least-Privilege Use Case |
|---|---|---|
| **Azure Service Bus Data Sender** | `69a216fc-b8fb-44d8-bc22-1f3c2cd27a39` | Producer APIs that only enqueue/publish messages |
| **Azure Service Bus Data Receiver** | `4f6d3b9b-027b-4f4c-9142-0e5a2a2247e0` | Background workers/consumers that read and complete/dead-letter |
| **Azure Service Bus Data Owner** | `090c5cfd-751d-490a-894a-3ce6f1109419` | Admin/management tooling (avoid for runtime app identities) |
| **Monitoring Metrics Publisher** | `3913510d-42f4-4e42-8a64-420c390055eb` | Required when Entra ID auth is enforced on Application Insights ingestion |

## 3. Copy-Pasteable Generic Bicep & `.NET` Patterns

### Generic Worker Container App + Workspace App Insights + Receiver RBAC (Bicep)

```bicep
resource telemetryInsights 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-billing-prod'
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: platformLaw.id
  }
}

resource billingWorker 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-billing-worker'
  location: location
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    managedEnvironmentId: platformEnv.id
    template: {
      containers: [
        {
          name: 'worker'
          image: 'myregistry.azurecr.io/billing-worker:2.1.0'
          env: [
            { name: 'MESSAGING_HOST', value: '${billingBus.name}.servicebus.windows.net' }
            { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: telemetryInsights.properties.ConnectionString }
          ]
        }
      ]
    }
  }
}

var sbDataReceiverRoleId = '4f6d3b9b-027b-4f4c-9142-0e5a2a2247e0'

resource workerSbReceiverRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(billingBus.id, billingWorker.id, sbDataReceiverRoleId)
  scope: billingBus
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', sbDataReceiverRoleId)
    principalId: billingWorker.identity.principalId
    principalType: 'ServicePrincipal'
  }
}
```

### Passwordless `.NET` Client Consuming Managed Identity

```csharp
// NuGet: Azure.Identity + Azure.Messaging.ServiceBus
var fqdn = builder.Configuration["MESSAGING_HOST"]!;
var client = new ServiceBusClient(fqdn, new DefaultAzureCredential());
```

## 4. Security & Deployment Gotchas

- **Never inject SAS `SharedAccessKey=` into container env vars:** `RootManageSharedAccessKey` grants namespace-wide admin rights, lingers in container revision history, and causes outages on key rotation.
- **Always set `principalType: 'ServicePrincipal'`:** Without it, ARM assumes a User principal and can fail on first deploy while Entra ID replicates the newly created Managed Identity.
- **Keep `guid(...)` inputs deployment-time deterministic:** Pass resource IDs and the static role GUID to `guid()`—never dynamic timestamps—so repeated CI/CD deployments stay idempotent (`409 RoleAssignmentExists` occurs if `name` changes).
- **Allow 1–5 min RBAC propagation on cold deployments:** Newly assigned Service Bus RBAC roles can briefly return `UnauthorizedAccessException` right after provisioning; configure SDK retries cleanly.
