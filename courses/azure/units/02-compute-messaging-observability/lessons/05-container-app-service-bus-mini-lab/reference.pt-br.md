# Guia de Referência: Container Apps, Managed Identity e Observabilidade em Bicep

## 1. Tipos e Schemas Essenciais de Recursos Bicep

| Tipo de Recurso e API Version | Propriedades-Chave / Obrigatórias | Papel na Arquitetura |
|---|---|---|
| `Microsoft.OperationalInsights/workspaces@2022-10-01` | `properties.sku.name: 'PerGB2018'`, `retentionInDays` | Repositório central Log Analytics para logs e telemetria |
| `Microsoft.Insights/components@2020-02-02` | `kind: 'web'`, `properties.Application_Type: 'web'`, `properties.WorkspaceResourceId` | Application Insights Workspace-based (expõe `properties.ConnectionString`) |
| `Microsoft.ServiceBus/namespaces@2022-10-01-preview` | `sku.name: 'Standard' \| 'Premium'`, `properties.minimumTlsVersion: '1.2'` | Broker transacional; `Standard`/`Premium` habilitam Topics, Sessions e DLQ |
| `Microsoft.App/managedEnvironments@2024-03-01` | `properties.appLogsConfiguration` (`destination: 'log-analytics'`) | Container Apps Environment compartilhado enviando stdout/stderr ao LAW |
| `Microsoft.App/containerApps@2024-03-01` | `identity: { type: 'SystemAssigned' }`, `properties.managedEnvironmentId`, `template.containers[].env` | Microsserviço containerizado com identidade Entra ID (`identity.principalId`) |
| `Microsoft.Authorization/roleAssignments@2022-04-01` | `name: guid(...)`, `scope`, `properties.roleDefinitionId`, `principalId`, `principalType: 'ServicePrincipal'` | Vínculo RBAC de privilégio mínimo sem connection strings SAS estáticas |

## 2. GUIDs de Roles Built-in do Service Bus e Monitor

| Nome da Role Built-in | GUID da Role Definition | Uso com Privilégio Mínimo |
|---|---|---|
| **Azure Service Bus Data Sender** | `69a216fc-b8fb-44d8-bc22-1f3c2cd27a39` | APIs produtoras que apenas enfileiram/publicam mensagens |
| **Azure Service Bus Data Receiver** | `4f6d3b9b-027b-4f4c-9142-0e5a2a2247e0` | Workers/consumidores que leem, completam ou enviam para DLQ |
| **Azure Service Bus Data Owner** | `090c5cfd-751d-490a-894a-3ce6f1109419` | Ferramentas administrativas (evite em identidades de aplicação) |
| **Monitoring Metrics Publisher** | `3913510d-42f4-4e42-8a64-420c390055eb` | Exigida quando autenticação Entra ID está imposta no Application Insights |

## 3. Padrões Genéricos Bicep e `.NET` Prontos para Copiar

### Container App Worker + App Insights Workspace-based + RBAC Receiver (Bicep)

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

### Cliente `.NET` Sem Senha Usando Managed Identity

```csharp
// NuGet: Azure.Identity + Azure.Messaging.ServiceBus
var fqdn = builder.Configuration["MESSAGING_HOST"]!;
var client = new ServiceBusClient(fqdn, new DefaultAzureCredential());
```

## 4. Armadilhas de Segurança e Deploy

- **Nunca injete `SharedAccessKey=` em env vars de container:** A `RootManageSharedAccessKey` concede acesso administrativo total ao namespace, fica salva nas revisões e derruba a aplicação ao rotacionar chaves.
- **Sempre defina `principalType: 'ServicePrincipal'`:** Sem esse campo, o ARM assume um usuário comum e pode falhar no primeiro deploy enquanto o Entra ID replica a Managed Identity recém-criada.
- **Mantenha as entradas de `guid(...)` determinísticas:** Passe IDs de recursos e o GUID fixo da role para `guid()` — nunca timestamps — garantindo deploys idempotentes no CI/CD (mudar o `name` gera erro `409 RoleAssignmentExists`).
- **Considere 1–5 min de propagação RBAC no primeiro provisionamento:** Permissões novas no Service Bus podem retornar `UnauthorizedAccessException` brevemente logo após o deploy; configure retries no SDK.
