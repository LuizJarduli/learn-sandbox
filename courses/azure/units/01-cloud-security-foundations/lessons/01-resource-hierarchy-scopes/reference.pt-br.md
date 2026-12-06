# Guia de Referência: Management Groups, Subscriptions & Resource Groups

Referência oficial do Azure Resource Manager (ARM) para hierarquia de escopos, herança de políticas e Resource Locks.

---

## 1. Hierarquia de Quatro Níveis de Escopo no ARM

Toda governança no Azure—**Azure Policy**, **RBAC** e **Resource Locks**—herda estritamente de cima para baixo:

```text
Tenant Root Group (/)
└── Management Group        /providers/Microsoft.Management/managementGroups/<mg-id>
    └── Subscription        /subscriptions/<subscription-id>
        └── Resource Group  /subscriptions/<sub-id>/resourceGroups/<rg-name>
            └── Resource    /subscriptions/<sub-id>/resourceGroups/<rg-name>/providers/<provider>/<type>/<name>
```

| Nível de Escopo | Propósito e Fronteira | Artefatos Típicos de Governança | Limites Principais |
|---|---|---|---|
| **Management Group** | Hierarquia corporativa acima das Subscriptions | Iniciativas de **Azure Policy**, RBAC `Reader` de auditoria | Até **6 níveis** de profundidade (fora o Root); 10.000 MGs por tenant |
| **Subscription** | Faturamento, limites de API, cotas e parede de blast radius | Isolamento de ambiente (`prod` vs `nonprod`), alertas de budget | Fronteira rígida de cotas e cobrança de VNet peering |
| **Resource Group** | Container para recursos com **ciclo de vida acoplado** | Pilha de uma aplicação (`API` + `App Insights` + `Storage` dedicado) | Deletar o RG **apaga permanentemente** todos os recursos filhos |
| **Resource** | Instância individual de serviço PaaS/IaaS | RBAC de data plane (`Storage Blob Data Reader`), locks pontuais | Herda todas as policies, RBAC e locks dos pais |

### Checklist de Posicionamento em Resource Groups
- **Mesmo RG:** Recursos criados, atualizados e aposentados juntos (ex.: uma API de Pedidos + seu Key Vault dedicado).
- **RG Separado:** Infraestrutura compartilhada de plataforma (Hub VNet, workspace central de Log Analytics, container registry compartilhado).

---

## 2. Comandos de Escopo e Azure Policy (CLI & Bicep)

Atribua guardrails de compliance no escopo de **Management Group** para que Subscriptions atuais e futuras herdem automaticamente:

```bash
# 1. Criar hierarquia de Management Groups
az account management-group create --name "mg-platform" --display-name "Platform"
az account management-group create --name "mg-prod" --parent "mg-platform"

# 2. Atribuir uma Azure Policy nativa no escopo do Management Group
az policy assignment create \
  --name "allowed-locations-policy" \
  --display-name "Restrict Allowed Locations" \
  --scope "/providers/Microsoft.Management/managementGroups/mg-platform" \
  --policy "e56962a6-4747-49cd-b67b-bf8b01975c4c" \
  --params '{"listOfAllowedLocations":{"value":["eastus2","brazilsouth"]}}'
```

```bicep
// Bicep: declare targetScope quando o deploy não for em Resource Group
targetScope = 'managementGroup'

resource policyAssignment 'Microsoft.Authorization/policyAssignments@2023-04-01' = {
  name: 'deny-public-blob-access'
  properties: {
    displayName: 'Storage accounts should disallow public blob access'
    policyDefinitionId: '/providers/Microsoft.Authorization/policyDefinitions/4fa4b6c0-31ca-4c0d-b10d-24b96f62a751'
  }
}
```

---

## 3. Resource Locks (`Microsoft.Authorization/locks`)

Locks bloqueiam operações destrutivas para **todos** os usuários—inclusive `Owner`—até que um administrador autorizado (`Owner` ou `User Access Administrator`) remova o lock.

| Nível do Lock (`properties.level`) | `GET` (Leitura) | `PUT`/`PATCH` (Atualizar / Escalar) | `POST` Control Plane (`listKeys`, `restart`) | `DELETE` |
|---|---|---|---|---|
| **`CanNotDelete`** | Permitido | Permitido | Permitido | **Bloqueado** |
| **`ReadOnly`** | Permitido | **Bloqueado** | **Bloqueado** (quebra `listKeys`, escala, app settings) | **Bloqueado** |

```bash
# Lock seguro de proteção contra exclusão em produção via Azure CLI
az lock create \
  --name "lock-prevent-delete" \
  --lock-type CanNotDelete \
  --resource-group "rg-payments-prod" \
  --notes "Protege recursos críticos de produção contra exclusão acidental."
```

```bicep
// Bicep: anexar um lock CanNotDelete no deploy do Resource Group
resource rgDeleteLock 'Microsoft.Authorization/locks@2020-05-01' = {
  name: 'prevent-rg-deletion'
  properties: {
    level: 'CanNotDelete'
    notes: 'Bloqueia exclusão acidental do RG permitindo escala e deploys.'
  }
}
```

---

## 4. Padrões de Segurança e Armadilhas de Produção

- **Nunca aplique `ReadOnly` em workloads ativos:** `ReadOnly` rejeita ações `POST` no ARM como `listKeys` de Storage, `restart` de App Service, troca de deployment slots e autoscale. Reserve `ReadOnly` para Resource Groups imutáveis de arquivo/compliance.
- **Locks herdam para baixo:** Colocar um lock em um Resource Group bloqueia todos os recursos internos—inclusive os criados depois.
- **Sem deny explícito no RBAC padrão:** O RBAC do Azure é aditivo; para restringir ações globalmente até para `Owner`, use **Azure Policy (`Deny`)** ou **Resource Locks**, nunca apenas RBAC.
