# Guia de Referência: RBAC de Menor Privilégio & Managed Identity em Bicep

Referência oficial em Bicep para `Microsoft.Authorization/roleAssignments@2022-04-01`, `Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31`, recursos `existing` e Storage sem Shared Keys.

---

## 1. Extension Resource: `Microsoft.Authorization/roleAssignments@2022-04-01`

Um `roleAssignment` é um **extension resource** anexado ao recurso informado em `scope:`.

| Propriedade | Valor / Expressão Obrigatória | Por Que Importa |
|---|---|---|
| **`name`** | `guid(recursoAlvo.id, identidade.id, roleId)` | Exige UUID válido; `guid(...)` determinístico garante re-deploys idempotentes |
| **`scope`** | `<nomeSimbolicoRecurso>` (ex.: `keyVault`, `storage`) | **Omitir `scope:` aplica a permissão no Resource Group inteiro!** |
| **`properties.roleDefinitionId`** | `subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleId)` | Converte o GUID da role nativa no Resource ID completo do ARM |
| **`properties.principalId`** | `<identidade>.properties.principalId` (ou `<app>.identity.principalId`) | Object ID do principal do Entra ID que recebe a permissão |
| **`properties.principalType`** | `'ServicePrincipal'` \| `'User'` \| `'Group'` | Use `'ServicePrincipal'` para Managed Identities e evite race conditions no Entra ID |

---

## 2. GUIDs de Roles Nativas: Data Plane vs. Control Plane

| Role Nativa | GUID da Role Definition | Plano | Uso Recomendado |
|---|---|---|---|
| **Storage Blob Data Reader** | `2a2b9908-6ea1-4ae2-8e65-a410df84e7d1` | Data Plane | Ler/listar blobs e containers via Entra ID |
| **Storage Blob Data Contributor** | `ba92f5b4-2d11-453d-a403-e96b0029c9fe` | Data Plane | Ler/gravar/apagar blobs e containers via Entra ID |
| **Storage Queue Data Contributor** | `974c5e8b-45b9-4653-ba55-5f855dd0fb88` | Data Plane | Enviar/ler mensagens no Azure Queue Storage |
| **Key Vault Secrets User** | `4633458b-17de-408a-b874-0445c86b69e6` | Data Plane | Ler valores de segredos em Key Vaults com RBAC |
| **Azure Service Bus Data Receiver** | `4f6d3b9b-027b-4f4c-9142-0e5a2a2247e0` | Data Plane | Receber/completar mensagens no Service Bus |
| **Contributor** *(evite em runtime)* | `b24988ac-6180-42a0-ab88-20f7382dd24c` | Control Plane | Gerencia/deleta recursos ARM; **não** concede leitura de blobs via Entra ID |

---

## 3. Padrão Bicep Pronto: Recurso `existing` + RBAC Escopado

Ao conectar uma User-Assigned Managed Identity a um serviço PaaS pré-existente (exemplo: consumidor de fila do Service Bus), use `existing` + `scope:` + `guid(...)`:

```bicep
param location string = resourceGroup().location
param serviceBusNamespaceName string

// 1. Referenciar um recurso já existente sem recriá-lo
resource serviceBus 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' existing = {
  name: serviceBusNamespaceName
}

// 2. Criar uma User-Assigned Managed Identity
resource consumerIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-orders-consumer'
  location: location
}

// 3. Role nativa: Azure Service Bus Data Receiver
var sbReceiverRoleId = '4f6d3b9b-027b-4f4c-9142-0e5a2a2247e0'

// 4. Role assignment idempotente e escopado no recurso
resource sbConsumerAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(serviceBus.id, consumerIdentity.id, sbReceiverRoleId)
  scope: serviceBus
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', sbReceiverRoleId)
    principalId: consumerIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}
```

---

## 4. Storage Sem Shared Keys e Armadilhas de Deploy

- **Desabilite chaves estáticas (`allowSharedKeyAccess: false`):** Exige 100% autenticação OAuth via Entra ID e bloqueia SAS assinados por chave da conta, mantendo **User Delegation SAS** via credenciais Entra ID.
- **Passe o ID do recurso alvo em `guid()`:** Passar `resourceGroup().id` quando `scope:` é um recurso filho causa `RoleAssignmentUpdateNotPermitted` ao ajustar escopos—alinhe sempre o argumento de `guid()` ao `scope:`.
- **Permissão necessária para deploy de RBAC:** O principal que executa `az deployment group create` precisa de `Owner`, `User Access Administrator` ou `Role Based Access Control Administrator` no escopo; `Contributor` sozinho não cria `roleAssignments`.
- **Pré-visualize antes de aplicar:** Execute `az deployment group what-if --resource-group <rg> --template-file main.bicep` para validar escopos e roles antes de alterar o Azure.
