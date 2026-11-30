# VNet, Subnets, NSG & Private Endpoints

## 1. Por Que Isso Importa em um Time Real

Por padrão, serviços PaaS do Azure como **Azure SQL Database** e **Storage Accounts** expõem endpoints públicos acessíveis da internet — ou seja, uma credencial vazada ou regra de firewall errada pode expor dados da empresa para o mundo inteiro. Times reais de produção isolam workloads dentro de uma **Virtual Network (VNet)** segmentada, aplicam regras rígidas de **NSG (Network Security Group)** e conectam **Private Endpoints** com **Private DNS Zones** para que o tráfego de banco e storage nunca passe pela internet pública.

---

## 2. Conceitos e Arquitetura na Prática

### Caminho Completo do Tráfego Privado

Veja como um Container App acessa um Azure SQL Database ou uma Storage Account bloqueada trafegando apenas pelo backbone privado do Azure:

```text
VNet: vnet-orders-prod (10.0.0.0/16)
+---------------------------------------------------------------------------------+
|                                                                                 |
|  app-subnet (10.0.0.0/23 - delegada)       pe-subnet (10.0.2.0/27)              |
|  +-----------------------------+           +-------------------------------+    |
|  | Container App Environment   | --HTTPS-> | NIC do Private Endpoint       |    |
|  | (resolve via Private DNS)   |   [NSG]   | IP Privado: 10.0.2.4          |    |
|  +--------------+--------------+           +---------------+---------------+    |
|                 |                                          |                    |
+-----------------|------------------------------------------|--------------------+
                  | 1. Consulta DNS:                         | 2. Backbone Private Link
                  v    storders.blob.core.windows.net        v    (sem internet)
+------------------------------------+      +-------------------------------------+
| Private DNS Zone (vinculada à VNet)|      | Azure Storage / Azure SQL           |
| privatelink.blob.core.windows.net  |      | publicNetworkAccess: Disabled       |
| -> Registro A: 10.0.2.4            |      | (rejeita todo tráfego público)      |
+------------------------------------+      +-------------------------------------+
```

### 1. Subnets, Dimensionamento CIDR e a Regra dos 5 IPs

Subnets dividem o espaço CIDR da sua VNet (ex.: `10.0.0.0/16`) em camadas isoladas (`app-subnet`, `data-subnet`, `pe-subnet`). Três regras de produção evitam dores de cabeça futuras:

- **O Azure sempre reserva 5 IPs em cada subnet** (os 4 primeiros e o último: rede, gateway, dois IPs do Azure DNS e broadcast). Uma `/28` tem 16 IPs no total -> apenas **11 IPs utilizáveis**!
- **Subnet Delegation Exclusiva:** Serviços como **Container Apps Environments** (frequentemente exigindo `/23` ou `/27`) e **App Service VNet Integration** exigem uma subnet dedicada e delegada — você não pode misturá-los com Private Endpoints ou VMs na mesma subnet.
- **Sem Redimensionamento Online:** Quando uma subnet já está ocupada por recursos, você não consegue aumentar a máscara CIDR sem recriar ou migrar esses recursos, gerando downtime. Sempre planeje com folga (`/27` para Private Endpoints, `/23` para Container Apps).

### 2. Como o NSG (Network Security Group) Avalia Regras

Um **NSG** é um firewall stateful de Camada 4 anexado a uma Subnet ou NIC. Sua regra de avaliação é simples — e uma armadilha clássica de incidente:

- Cada regra tem uma **`Priority`** entre `100` e `4096`.
- O Azure avalia as regras em **ordem crescente** (`100` antes de `200`, `200` antes de `300`).
- A avaliação **para imediatamente na primeira regra compatível**. Uma regra `Allow` na prioridade `200` **nem chega a ser avaliada** se houver um `Deny` compatível na prioridade `100`.
- **Service Tags** nativas como `VirtualNetwork`, `Internet` e `Storage` permitem escrever regras limpas sem chumbá-las em faixas de IP fixas.

### 3. Private Endpoints + Private DNS Zones (`privatelink.*`)

Um **Private Endpoint** projeta um serviço PaaS (Azure SQL, Storage, Key Vault, Service Bus) como uma placa de rede privada (NIC) com IP privado dentro da sua VNet, permitindo configurar `publicNetworkAccess: 'Disabled'` com segurança no recurso PaaS.

Porém, só o Private Endpoint não basta: sua aplicação continua chamando `storders.blob.core.windows.net`. Uma **Private DNS Zone** vinculada à VNet (`privatelink.blob.core.windows.net` ou `privatelink.database.windows.net`) sobrescreve a resolução DNS interna para que o hostname aponte para `10.0.2.4` em vez do IP público.

```bicep
// Exemplo: travando a Storage Account apenas para tráfego privado em Bicep
resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stordersprod01'
  location: location
  kind: 'StorageV2'
  sku: { name: 'Standard_ZRS' }
  properties: {
    publicNetworkAccess: 'Disabled' // Tráfego DEVE entrar via Private Endpoint
  }
}
```

---

## 3. Alerta de Sênior (Pegadinha de Produção)

> **Colocar um `Deny` Amplo Antes de um `Allow` Específico no NSG**
> NSGs **não** combinam regras nem fazem `Allow` vencer `Deny`. Se você colocar um `Deny` amplo na prioridade `100` e um `Allow` específico na `200`, o tráfego será bloqueado na `100` sempre.
>
> ```text
> ❌ Evite (bloqueia HTTPS da VirtualNetwork porque a regra 100 casa primeiro e para!):
>   Priority 100 | Deny  | TCP 443 | Source: Any
>   Priority 200 | Allow | TCP 443 | Source: VirtualNetwork
>
> ✅ Prefira (Allow específico com número menor, Deny mais amplo depois):
>   Priority 100 | Allow | TCP 443 | Source: VirtualNetwork
>   Priority 200 | Deny  | TCP 443 | Source: Any
> ```

---

## 4. Tour Guiado pelos Cenários de Rede

À direita, você vai diagnosticar **3 cenários de rede em nuvem** baseados em revisões reais de arquitetura:
1. **Acesso Privado a PaaS sob Compliance:** Conectar um Container App dentro da VNet ao Azure SQL e Storage quando acesso pela internet pública é proibido.
2. **Conflito de Prioridade no NSG:** Prever o que acontece com tráfego HTTPS quando a regra `100: Deny` está acima da regra `200: Allow`.
3. **Segmentação de Subnets e CIDR:** Explicar por que subnets dedicadas e com folga evitam bloqueios futuros em vez de colocar tudo em uma `/28`.

---

## 5. Sua Missão Guiada

Resolva os três cenários passo a passo:

1. Na **Pergunta 1**, combine `publicNetworkAccess: Disabled` com os dois componentes obrigatórios para roteamento privado por hostname (**Private Endpoints** + **Private DNS Zones**).
2. Na **Pergunta 2**, siga a avaliação do NSG estritamente do menor número de prioridade para o maior e pare na primeira correspondência.
3. Na **Pergunta 3**, junte as restrições de **5 IPs reservados**, **subnet delegation exclusiva** e **downtime ao redimensionar**.
4. Envie suas respostas e confira as explicações — na sequência, vamos colocar infraestrutura como código com **Bicep**!
