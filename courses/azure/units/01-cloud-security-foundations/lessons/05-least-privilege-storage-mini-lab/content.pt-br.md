# Mini-Lab: Storage de Menor Privilégio + Managed Identity em Bicep

## 1. Por Que Isso Importa em um Time Real

Mesmo exigindo TLS 1.2 e bloqueando blobs públicos, deixar **Shared Keys da Storage Account** ligadas (`allowSharedKeyAccess: true`) mantém uma porta dos fundos aberta: qualquer pessoa com permissão de `listKeys` contorna completamente o RBAC do Entra ID e lê ou apaga todos os blobs usando uma chave estática. Times reais de segurança combinam **três camadas em Bicep** — desabilitar Shared Keys, declarar uma **User-Assigned Managed Identity** e anexar um **`roleAssignment` de data plane escopado no recurso** — garantindo zero segredos estáticos e acesso estritamente somente leitura a uma única Storage Account.

---

## 2. Conceitos e Arquitetura na Prática

### Como os Três Recursos Bicep Se Conectam

```text
+-------------------------------------------------------+
| appIdentity                                           |
| Microsoft.ManagedIdentity/userAssignedIdentities      |
| expõe -> appIdentity.properties.principalId           |
+---------------------------+---------------------------+
                            |
                            | principalId + principalType: 'ServicePrincipal'
                            v
+-------------------------------------------------------+
| storageReaderAssignment                               |
| Microsoft.Authorization/roleAssignments@2022-04-01    |
|  - scope: storage   (restrito APENAS a este Storage!) |
|  - name:  guid(storage.id, appIdentity.id, roleId)    |
|  - role:  Storage Blob Data Reader                    |
|           (2a2b9908-6ea1-4ae2-8e65-a410df84e7d1)      |
+---------------------------+---------------------------+
                            |
                            | Concede APENAS leitura de blobs no data plane
                            v
+-------------------------------------------------------+
| storage (stsecurearchive01)                           |
|  - Standard_ZRS | TLS1_2 | Só HTTPS | Sem blob público|
|  - allowSharedKeyAccess: false  <-- Chaves estáticas  |
|                                     DESLIGADAS!       |
+-------------------------------------------------------+
```

### Novos Recursos de Bicep para Templates RBAC

Construindo sobre `param`, `var` e `resource` das lições `03b` e `04`, templates RBAC de produção introduzem cinco recursos essenciais do Bicep:

1. **`allowSharedKeyAccess: false`**: Desativa chaves estáticas da Storage Account e tokens SAS assinados por chave, forçando **autenticação 100% via Entra ID**.
2. **`scope: storage` (Extension Resources)**: Sem `scope:`, um `roleAssignment` é aplicado no **Resource Group inteiro**! Adicionar `scope: storage` restringe a permissão apenas àquela Storage Account.
3. **`guid(storage.id, appIdentity.id, roleId)`**: O Azure exige que o `name` de todo `roleAssignment` seja um GUID. `guid(...)` gera um UUID determinístico a partir do escopo + identidade + role para que reexecutar o Bicep seja idempotente em vez de falhar com `RoleAssignmentExists`.
4. **`subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleId)`**: Monta o Resource ID completo no ARM para o GUID de uma role nativa do Azure.
5. **`principalType: 'ServicePrincipal'`**: Informa explicitamente ao ARM que o `principalId` pertence a uma Managed Identity / Service Principal, evitando race conditions de replicação no Entra ID em deploys novos.

### Padrão Bônus de Produção: A Palavra-Chave `existing`

Quando seu módulo Bicep precisa anexar RBAC a uma Storage Account ou role nativa **já criada em outro lugar**, use **`existing`** para referenciá-la sem recriar o recurso:

```bicep
// Referencia uma Storage Account ou Role Definition já existente:
resource existingStorage 'Microsoft.Storage/storageAccounts@2023-05-01' existing = {
  name: 'stsharedprod01'
}

resource blobReaderRole 'Microsoft.Authorization/roleDefinitions@2022-04-01' existing = {
  scope: subscription()
  name: '2a2b9908-6ea1-4ae2-8e65-a410df84e7d1' // Storage Blob Data Reader
}
```

### GUIDs de Roles Nativas para Lembrar

| Role Nativa | GUID da Role Definition | Plano e Veredito para Leitura de Blobs |
|---|---|---|
| **Contributor** | `b24988ac-6180-42a0-ab88-20f7382dd24c` | Control Plane — **Errado!** Pode apagar infra e não lê blobs via Entra ID |
| **Storage Blob Data Reader** | `2a2b9908-6ea1-4ae2-8e65-a410df84e7d1` | Data Plane — **Correto!** Leitura de blobs apenas, zero poder de gestão |

---

## 3. Alerta de Sênior (Pegadinha de Produção)

> **Esquecer `scope:` Concede Permissão Silenciosamente no Resource Group Inteiro**
> Omitir `scope: storage` em um `roleAssignment` **não** gera erro de compilação no Bicep — o Azure simplesmente aplica a permissão no **Resource Group inteiro**! Sempre declare `scope:` explicitamente e use `storage.id` dentro do `guid()`.
>
> ```bicep
> // ❌ Evite: Contributor no RG inteiro + Shared Keys ainda habilitadas
> resource badAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
>   name: guid(resourceGroup().id, appIdentity.id, contributorRoleId)
>   properties: {
>     roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', contributorRoleId)
>     principalId: appIdentity.properties.principalId
>     principalType: 'ServicePrincipal'
>   }
> }
>
> // ✅ Prefira: Storage Blob Data Reader escopado no storage + allowSharedKeyAccess: false
> resource storageReaderAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
>   name: guid(storage.id, appIdentity.id, blobDataReaderRoleId)
>   scope: storage
>   properties: {
>     roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', blobDataReaderRoleId)
>     principalId: appIdentity.properties.principalId
>     principalType: 'ServicePrincipal'
>   }
> }
> ```

---

## 4. Tour Guiado pelo Código Inicial (`main.bicep`)

Observe `main.bicep` no editor à direita — ele já declara `appIdentity` (`Microsoft.ManagedIdentity/userAssignedIdentities`), `storage` (`stsecurearchive01`) e `storageReaderAssignment`, mas contém **3 bugs de segurança intencionais**:
1. `storage.properties.allowSharedKeyAccess` ainda está `true`, deixando chaves estáticas habilitadas.
2. `contributorRoleId` atribui **Contributor** (`b24988ac-6180-42a0-ab88-20f7382dd24c`) em vez de **Storage Blob Data Reader** (`2a2b9908-6ea1-4ae2-8e65-a410df84e7d1`).
3. `storageReaderAssignment` omite `scope: storage` e passa `resourceGroup().id` no `guid(...)` em vez de `storage.id`.

---

## 5. Sua Missão Guiada (`main.bicep`)

Corrija os três bugs de segurança em `main.bicep` para passar no `az bicep build` offline + 5 asserções de segurança:

1. No recurso `storage`, troque `allowSharedKeyAccess: true` para **`allowSharedKeyAccess: false`**.
2. Substitua `var contributorRoleId = 'b24988ac-6180-42a0-ab88-20f7382dd24c'` completamente por **`var blobDataReaderRoleId = '2a2b9908-6ea1-4ae2-8e65-a410df84e7d1'`** (remova totalmente o GUID antigo de Contributor do arquivo!).
3. Em `storageReaderAssignment`, adicione **`scope: storage`**, atualize `name` para **`guid(storage.id, appIdentity.id, blobDataReaderRoleId)`** e passe `blobDataReaderRoleId` para `subscriptionResourceId(...)`.
4. Mantenha `principalId: appIdentity.properties.principalId` e `principalType: 'ServicePrincipal'`.
5. Clique em **Executar Checagens Bicep** para validar seu template Bicep de menor privilégio!
