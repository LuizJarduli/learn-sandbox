# Mini-Lab: Container App + Service Bus + App Insights in Bicep

## 1. Why This Matters on a Real Team

This capstone mini-lab combines everything from Unit 02 into the real production Azure microservice blueprint: **Azure Container Apps** for managed compute, **Azure Service Bus** for reliable async commands, **System-Assigned Managed Identity + least-privilege RBAC** for passwordless authentication, and **Workspace-based Application Insights** for correlated OpenTelemetry observability. Shipping this pattern in Bicep from day one means your team never rotates a Service Bus SAS key at 3 AM, never leaks `RootManageSharedAccessKey` in a container revision, and sees platform logs alongside distributed traces in one Log Analytics workspace.

## 2. Concept, Architecture & Syntax Walkthrough

Here is the exact target architecture you will wire in `main.bicep`:

```text
  ┌──────────────────────────────────────────────────────────┐
  │ Azure Container App: ca-orders-api                       │
  │  • identity: { type: 'SystemAssigned' }                  │
  │  • env: SERVICEBUS_FQDN = sb-orders-prod-01.servicebus…  │
  │  • env: APPLICATIONINSIGHTS_CONNECTION_STRING            │
  └───────────────┬─────────────────────────────┬────────────┘
                  │ Entra ID Token (RBAC)       │ OTel Telemetry
                  ▼                             ▼
  ┌───────────────────────────────┐   ┌───────────────────────────────┐
  │ Service Bus: sb-orders-prod-01│   │ App Insights: appi-orders-prod│
  │  • Role: Data Sender          │   │  • WorkspaceResourceId ──┐    │
  │    (69a216fc-b8fb-44d8-bc22-  │   └──────────────────────────┼────┘
  │     1f3c2cd27a39)             │                              ▼
  │  • Queue: orders-queue        │   ┌───────────────────────────────┐
  └───────────────────────────────┘   │ Log Analytics: law-orders-prod│
                                      │  ▲ (also receives CAE logs)   │
                                      └───────────────────────────────┘
```

### Three Bicep Patterns You Will Wire

**1. Workspace-based Application Insights (`Microsoft.Insights/components@2020-02-02`):**
Classic standalone Application Insights is retired. Always attach `WorkspaceResourceId` inside `properties` so traces land in your Log Analytics workspace:

```bicep
properties: {
  Application_Type: 'web'
  WorkspaceResourceId: logAnalytics.id
}
```

**2. System-Assigned Managed Identity & Passwordless Env Vars on Container Apps:**
Enable `identity` at the top level of the `containerApps` resource, pass only the non-secret Service Bus **FQDN** (`'${sbNamespace.name}.servicebus.windows.net'`), and inject Application Insights via `appInsights.properties.ConnectionString`:

```bicep
resource ordersApi 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-orders-api'
  location: location
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    managedEnvironmentId: cae.id
    template: {
      containers: [
        {
          name: 'orders-api'
          image: 'mcr.microsoft.com/dotnet/samples:aspnetapp'
          env: [
            {
              name: 'SERVICEBUS_FQDN'
              value: '${sbNamespace.name}.servicebus.windows.net'
            }
            {
              name: 'APPLICATIONINSIGHTS_CONNECTION_STRING'
              value: appInsights.properties.ConnectionString
            }
          ]
        }
      ]
    }
  }
}
```

**3. Deterministic Least-Privilege RBAC Role Assignment:**
Grant the Container App's principal only **`Azure Service Bus Data Sender`** (`69a216fc-b8fb-44d8-bc22-1f3c2cd27a39`)—not `Owner` or `Receiver`—scoped directly to `sbNamespace`:

```bicep
var serviceBusSenderRoleId = '69a216fc-b8fb-44d8-bc22-1f3c2cd27a39'

resource sbSenderRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(sbNamespace.id, ordersApi.id, serviceBusSenderRoleId)
  scope: sbNamespace
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', serviceBusSenderRoleId)
    principalId: ordersApi.identity.principalId
    principalType: 'ServicePrincipal'
  }
}
```

- **`guid(sbNamespace.id, ordersApi.id, serviceBusSenderRoleId)`** produces a deterministic UUID so repeated CI/CD deployments stay idempotent.
- **`principalType: 'ServicePrincipal'`** tells ARM this is a Managed Identity, preventing Entra ID replication timing errors on first deploy.

## 3. Senior Watch-Out: `RootManageSharedAccessKey` in Container App Env Vars

> **Security Review Blocker:** Embedding a Service Bus SAS connection string (`SharedAccessKey=...`) in a Container App's `env` array is an instant security fail. `RootManageSharedAccessKey` grants full admin control over the entire namespace (send, listen, *and* delete queues), is stored in revision specs, and breaks every time keys rotate.
>
> ```bicep
> // ❌ Avoid: static SAS key baked into container environment variables
> env: [
>   {
>     name: 'SERVICEBUS_CONNECTION'
>     value: 'Endpoint=sb://sb-orders-prod-01.servicebus.windows.net/;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=FAKEKEY123'
>   }
> ]
>
> // ✅ Prefer: passwordless FQDN + SystemAssigned Managed Identity + Data Sender RBAC
> env: [
>   {
>     name: 'SERVICEBUS_FQDN'
>     value: '${sbNamespace.name}.servicebus.windows.net'
>   }
> ]
> ```

## 4. Guided Tour of the Starter Workspace

Open `main.bicep` on the right pane. The skeleton already provisions six resources, with **four security & observability gaps** to fix:

- `logAnalytics` (`law-orders-prod`) & `cae` (`cae-orders-prod`): Already configured and linked together.
- `sbNamespace` (`sb-orders-prod-01`) & `sbQueue` (`orders-queue`): Already declared on the `Standard` SKU.
- `appInsights` (`appi-orders-prod`): **Missing** `WorkspaceResourceId: logAnalytics.id`.
- `ordersApi` (`ca-orders-api`): **Missing** `SystemAssigned` Managed Identity, currently leaks `SERVICEBUS_CONNECTION` with `SharedAccessKey=FAKEKEY123`, **missing** `SERVICEBUS_FQDN` and `APPLICATIONINSIGHTS_CONNECTION_STRING`, and **missing** the Service Bus Data Sender RBAC assignment.

## 5. Your Guided Mission

1. In `appInsights.properties`, add `WorkspaceResourceId: logAnalytics.id` to make Application Insights Workspace-based.
2. On `ordersApi`, add `identity: { type: 'SystemAssigned' }`.
3. In `ordersApi`'s container `env` array, **remove** the insecure `SERVICEBUS_CONNECTION` entry (no `SharedAccessKey=` anywhere!) and replace it with `SERVICEBUS_FQDN` set to `'${sbNamespace.name}.servicebus.windows.net'`.
4. Add a second env var `APPLICATIONINSIGHTS_CONNECTION_STRING` wired to `appInsights.properties.ConnectionString`.
5. Add a `Microsoft.Authorization/roleAssignments@2022-04-01` resource scoped to `sbNamespace` granting `Azure Service Bus Data Sender` (`69a216fc-b8fb-44d8-bc22-1f3c2cd27a39`) to `ordersApi.identity.principalId` with `principalType: 'ServicePrincipal'`, then run the check to verify all five assertions pass.
