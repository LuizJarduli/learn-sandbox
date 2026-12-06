# Reference Sheet: Entra ID, RBAC & Managed Identity

Official Azure identity reference for secretless authentication, Managed Identities, `DefaultAzureCredential`, and Control Plane vs. Data Plane RBAC.

---

## 1. System-Assigned vs. User-Assigned Managed Identity

| Dimension | System-Assigned Managed Identity | User-Assigned Managed Identity (`Microsoft.ManagedIdentity/userAssignedIdentities`) |
|---|---|---|
| **Creation** | Enabled on a host resource (`identity: { type: 'SystemAssigned' }`) | Standalone Azure resource created independently |
| **Lifecycle** | Bound 1:1 to host; deleted when host is deleted | Independent lifecycle; survives host rebuilds |
| **Sharing** | 1 identity per 1 resource (cannot be shared) | Attachable to **multiple** apps/workers sharing the same RBAC |
| **Bicep RBAC Order** | Host must exist first; risks circular references | Assign RBAC **before** deploying compute resources |
| **Object ID Property** | `<resource>.identity.principalId` | `<identity>.properties.principalId` |

---

## 2. Control Plane vs. Data Plane Built-In Roles

Azure RBAC enforces a strict separation between **managing infrastructure** (Control Plane) and **accessing application data** (Data Plane):

| Built-In Role | Role Definition GUID | Plane | What It Permits |
|---|---|---|---|
| **Owner** | `8e3af657-a8ff-443c-a75c-2fe8c4bcb635` | Control Plane | Full ARM resource management + RBAC assignment |
| **Contributor** | `b24988ac-6180-42a0-ab88-20f7382dd24c` | Control Plane | Manage/delete ARM resources; **cannot** assign RBAC or read Entra blobs |
| **Reader** | `acdd72a7-3385-48ef-bd42-f606fba81ae7` | Control Plane | Read ARM resource metadata/properties only |
| **Storage Blob Data Reader** | `2a2b9908-6ea1-4ae2-8e65-a410df84e7d1` | Data Plane | Read and list blobs/containers via Entra ID |
| **Storage Blob Data Contributor** | `ba92f5b4-2d11-453d-a403-e96b0029c9fe` | Data Plane | Read, write, and delete blobs/containers via Entra ID |
| **Key Vault Secrets User** | `4633458b-17de-408a-b874-0445c86b69e6` | Data Plane | Read secret values from Key Vault via Entra ID |
| **Azure Service Bus Data Sender** | `69a216fc-b8fb-44d8-bc22-1f3c2cd27a39` | Data Plane | Send messages to Service Bus queues and topics |

---

## 3. Copy-Pasteable CLI, Bicep & .NET Snippets

### Azure CLI: Create User-Assigned Identity & Grant Least-Privilege Data Role

```bash
# 1. Create a standalone User-Assigned Managed Identity
PRINCIPAL_ID=$(az identity create \
  --name "id-orders-worker" \
  --resource-group "rg-orders-prod" \
  --query principalId -o tsv)

# 2. Assign a Data-Plane role scoped to a specific Key Vault
az role assignment create \
  --assignee-object-id "$PRINCIPAL_ID" \
  --assignee-principal-type ServicePrincipal \
  --role "Key Vault Secrets User" \
  --scope "/subscriptions/$SUB_ID/resourceGroups/rg-orders-prod/providers/Microsoft.KeyVault/vaults/kv-orders-prod"
```

### Bicep: Attach User-Assigned Identity to Compute

```bicep
resource workerIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-orders-worker'
  location: resourceGroup().location
}

resource app 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-orders-worker'
  location: resourceGroup().location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${workerIdentity.id}': {}
    }
  }
  properties: { /* managedEnvironmentId, configuration, template */ }
}
```

### .NET (`Azure.Identity`): Secretless Client Initialization

```csharp
// For User-Assigned MI in multi-identity environments, pass ManagedIdentityClientId:
var options = new DefaultAzureCredentialOptions { ManagedIdentityClientId = clientId };
var credential = new DefaultAzureCredential(options);
var client = new BlobServiceClient(new Uri("https://stordersprod01.blob.core.windows.net"), credential);
```

---

## 4. Security Defaults & Production Gotchas

- **Always set `principalType: 'ServicePrincipal'`:** In ARM/Bicep and CLI (`--assignee-principal-type ServicePrincipal`), this avoids Entra ID replication race errors on newly created identities.
- **Data-plane RBAC propagation delay:** Newly assigned Azure RBAC permissions can take up to **5 minutes** (occasionally 10) to propagate to token caches.
- **Avoid `Contributor` for runtime apps:** `Contributor` grants permission to delete the resource itself and still returns `403 AuthorizationPermissionMismatch` on Entra ID blob reads.
- **User-Assigned MI ambiguity:** If a host has **multiple** User-Assigned Managed Identities, you must specify `ManagedIdentityClientId` (or `AZURE_CLIENT_ID`) so `DefaultAzureCredential` picks the right identity.
