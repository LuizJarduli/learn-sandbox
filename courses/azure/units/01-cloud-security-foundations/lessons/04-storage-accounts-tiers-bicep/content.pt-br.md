# Storage Accounts, Redundância & Bicep Básico

**Bicep** é a linguagem declarativa tipada de IaC do Azure que compila para ARM JSON (`az bicep build`).

Ao criar uma **Azure Storage Account (`Microsoft.Storage/storageAccounts`)**, escolha a redundância certa:
- **`Standard_LRS`**: 3 cópias síncronas em um único datacenter (mais barato; ideal para dev/caches descartáveis).
- **`Standard_ZRS`**: 3 cópias síncronas distribuídas em **3 Zonas de Disponibilidade** da região (sobrevive à queda de um datacenter).
- **`Standard_GRS` / `GZRS`**: adiciona replicação assíncrona para a região pareada.

## Sua Tarefa (`main.bicep`)
Proteja a Storage Account no `main.bicep`:
1. Altere o SKU de `Standard_LRS` para **`Standard_ZRS`**.
2. Defina `minimumTlsVersion: 'TLS1_2'`.
3. Defina `supportsHttpsTrafficOnly: true`.
4. Defina `allowBlobPublicAccess: false` para bloquear acesso anônimo a blobs.
