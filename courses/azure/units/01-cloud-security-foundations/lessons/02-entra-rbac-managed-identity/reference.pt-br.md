# Guia de Referência: Entra ID, RBAC & Managed Identity

Referência oficial de identidade no Azure para autenticação sem segredos, Managed Identities, `DefaultAzureCredential` e RBAC de Control Plane vs. Data Plane.

---

## 1. System-Assigned vs. User-Assigned Managed Identity

| Dimensão | System-Assigned Managed Identity | User-Assigned Managed Identity (`Microsoft.ManagedIdentity/userAssignedIdentities`) |
|---|---|---|
| **Criação** | Habilitada no recurso host (`identity: { type: 'SystemAssigned' }`) | Recurso Azure autônomo criado de forma independente |
| **Ciclo de Vida** | Preso 1:1 ao host; removido quando o host é deletado | Ciclo de vida independente; sobrevive à recriação do compute |
| **Compartilhamento** | 1 identidade por 1 recurso (não pode ser compartilhada) | Pode ser anexada a **múltiplos** apps/workers com o mesmo RBAC |
| **Ordem no Bicep** | O host precisa existir antes; risco de dependência circular | RBAC pode ser atribuído **antes** dos recursos de compute existirem |
| **Propriedade Object ID** | `<recurso>.identity.principalId` | `<identidade>.properties.principalId` |

---

## 2. Roles Nativas de Control Plane vs. Data Plane

O Azure RBAC separa estritamente **gerenciar infraestrutura** (Control Plane) de **ler/gravar dados da aplicação** (Data Plane):

| Role Nativa | GUID da Role Definition | Plano | O Que Permite |
|---|---|---|---|
| **Owner** | `8e3af657-a8ff-443c-a75c-2fe8c4bcb635` | Control Plane | Gerenciamento completo no ARM + atribuição de RBAC |
| **Contributor** | `b24988ac-6180-42a0-ab88-20f7382dd24c` | Control Plane | Gerenciar/deletar recursos ARM; **não** atribui RBAC nem lê blobs via Entra ID |
| **Reader** | `acdd72a7-3385-48ef-bd42-f606fba81ae7` | Control Plane | Apenas leitura de metadados/propriedades no ARM |
| **Storage Blob Data Reader** | `2a2b9908-6ea1-4ae2-8e65-a410df84e7d1` | Data Plane | Ler e listar blobs/containers via Entra ID |
| **Storage Blob Data Contributor** | `ba92f5b4-2d11-453d-a403-e96b0029c9fe` | Data Plane | Ler, gravar e excluir blobs/containers via Entra ID |
| **Key Vault Secrets User** | `4633458b-17de-408a-b874-0445c86b69e6` | Data Plane | Ler valores de segredos no Key Vault via Entra ID |
| **Azure Service Bus Data Sender** | `69a216fc-b8fb-44d8-bc22-1f3c2cd27a39` | Data Plane | Enviar mensagens para filas e tópicos do Service Bus |

---

## 3. Snippets Prontos de CLI, Bicep & .NET

### Azure CLI: Criar User-Assigned Identity e Atribuir Role de Data Plane

```bash
# 1. Criar uma User-Assigned Managed Identity independente
PRINCIPAL_ID=$(az identity create \
  --name "id-orders-worker" \
  --resource-group "rg-orders-prod" \
  --query principalId -o tsv)

# 2. Atribuir role de Data Plane escopada a um Key Vault específico
az role assignment create \
  --assignee-object-id "$PRINCIPAL_ID" \
  --assignee-principal-type ServicePrincipal \
  --role "Key Vault Secrets User" \
  --scope "/subscriptions/$SUB_ID/resourceGroups/rg-orders-prod/providers/Microsoft.KeyVault/vaults/kv-orders-prod"
```

### Bicep: Anexar User-Assigned Identity ao Compute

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

### .NET (`Azure.Identity`): Inicialização de Client Sem Segredos

```csharp
// Com múltiplas User-Assigned MIs, informe ManagedIdentityClientId:
var options = new DefaultAzureCredentialOptions { ManagedIdentityClientId = clientId };
var credential = new DefaultAzureCredential(options);
var client = new BlobServiceClient(new Uri("https://stordersprod01.blob.core.windows.net"), credential);
```

---

## 4. Padrões de Segurança e Armadilhas de Produção

- **Sempre informe `principalType: 'ServicePrincipal'`:** No ARM/Bicep e na CLI (`--assignee-principal-type ServicePrincipal`), isso evita erros de replicação do Entra ID em identidades recém-criadas.
- **Tempo de propagação do RBAC:** Novas atribuições de data plane no Azure podem levar até **5 minutos** (eventualmente 10) para refletir nos caches de token.
- **Evite `Contributor` para apps em runtime:** `Contributor` permite até apagar o recurso e ainda devolve `403 AuthorizationPermissionMismatch` ao ler blobs via Entra ID.
- **Ambiguidade de User-Assigned MI:** Se o host possuir **múltiplas** User-Assigned Managed Identities, informe `ManagedIdentityClientId` (ou `AZURE_CLIENT_ID`) para o `DefaultAzureCredential` escolher a identidade correta.
