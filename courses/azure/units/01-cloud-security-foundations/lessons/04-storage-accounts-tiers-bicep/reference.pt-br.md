# Guia de Referência: Azure Storage Accounts, Redundância & Propriedades de Segurança

Referência oficial de `Microsoft.Storage/storageAccounts@2023-05-01` para SKUs de redundância, tipos de conta, hardening de transporte/acesso e containers filhos em Bicep.

---

## 1. SKUs de Redundância (`sku.name`)

Toda Storage Account armazena múltiplas cópias síncronas/assíncronas definidas por `sku.name`:

| SKU (`sku.name`) | Cópias & Posicionamento | Sobrevive à Falha De | Leitura no Secundário | Uso Típico |
|---|---|---|---|---|
| **`Standard_LRS`** | 3 cópias síncronas em **1 datacenter** | Disco / rack | N/A | Dev/teste, artefatos efêmeros |
| **`Standard_ZRS`** | 3 cópias síncronas em **3 Availability Zones** | Uma Availability Zone inteira | N/A | Workloads de produção com HA zonal |
| **`Standard_GRS`** | LRS no primário + cópia assíncrona na região par | Região Azure inteira | Não (apenas após failover) | DR regional e backups de compliance |
| **`Standard_RAGRS`** | Igual a `GRS` com endpoint de leitura secundário | Região Azure inteira | **Sim** (endpoint `-secondary`) | Apps de leitura que toleram lag assíncrono |
| **`Standard_GZRS`** | ZRS no primário + cópia assíncrona na região par | Zona **e** região inteira | Não (apenas após failover) | Dados regulados de missão crítica |
| **`Premium_LRS` / `Premium_ZRS`** | Storage em SSD (`BlockBlobStorage`/`FileStorage`) | Rack (`LRS`) / Zona (`ZRS`) | N/A | Workloads de baixíssima latência/IOPS |

---

## 2. Tipo (`kind`) e Regras de Nomenclatura

| Propriedade | Valores Aceitos / Regras | Notas |
|---|---|---|
| **`name`** | **3–24 chars**, apenas letras minúsculas e dígitos (`^[a-z0-9]{3,24}$`) | Globalmente único em todo o Azure; **proibido hífen (`-`)** |
| **`kind`** | `'StorageV2'` (padrão recomendado), `'BlockBlobStorage'`, `'FileStorage'` | `StorageV2` suporta Blobs, Files, Queues, Tables e access tiers |
| **`accessTier`** | `'Hot'` \| `'Cool'` \| `'Cold'` | Aplica-se a blobs em `StorageV2` (Hot = frequente, Cool >= 30 dias) |

---

## 3. Propriedades de Segurança e Transporte (`properties`)

| Propriedade | Padrão Seguro | Efeito no Azure Resource Manager / Data Plane |
|---|---|---|
| **`minimumTlsVersion`** | `'TLS1_2'` | Rejeita handshakes `TLS 1.0` e `TLS 1.1` (válidos: `'TLS1_0'`, `'TLS1_1'`, `'TLS1_2'`) |
| **`supportsHttpsTrafficOnly`** | `true` | Bloqueia requisições `http://` sem criptografia; exige HTTPS |
| **`allowBlobPublicAccess`** | `false` | Chave geral da conta que bloqueia leitura anônima de containers/blobs |
| **`allowSharedKeyAccess`** | `false` | Desativa Shared Keys e SAS por chave; exige RBAC via Entra ID |
| **`defaultToOAuthAuthentication`** | `true` | Define Entra ID como padrão no Portal/ferramentas em vez de chaves da conta |
| **`publicNetworkAccess`** | `'Disabled'` | Bloqueia todo acesso pela internet pública (use com Private Endpoints) |
| **`networkAcls.defaultAction`** | `'Deny'` | Nega acesso público por padrão salvo regras explícitas de VNet/IP |

---

## 4. Exemplo Bicep Pronto (Arquivo de Auditoria Parametrizado + Container)

```bicep
param location string = resourceGroup().location

@allowed([
  'Standard_LRS'
  'Standard_ZRS'
  'Standard_GRS'
  'Standard_GZRS'
])
param replicationSku string = 'Standard_GZRS'

var archiveName = 'staudit${uniqueString(resourceGroup().id)}'

resource auditArchive 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: take(toLower(archiveName), 24)
  location: location
  kind: 'StorageV2'
  sku: {
    name: replicationSku
  }
  properties: {
    accessTier: 'Cool'
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowBlobPublicAccess: false
    defaultToOAuthAuthentication: true
  }
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: auditArchive
  name: 'default'
}

resource auditLogsContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: 'audit-logs'
  properties: {
    publicAccess: 'None'
  }
}
```

---

## 5. Padrões de Segurança e Armadilhas de Produção

- **`allowBlobPublicAccess: false` na conta vence configurações do container:** Mesmo se alguém criar um container com `publicAccess: 'Blob'`, o Azure bloqueia acesso anônimo quando a conta está com `false`.
- **Mudar de `LRS` para `ZRS` depois exige cuidado:** Enquanto `LRS` <-> `GRS` converte online, migrar de `LRS` para `ZRS` pode exigir solicitação de live migration ou recriação em algumas regiões—escolha `ZRS` desde o início em produção.
- **Evite `TLS1_0` / `TLS1_1`:** Versões legadas de TLS estão obsoletas no Azure Storage e reprovam em auditorias de compliance.
