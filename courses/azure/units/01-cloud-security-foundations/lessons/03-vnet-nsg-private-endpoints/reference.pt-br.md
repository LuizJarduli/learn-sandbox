# Guia de Referência: VNet, Subnets, NSG & Private Endpoints

Referência oficial de redes no Azure para planejamento CIDR de subnets, avaliação de Network Security Groups (NSGs), Private Endpoints e Private DNS Zones (`privatelink.*`).

---

## 1. Tamanho CIDR de Subnets e Reserva de 5 IPs do Azure

O Azure reserva **5 endereços IP** em toda subnet (`.0` rede, `.1` gateway padrão, `.2`/`.3` DNS do Azure, último IP broadcast):

| Máscara CIDR | Total de IPs | IPs Utilizáveis (`total - 5`) | Uso Típico em Produção |
|---|---|---|---|
| **`/29`** | 8 | **3** | Tamanho mínimo no Azure (evite para apps) |
| **`/28`** | 16 | **11** | Subnet utilitária pequena (esgota rápido) |
| **`/27`** | 32 | **27** | **Private Endpoints (`pe-subnet`)**, serviços internos pequenos |
| **`/26`** | 64 | **59** | VNet Integration do App Service (`Microsoft.Web/serverFarms`) |
| **`/24`** | 256 | **251** | Tier padrão de backend/VMs |
| **`/23`** | 512 | **507** | **Container Apps Environment** (subnet delegada dedicada) |

> **Regra:** Subnets com recursos ativos **não** podem ser redimensionadas no local, e **subnets delegadas** (`Microsoft.App/environments`, `Microsoft.Web/serverFarms`) são exclusivas para um tipo de serviço.

---

## 2. Referência de Regras NSG (`Microsoft.Network/networkSecurityGroups`)

NSGs atuam como firewalls stateful Layer-4 em subnets ou NICs. As regras são avaliadas em **ordem crescente de `priority` (`100` -> `4096`)** e **param na primeira correspondência**.

| Propriedade | Valores Válidos / Notas | Regras Padrão Nativas |
|---|---|---|
| `priority` | `100` a `4096` (menor número vence primeiro) | `65000`: AllowVnetInBound, `65001`: AllowAzureLoadBalancerInBound |
| `direction` | `'Inbound'` \| `'Outbound'` | `65500`: DenyAllInBound / DenyAllOutBound |
| `access` | `'Allow'` \| `'Deny'` | Sobrescrita por qualquer regra customizada compatível de menor prioridade |
| `protocol` | `'Tcp'` \| `'Udp'` \| `'Icmp'` \| `'*'` | Stateful: tráfego de retorno de fluxos permitidos passa automaticamente |
| `sourceAddressPrefix` | CIDR, IP ou Service Tag (`'VirtualNetwork'`, `'Internet'`, `'Storage'`, `'*'`) | Aceita `sourceAddressPrefixes: [...]` para múltiplos CIDRs |

---

## 3. Private Endpoints & Private DNS Zones (`privatelink.*`)

Um **Private Endpoint** injeta uma NIC privada na sua VNet para que serviços PaaS desliguem o acesso público (`publicNetworkAccess: 'Disabled'`). Uma **Private DNS Zone** vinculada resolve o FQDN público para esse IP privado dentro da VNet:

| Serviço Azure PaaS | Sub-recurso (`groupIds`) | Private DNS Zone Obrigatória |
|---|---|---|
| **Storage Blob** | `['blob']` | `privatelink.blob.core.windows.net` |
| **Azure SQL Database** | `['sqlServer']` | `privatelink.database.windows.net` |
| **Key Vault** | `['vault']` | `privatelink.vaultcore.azure.net` |
| **Service Bus / Event Hubs** | `['namespace']` | `privatelink.servicebus.windows.net` |

```bicep
// Bicep: Private Endpoint + Private DNS Zone Group para Key Vault
resource keyVaultPe 'Microsoft.Network/privateEndpoints@2023-11-01' = {
  name: 'pe-kv-orders-prod'
  location: resourceGroup().location
  properties: {
    subnet: { id: peSubnet.id }
    privateLinkServiceConnections: [
      {
        name: 'kv-private-link'
        properties: {
          privateLinkServiceId: keyVault.id
          groupIds: [ 'vault' ]
        }
      }
    ]
  }
}

resource kvDnsZoneGroup 'Microsoft.Network/privateEndpoints/privateDnsZoneGroups@2023-11-01' = {
  parent: keyVaultPe
  name: 'default'
  properties: {
    privateDnsZoneConfigs: [
      {
        name: 'privatelink-vaultcore'
        properties: { privateDnsZoneId: kvPrivateDnsZone.id }
      }
    ]
  }
}
```

---

## 4. Padrões de Segurança e Armadilhas de Produção

- **Coloque regras `Allow` específicas em prioridades menores que `Deny` amplos:** Deixar `100: Deny` acima de `200: Allow` bloqueia o tráfego na regra `100` imediatamente.
- **Vincule Private DNS Zones a toda VNet consumidora:** Crie `Microsoft.Network/privateDnsZones/virtualNetworkLinks` com `registrationEnabled: false` para cada VNet hub/spoke.
- **Desative acesso público no PaaS após configurar o Private Endpoint:** Defina `publicNetworkAccess: 'Disabled'` no Storage/SQL/Key Vault para impedir bypass fora da VNet.
- **NSGs em subnets de Private Endpoint:** Por padrão, NSGs não filtram tráfego de Private Endpoints, a menos que `privateEndpointNetworkPolicies: 'Enabled'` esteja habilitado na subnet.
