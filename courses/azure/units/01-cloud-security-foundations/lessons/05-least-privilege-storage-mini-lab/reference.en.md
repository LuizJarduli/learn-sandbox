# Reference Sheet: Least-Privilege RBAC & Managed Identity in Bicep

Official Bicep reference for `Microsoft.Authorization/roleAssignments@2022-04-01`, `Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31`, `existing` resources, and zero-Shared-Key Storage authentication.

---

## 1. Extension Resource: `Microsoft.Authorization/roleAssignments@2022-04-01`

A `roleAssignment` is an **extension resource** that attaches to whatever resource is named in `scope:`.

| Property | Required Value / Expression | Why It Matters |
|---|---|---|
| **`name`** | `guid(targetResource.id, identity.id, roleId)` | Must be a valid UUID; deterministic `guid(...)` ensures idempotent re-deployments |
| **`scope`** | `<resourceSymbolicName>` (e.g., `keyVault`, `storage`) | **Omitting `scope:` deploys to the entire Resource Group!** |
| **`properties.roleDefinitionId`** | `subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleId)` | Expands a built-in role GUID into its full ARM resource ID |
| **`properties.principalId`** | `<identity>.properties.principalId` (or `<app>.identity.principalId`) | Object ID of the Entra ID principal receiving permissions |
| **`properties.principalType`** | `'ServicePrincipal'` \| `'User'` \| `'Group'` | Set `'ServicePrincipal'` for Managed Identities to avoid Entra replication race errors |

---

## 2. Built-In Data-Plane vs. Control-Plane Role GUIDs

| Built-In Role | Role Definition GUID | Plane | Intended Use |
|---|---|---|---|
| **Storage Blob Data Reader** | `2a2b9908-6ea1-4ae2-8e65-a410df84e7d1` | Data Plane | Read/list blobs & containers via Entra ID |
| **Storage Blob Data Contributor** | `ba92f5b4-2d11-453d-a403-e96b0029c9fe` | Data Plane | Read/write/delete blobs & containers via Entra ID |
| **Storage Queue Data Contributor** | `974c5e8b-45b9-4653-ba55-5f855dd0fb88` | Data Plane | Enqueue/dequeue messages in Azure Queue Storage |
| **Key Vault Secrets User** | `4633458b-17de-408a-b874-0445c86b69e6` | Data Plane | Read secret values in RBAC-enabled Key Vaults |
| **Azure Service Bus Data Receiver** | `4f6d3b9b-027b-4f4c-9142-0e5a2a2247e0` | Data Plane | Receive/complete messages from Service Bus |
| **Contributor** *(avoid for app runtime)* | `b24988ac-6180-42a0-ab88-20f7382dd24c` | Control Plane | Manages/deletes ARM resources; does **not** grant Entra blob reads |

---

## 3. Copy-Pasteable Bicep Pattern: `existing` Resource + Scoped RBAC

When wiring a User-Assigned Managed Identity to a pre-existing PaaS service (example: Service Bus queue consumer), use `existing` + `scope:` + `guid(...)`:

```bicep
param location string = resourceGroup().location
param serviceBusNamespaceName string

// 1. Reference an existing resource without re-creating it
resource serviceBus 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' existing = {
  name: serviceBusNamespaceName
}

// 2. Create a User-Assigned Managed Identity
resource consumerIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-orders-consumer'
  location: location
}

// 3. Built-in role: Azure Service Bus Data Receiver
var sbReceiverRoleId = '4f6d3b9b-027b-4f4c-9142-0e5a2a2247e0'

// 4. Resource-scoped, idempotent RBAC assignment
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

## 4. Zero-Shared-Key Storage & Deployment Gotchas

- **Disable static account keys (`allowSharedKeyAccess: false`):** Forces 100% Entra ID OAuth authentication and blocks account-key SAS tokens, while still permitting **User Delegation SAS** signed with Entra ID credentials.
- **Seed `guid()` with the target resource ID:** Seeding `guid(resourceGroup().id, ...)` when `scope:` is a child resource causes `RoleAssignmentUpdateNotPermitted` if you move scopes later—always match the `guid()` scope argument to `scope:`.
- **RBAC deployment permission requirement:** The principal running `az deployment group create` needs `Owner` or `User Access Administrator` (or `Role Based Access Control Administrator`) at the target scope; `Contributor` alone cannot create `roleAssignments`.
- **Preview before applying:** Run `az deployment group what-if --resource-group <rg> --template-file main.bicep` to verify scope and role changes before mutating Azure.
