# Guia de Referência: Fundamentos da Linguagem Bicep

Referência oficial de sintaxe do Azure Bicep para parâmetros, decoradores, variáveis, recursos, interpolação de strings, funções e outputs.

---

## 1. Anatomia do Arquivo e Regras de Sintaxe

Um arquivo `.bicep` declara infraestrutura com instruções de topo (`targetScope`, `param`, `var`, `resource`, `module`, `output`):

```bicep
@description('Tier alvo do deployment.')
@allowed([
  'sandbox'
  'staging'
  'production'
])
param tier string = 'sandbox'

param location string = resourceGroup().location

@minValue(30)
@maxValue(730)
param retentionDays int = 90

var workspaceName = 'log-${tier}-platform'

resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: workspaceName
  location: location
  properties: {
    retentionInDays: retentionDays
    sku: {
      name: 'PerGB2018'
    }
  }
}

output workspaceId string = workspace.id
output customerId string = workspace.properties.customerId
```

### Regras Essenciais de Sintaxe
- **Strings usam apenas aspas simples:** `'hello'` é válido; `"hello"` gera erro de sintaxe.
- **Interpolação de strings:** `'prefix-${variavelOuExpr}-suffix'` (aceita expressões como `'log-${toLower(tier)}'`).
- **Sem vírgulas entre propriedades de objeto:** Separe linhas `chave: valor` com quebras de linha; arrays (`['a', 'b']`) também podem omitir vírgulas em múltiplas linhas.
- **Nome simbólico vs. `name`:** Em `resource <nomeSimbolico> '<tipo>@<apiVersion>'`, `<nomeSimbolico>` existe só no Bicep (`workspace.id`), enquanto `name:` é o nome real no Azure.

---

## 2. Decoradores de Parâmetro e Tipos de Dados

O Bicep suporta os tipos `string`, `int`, `bool`, `object` e `array`, além de decoradores de validação em tempo de compilação logo acima de `param`:

| Decorador | Aplica-se a | Propósito | Exemplo |
|---|---|---|---|
| `@description('...')` | `param`, `var`, `output` | Adiciona documentação no Portal/IDE | `@description('Região Azure principal')` |
| `@allowed([...])` | `param` (`string`/`int`) | Restringe valores aceitos na validação | `@allowed(['eastus2', 'brazilsouth'])` |
| `@minLength(n)` / `@maxLength(n)` | `string`, `array` | Impõe limites de comprimento | `@minLength(3) @maxLength(24)` |
| `@minValue(n)` / `@maxValue(n)` | `int` | Impõe limites numéricos | `@minValue(1) @maxValue(365)` |
| `@secure()` | `string`, `object` | Oculta o valor nos logs e histórico de deploy | `@secure() param adminSecret string` |

---

## 3. Funções Nativas Essenciais e Checagens via CLI

| Expressão / Comando | Propósito |
|---|---|
| `resourceGroup().location` | Herda automaticamente a região Azure do Resource Group alvo |
| `resourceGroup().id` | Retorna `/subscriptions/<sub>/resourceGroups/<rg>` |
| `uniqueString(resourceGroup().id)` | Gera hash alfanumérico determinístico de 13 chars para nomes únicos |
| `toLower(str)` / `take(str, n)` | Normaliza minúsculas e trunca strings para limites de nome no Azure |
| `condicao ? valTrue : valFalse` | Expressão condicional ternária (ex.: `tier == 'production' ? 90 : 30`) |
| `az bicep build --file main.bicep --stdout` | Compila Bicep para ARM JSON offline e valida tipos/sintaxe sem login |
| `az bicep lint --file main.bicep` | Executa regras do linter Bicep para boas práticas e parâmetros ociosos |

---

## 4. Padrões de Segurança e Armadilhas Comuns

- **Nunca coloque segredos em `var` ou valores padrão de `param`:** Templates ARM compilados gravam defaults no histórico de deploy; use `@secure()` com referências ao Key Vault.
- **Evite nomes fixos em templates reutilizáveis:** Derive nomes por ambiente em `var` usando parâmetros ou `uniqueString(...)` para evitar colisões entre `dev` e `prod`.
- **Respeite restrições de nome do Azure:** Recursos como Storage Accounts aceitam apenas **3–24 caracteres alfanuméricos minúsculos** (sem hífens `-`).
- **Mantenha versões de API fixadas:** Sempre informe `@YYYY-MM-DD` explícito nas declarações `resource` para garantir schemas determinísticos no IntelliSense.
