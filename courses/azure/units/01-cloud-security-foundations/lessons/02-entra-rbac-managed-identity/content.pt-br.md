# Entra ID, RBAC & Managed Identity

## 1. Por Que Isso Importa em um Time Real

Segredos estáticos — connection strings de Storage, tokens SAS e senhas de banco em variáveis de ambiente — são uma das maiores causas tanto de vazamentos de segurança quanto de incidentes às 3 da manhã quando alguém esquece de rotacionar uma chave que expirou. A engenharia moderna no Azure elimina segredos estáticos dando a cada serviço uma identidade própria no **Microsoft Entra ID** (**Managed Identity**) combinada com **RBAC de menor privilégio** restrito apenas aos dados necessários.

---

## 2. Conceitos e Arquitetura na Prática

### Como a Managed Identity Funciona (Zero Segredos na Config)

Quando sua aplicação `.NET` usa `DefaultAzureCredential` (`Azure.Identity`), ela nunca lê senha do `appsettings.json` nem do Git. Dentro do Azure, o SDK conversa com um endpoint local de identidade (IMDS) que obtém tokens OAuth de curta duração direto do **Entra ID** e renova tudo automaticamente antes de expirar:

```text
+----------------------------------+      1. Pede token        +---------------------------+
| Azure Container App (.NET)       | ------------------------> | Endpoint Local de Managed |
| new DefaultAzureCredential()     | <------------------------ | Identity (IMDS / Identity)|
+----------------------------------+    4. JWT curta duração   +-------------+-------------+
                 |                                                           |
                 | 5. HTTPS + Bearer JWT                       2. Autentica  | 3. Emite token
                 v                                                workload   |    OAuth
+----------------------------------+                           +-------------v-------------+
| Azure Storage Account            | <--- valida role RBAC --- | Microsoft Entra ID        |
| (Storage Blob Data Reader)       |     na chamada data plane | (Provedor de Identidade)  |
+----------------------------------+                           +---------------------------+
```

```csharp
// Zero connection strings, zero chaves SAS, zero incidentes de rotação!
var credential = new DefaultAzureCredential();
var blobClient = new BlobServiceClient(
    new Uri("https://stordersprod01.blob.core.windows.net"),
    credential);
```

Localmente na sua máquina, `DefaultAzureCredential` usa sua sessão do `az login`; no Azure, muda sozinho para Managed Identity com **zero alteração de código**.

### Control Plane vs. Data Plane (A Distinção #1 do RBAC)

O Azure separa **gerenciar o recurso** de **ler/gravar os dados dentro dele**:

| Plano | O Que Controla | Exemplos de Roles | Lê Blobs via `DefaultAzureCredential`? |
|---|---|---|---|
| **Control Plane** | Criar, escalar, reconfigurar ou deletar recursos do Azure via ARM | `Owner`, `Contributor`, `Reader` | **Não!** (`Contributor` pode apagar a Storage Account, mas ainda recebe `403` ao ler um blob via Entra ID!) |
| **Data Plane** | Ler ou gravar dados reais da aplicação (blobs, segredos, mensagens em fila) | `Storage Blob Data Reader`, `Storage Blob Data Contributor`, `Key Vault Secrets User`, `Azure Service Bus Data Sender` | **Sim** — sem nenhuma permissão para alterar ou deletar o recurso no Azure |

> Lembre-se: `Contributor` também **não** consegue criar role assignments RBAC (apenas `Owner` ou `User Access Administrator` têm essa permissão).

### System-Assigned vs. User-Assigned Managed Identity

| Critério | System-Assigned Managed Identity | User-Assigned Managed Identity (`Microsoft.ManagedIdentity/userAssignedIdentities`) |
|---|---|---|
| **Ciclo de Vida** | Vinculada 1:1 a um único recurso; apagada automaticamente quando o recurso é deletado | Recurso independente no Azure; sobrevive à recriação do compute |
| **Compartilhamento** | Não pode ser compartilhada entre vários apps | Pode ser anexada a **4+ microsserviços workers** que precisam das mesmas permissões |
| **Infra como Código (Bicep)** | O recurso de compute precisa existir antes, podendo gerar dependências circulares de RBAC | Pode ser criada e receber RBAC **antes** mesmo dos Container Apps ou VMs existirem |

---

## 3. Alerta de Sênior (Pegadinha de Produção)

> **Dar `Contributor` no Resource Group para uma Aplicação**
> Quando um app recebe `403 AuthorizationPermissionMismatch` ao ler blobs via Managed Identity, é comum devs juniores entrarem em pânico e darem `Contributor` no Resource Group inteiro. Isso falha duplamente: quebra o menor privilégio (o app passa a poder apagar tudo no RG!) E ainda **não** concede leitura de blobs no data plane via Entra ID.
>
> ```bash
> # ❌ Evite: role ampla de control plane que nem libera leitura de blobs via Entra ID
> az role assignment create --assignee $PRINCIPAL_ID \
>   --role "Contributor" \
>   --scope "/subscriptions/$SUB/resourceGroups/rg-orders-prod"
>
> # ✅ Prefira: role exata de data plane no escopo direto da Storage Account (ou container)
> az role assignment create --assignee $PRINCIPAL_ID \
>   --role "Storage Blob Data Reader" \
>   --scope "/subscriptions/$SUB/resourceGroups/rg-orders-prod/providers/Microsoft.Storage/storageAccounts/stordersprod01"
> ```

---

## 4. Tour Guiado pelos Cenários de Identidade

À direita, você tem **3 cenários de identidade e RBAC** com decisões que engenheiros backend e cloud tomam no dia a dia:
1. **Acesso a Blobs com Menor Privilégio:** Escolher a role RBAC e o escopo exatos para um Container App ler blobs usando `DefaultAzureCredential`.
2. **Escolha do Tipo de Managed Identity:** Decidir entre System-Assigned e User-Assigned MI para 4 microsserviços workers compartilhados configurados em Bicep.
3. **Por Que Auth Sem Segredos Funciona:** Explicar como `DefaultAzureCredential` elimina falhas de rotação de segredos em produção.

---

## 5. Sua Missão Guiada

Resolva os três cenários aplicando os princípios de Entra ID e RBAC acima:

1. Na **Pergunta 1**, separe **Control Plane** (`Contributor`/`Owner`) de **Data Plane** (`Storage Blob Data Reader`) e escolha o menor escopo possível.
2. Na **Pergunta 2**, associe o requisito (compartilhamento entre 4 workers + RBAC configurado antes no Bicep) ao ciclo de vida da Managed Identity correta.
3. Na **Pergunta 3**, acompanhe o fluxo de tokens da Managed Identity para explicar por que chaves estáticas e quedas por rotação desaparecem.
4. Envie suas respostas e valide cada justificativa antes de avançar para redes no Azure.
