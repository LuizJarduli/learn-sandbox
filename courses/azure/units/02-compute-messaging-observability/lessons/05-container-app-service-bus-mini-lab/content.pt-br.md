# Mini-Lab: Container App + Service Bus + App Insights em Bicep

## 1. Por Que Isso Importa em um Time Real

Este mini-lab reúne tudo o que você viu na Unidade 02 no desenho real de produção para microsserviços no Azure: **Azure Container Apps** como compute gerenciado, **Azure Service Bus** para comandos assíncronos confiáveis, **System-Assigned Managed Identity + RBAC de privilégio mínimo** para autenticação sem senha e **Application Insights Workspace-based** para observabilidade distribuída com OpenTelemetry. Subir esse padrão em Bicep desde o primeiro dia garante que seu time nunca precise rotacionar chaves SAS de madrugada, nunca vaze `RootManageSharedAccessKey` nas revisões do container e enxergue logs da plataforma junto com traces distribuídos no mesmo Log Analytics workspace.

## 2. Conceito, Arquitetura e Sintaxe na Prática

Esta é a arquitetura exata que você vai montar no `main.bicep`:

```text
  ┌──────────────────────────────────────────────────────────┐
  │ Azure Container App: ca-orders-api                       │
  │  • identity: { type: 'SystemAssigned' }                  │
  │  • env: SERVICEBUS_FQDN = sb-orders-prod-01.servicebus…  │
  │  • env: APPLICATIONINSIGHTS_CONNECTION_STRING            │
  └───────────────┬─────────────────────────────┬────────────┘
                  │ Token Entra ID (RBAC)       │ Telemetria OTel
                  ▼                             ▼
  ┌───────────────────────────────┐   ┌───────────────────────────────┐
  │ Service Bus: sb-orders-prod-01│   │ App Insights: appi-orders-prod│
  │  • Role: Data Sender          │   │  • WorkspaceResourceId ──┐    │
  │    (69a216fc-b8fb-44d8-bc22-  │   └──────────────────────────┼────┘
  │     1f3c2cd27a39)             │                              ▼
  │  • Fila: orders-queue         │   ┌───────────────────────────────┐
  └───────────────────────────────┘   │ Log Analytics: law-orders-prod│
                                      │  ▲ (também recebe logs do CAE)│
                                      └───────────────────────────────┘
```

### Três Padrões Bicep Que Você Vai Conectar

**1. Application Insights Workspace-based (`Microsoft.Insights/components@2020-02-02`):**
O Application Insights clássico foi descontinuado. Sempre vincule `WorkspaceResourceId` dentro de `properties` para enviar os dados ao seu Log Analytics workspace:

```bicep
properties: {
  Application_Type: 'web'
  WorkspaceResourceId: logAnalytics.id
}
```

**2. System-Assigned Managed Identity e Env Vars sem Senha no Container App:**
Ative `identity` no nível raiz do recurso `containerApps`, passe apenas o **FQDN** público do Service Bus (`'${sbNamespace.name}.servicebus.windows.net'`) e injete a connection string do Application Insights via `appInsights.properties.ConnectionString`:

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

**3. Atribuição RBAC Determinística de Privilégio Mínimo:**
Conceda ao principal do Container App apenas **`Azure Service Bus Data Sender`** (`69a216fc-b8fb-44d8-bc22-1f3c2cd27a39`) — não `Owner` nem `Receiver` — com escopo restrito ao `sbNamespace`:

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

- **`guid(sbNamespace.id, ordersApi.id, serviceBusSenderRoleId)`** gera um UUID determinístico para que re-deploys no CI/CD continuem idempotentes.
- **`principalType: 'ServicePrincipal'`** informa ao ARM que o alvo é uma Managed Identity, evitando falhas de replicação do Entra ID no primeiro deploy.

## 3. Atenção de Sênior: `RootManageSharedAccessKey` nas Env Vars do Container App

> **Bloqueador de Segurança em PR:** Colocar uma connection string SAS (`SharedAccessKey=...`) no array `env` de um Container App é reprovação imediata em revisão de segurança. A `RootManageSharedAccessKey` dá controle administrativo total sobre o namespace (enviar, consumir *e* apagar filas), fica salva no spec das revisões e quebra a aplicação a cada rotação de chave.
>
> ```bicep
> // ❌ Evite: chave SAS estática embutida nas variáveis de ambiente do container
> env: [
>   {
>     name: 'SERVICEBUS_CONNECTION'
>     value: 'Endpoint=sb://sb-orders-prod-01.servicebus.windows.net/;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=FAKEKEY123'
>   }
> ]
>
> // ✅ Prefira: FQDN sem senha + SystemAssigned Managed Identity + RBAC Data Sender
> env: [
>   {
>     name: 'SERVICEBUS_FQDN'
>     value: '${sbNamespace.name}.servicebus.windows.net'
>   }
> ]
> ```

## 4. Tour Guiado pelo Workspace Inicial

Abra o `main.bicep` no painel à direita. O esqueleto já provisiona seis recursos, com **quatro lacunas de segurança e observabilidade** para corrigir:

- `logAnalytics` (`law-orders-prod`) e `cae` (`cae-orders-prod`): Já configurados e conectados entre si.
- `sbNamespace` (`sb-orders-prod-01`) e `sbQueue` (`orders-queue`): Já declarados no SKU `Standard`.
- `appInsights` (`appi-orders-prod`): **Falta** `WorkspaceResourceId: logAnalytics.id`.
- `ordersApi` (`ca-orders-api`): **Falta** a Managed Identity `SystemAssigned`, hoje vaza `SERVICEBUS_CONNECTION` com `SharedAccessKey=FAKEKEY123`, **faltam** `SERVICEBUS_FQDN` e `APPLICATIONINSIGHTS_CONNECTION_STRING`, e **falta** a atribuição RBAC `Azure Service Bus Data Sender`.

## 5. Sua Missão Guiada

1. Em `appInsights.properties`, adicione `WorkspaceResourceId: logAnalytics.id` para tornar o Application Insights Workspace-based.
2. No recurso `ordersApi`, adicione `identity: { type: 'SystemAssigned' }`.
3. No array `env` do container em `ordersApi`, **remova** a entrada insegura `SERVICEBUS_CONNECTION` (sem nenhum `SharedAccessKey=` no arquivo!) e substitua por `SERVICEBUS_FQDN` apontando para `'${sbNamespace.name}.servicebus.windows.net'`.
4. Adicione uma segunda variável `APPLICATIONINSIGHTS_CONNECTION_STRING` conectada a `appInsights.properties.ConnectionString`.
5. Declare um recurso `Microsoft.Authorization/roleAssignments@2022-04-01` com `scope: sbNamespace`, concedendo `Azure Service Bus Data Sender` (`69a216fc-b8fb-44d8-bc22-1f3c2cd27a39`) para `ordersApi.identity.principalId` com `principalType: 'ServicePrincipal'`, e execute a validação para confirmar que as cinco asserções passam.
