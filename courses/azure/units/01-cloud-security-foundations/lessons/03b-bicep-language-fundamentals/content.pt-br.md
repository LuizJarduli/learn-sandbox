# Fundamentos de Bicep: Params, Vars, Resources e Outputs

Antes de pedir para você endurecer Storage Accounts de produção ou conectar Managed Identities em Infraestrutura como Código (IaC), vamos aprender **a linguagem Bicep do zero**. Em times de engenharia reais, sair clicando no Portal do Azure ("ClickOps") funciona uma vez e falha toda vez que você precisa garantir que `dev`, `staging` e `prod` sejam idênticos. **Bicep** é a DSL limpa e tipada do Azure que compila para ARM JSON (`az bicep build`), permitindo revisão de infraestrutura via Pull Request igual ao código da aplicação.

---

## 1. Os Quatro Blocos Fundamentais de Todo `.bicep`

Quase todo arquivo Bicep que você vai ler na carreira é feito de apenas quatro palavras-chave: **`param`**, **`var`**, **`resource`** e **`output`**.

```bicep
// 1. PARAM — Entrada fornecida na hora do deploy (com valor padrão e decoradores opcionais)
@description('Nome do ambiente de deploy.')
@allowed([
  'dev'
  'prod'
])
param environmentName string = 'dev'

param location string = resourceGroup().location

// 2. VAR — Valor derivado internamente (calculado uma vez, nunca passado por fora)
var appName = 'app-${environmentName}-orders'

// 3. RESOURCE — Recurso declarativo do Azure
// Sintaxe: resource <nomeSimbolico> '<Provider>/<TipoRecurso>@<ApiVersion>' = { ... }
resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: appName
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
  }
}

// 4. OUTPUT — Valor retornado após o deploy (usado por CI/CD ou módulos pai)
output insightsId string = insights.id
```

Regras de sintaxe essenciais logo de cara:
- **Aspas simples `'...'`** são SEMPRE usadas para strings no Bicep (nunca aspas duplas `"..."`!).
- **Interpolação de string** usa `'prefixo-${variavel}-sufixo'`.
- **Sem vírgulas** entre propriedades de objeto em linhas separadas (apenas `chave: valor` por linha).
- **Comentários** usam `//` para uma linha e `/* ... */` para blocos.

---

## 2. Nome Simbólico vs Nome Real no Azure

Isso confunde quase todo iniciante em Bicep — vamos deixar 100% claro:

```bicep
resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  //     ^^^^^^^  <-- NOME SIMBÓLICO (só existe dentro deste arquivo .bicep!)
  name: storageName // <-- NOME REAL NO AZURE (precisa ser único globalmente em Storage!)
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
}

// Referencie propriedades no nome simbólico com notação de ponto:
output storageId string = storage.id
output blobEndpoint string = storage.properties.primaryEndpoints.blob
```

| Conceito | Exemplo | Onde é usado |
|---|---|---|
| **Nome Simbólico** | `storage` | Dentro de expressões Bicep (`storage.id`, `parent: storage`, `storage.properties...`) |
| **Propriedade `name`** | `'stdevlearn01'` | O nome real criado no Azure Resource Manager |
| **Tipo + API Version** | `'Microsoft.Storage/storageAccounts@2023-05-01'` | Diz ao compilador Bicep qual schema exato de propriedades existe |

---

## 3. Portal ClickOps vs Modelo Mental Bicep

| Ação no Portal | Equivalente em Bicep | Por que Bicep Vence |
|---|---|---|
| Escolher região no dropdown | `param location string = resourceGroup().location` | Herda automaticamente a região do Resource Group |
| Digitar nome do ambiente | `@allowed(['dev', 'prod']) param environmentName string` | Rejeita erros de digitação como `'prdo'` na validação |
| Copiar Resource ID na tela Overview | `output storageId string = storage.id` | Passa limpo para pipelines de CI ou módulos pai |
| Checar sintaxe sem tocar na nuvem | `az bicep build --file main.bicep --stdout` | Compilação offline instantânea — sem login no Azure! |

> **Alerta de Sênior — Hardcode de Nomes Quebra Deploys Multi-Ambiente**
> Nunca fixe um nome estático direto em `resource { name: '...' }` quando o template vai rodar em `dev` e `prod`.
>
> ```bicep
> // ❌ Evite: falha ou colide entre ambientes
> resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
>   name: 'sthardcoded01'
> }
>
> // ✅ Prefira: restrinja o param de ambiente e derive o nome em uma `var`
> @allowed(['dev', 'prod'])
> param environmentName string = 'dev'
> var storageName = 'st${environmentName}learn01'
> ```

---

## 4. Tour Guiado pelo Código Inicial

Olhe `main.bicep` no editor à direita:
- Já deixamos pronto `param location` e um bloco mínimo de `Microsoft.Storage/storageAccounts@2023-05-01` com `sku` e `kind` para você não precisar decorar boilerplate de ARM.
- Repare nas três lacunas marcadas com TODO: `environmentName` não tem `@allowed`, `name` está fixo em vez de usar uma `var`, e falta o `output` expondo `storage.id`.
- Ao clicar em **Executar Checagens Bicep**, nosso runner offline executa o compilador `az bicep build` real MAIS 4 asserções estruturais.

## 5. Sua Missão Guiada (`main.bicep`)

Complete `main.bicep` usando os quatro blocos do Bicep:

1. Adicione `@allowed(['dev', 'prod'])` logo acima de `param environmentName string = 'dev'`.
2. Declare uma variável `var storageName = 'st${environmentName}learn01'` (apenas letras minúsculas e números — Storage Accounts no Azure proíbem hífen!).
3. Atualize o recurso `storage` para usar `name: storageName`.
4. Adicione `output storageId string = storage.id` no final do arquivo.

Clique em **Executar Checagens Bicep** para compilar seu primeiro template Bicep offline!
