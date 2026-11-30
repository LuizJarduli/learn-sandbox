# Storage Accounts, Redundância & Bicep Básico

## 1. Por Que Isso Importa em um Time Real

Storage Accounts mal configuradas estão no topo das auditorias reais de segurança na nuvem: containers públicos anônimos vazam arquivos de clientes, `TLS1_0` legado ou HTTP puro expõem dados em trânsito, e o `LRS` barato em um único datacenter sai do ar quando uma única Zona de Disponibilidade (AZ) do Azure sofre queda de energia ou refrigeração. Agora que você domina os quatro blocos do Bicep (`param`, `var`, `resource`, `output`) da lição anterior, vamos usar Bicep para codificar **redundância** e **endurecimento de transporte/acesso** diretamente no bloco `properties`.

---

## 2. Conceitos e Arquitetura na Prática

### Escolhendo a Redundância Certa (`sku.name`)

Todo recurso `Microsoft.Storage/storageAccounts` exige um `sku.name` que define **quantas cópias** dos seus dados o Azure mantém e **qual raio de impacto** o serviço aguenta sem cair:

```text
Standard_LRS  (3 cópias, 1 datacenter)                 -> Sobrevive falha de disco/rack
Standard_ZRS  (3 cópias entre AZ1, AZ2 e AZ3)          -> Sobrevive queda de um datacenter/AZ inteiro
Standard_GRS  (LRS + cópia assíncrona em região par)   -> Sobrevive desastre regional completo
Standard_GZRS (ZRS + cópia assíncrona em região par)   -> Sobrevive falha de AZ E de região
```

| SKU (`sku.name`) | Estratégia de Replicação | Sobrevive Queda De | Escolha Típica do Time |
|---|---|---|---|
| **`Standard_LRS`** | 3 cópias síncronas em **1 datacenter** | Disco ou rack de servidor | Ambientes dev/teste, caches descartáveis |
| **`Standard_ZRS`** | 3 cópias síncronas em **3 Availability Zones** na mesma região | Um datacenter / AZ inteiro | **Padrão para produção** com alta disponibilidade sem latência entre regiões |
| **`Standard_GRS`** | LRS na primária + cópia assíncrona em região pareada | Região inteira do Azure | Backups de compliance e DR com failover regional |
| **`Standard_GZRS`** | ZRS na primária + cópia assíncrona em região pareada | Falha de AZ E falha de região | Storage crítico financeiro ou regulado |

### Endurecendo o Bloco `properties` da Storage Account em Bicep

Na lição `03b`, você escreveu uma Storage Account mínima com `name`, `location`, `kind` e `sku`. Templates de produção sempre declaram um bloco **`properties: { ... }`** explícito para nunca depender de padrões permissivos:

```bicep
param location string = resourceGroup().location

resource invoiceStorage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stprodinvoices01'
  location: location
  kind: 'StorageV2'
  sku: {
    name: 'Standard_ZRS' // Replicação síncrona em 3 Availability Zones
  }
  properties: {
    minimumTlsVersion: 'TLS1_2'     // Rejeita clientes antigos com TLS 1.0 / 1.1
    supportsHttpsTrafficOnly: true  // Bloqueia HTTP puro; exige HTTPS em trânsito
    allowBlobPublicAccess: false    // Trava geral da conta contra containers públicos
  }
}
```

Veja o que cada flag de segurança impõe no Azure Resource Manager:
- **`sku: { name: 'Standard_ZRS' }`**: Sobe a resiliência de um único datacenter (`Standard_LRS`) para três Availability Zones fisicamente separadas com escrita síncrona.
- **`minimumTlsVersion: 'TLS1_2'`**: Bloqueia cifras obsoletas de TLS 1.0 e 1.1 que falham em auditorias PCI-DSS, SOC 2 e scans modernos.
- **`supportsHttpsTrafficOnly: true`**: Rejeita requisições `http://` sem criptografia, garantindo tráfego exclusivamente via HTTPS.
- **`allowBlobPublicAccess: false`**: Desliga leitura anônima de blobs na **conta inteira** — mesmo que alguém crie um container marcado como público por engano, o Azure bloqueia o acesso anônimo imediatamente.

---

## 3. Alerta de Sênior (Pegadinha de Produção)

> **Confiar Apenas no "Container Privado" em Vez de `allowBlobPublicAccess: false`**
> Deixar `allowBlobPublicAccess: true` no nível da Storage Account significa que um único clique errado no Portal ou um script de CLI em um container expõe seus blobs para a internet aberta. Sempre feche a chave geral no nível da conta via Bicep.
>
> ```bicep
> // ❌ Evite: LRS em 1 datacenter + transporte inseguro + risco de blob público
> sku: { name: 'Standard_LRS' }
> properties: {
>   minimumTlsVersion: 'TLS1_0'
>   supportsHttpsTrafficOnly: false
>   allowBlobPublicAccess: true
> }
>
> // ✅ Prefira: ZRS entre zonas + TLS 1.2 + HTTPS obrigatório + zero blobs públicos
> sku: { name: 'Standard_ZRS' }
> properties: {
>   minimumTlsVersion: 'TLS1_2'
>   supportsHttpsTrafficOnly: true
>   allowBlobPublicAccess: false
> }
> ```

---

## 4. Tour Guiado pelo Código Inicial (`main.bicep`)

Abra `main.bicep` no editor à direita:
- O arquivo já traz `param location`, `param storageName` e um recurso `Microsoft.Storage/storageAccounts@2023-05-01` com nome simbólico `storage` (`kind: 'StorageV2'`).
- No momento, o template inicial simula uma **configuração legada insegura**: `Standard_LRS`, `minimumTlsVersion: 'TLS1_0'`, `supportsHttpsTrafficOnly: false` e `allowBlobPublicAccess: true`.
- Ao clicar em **Executar Checagens Bicep**, o runner offline compila seu arquivo com o `az bicep build` real e valida **4 asserções de segurança e redundância**.

---

## 5. Sua Missão Guiada (`main.bicep`)

Endureça o recurso `storage` em `main.bicep` para produção:

1. Troque `sku.name` de `'Standard_LRS'` para **`'Standard_ZRS'`** para redundância em 3 AZs.
2. Atualize `minimumTlsVersion` de `'TLS1_0'` para **`'TLS1_2'`**.
3. Defina **`supportsHttpsTrafficOnly: true`** para exigir HTTPS em todas as requisições.
4. Defina **`allowBlobPublicAccess: false`** para bloquear acesso público anônimo a blobs no nível da conta.
5. Clique em **Executar Checagens Bicep** para confirmar a compilação limpa e passar nas 4 checagens!
