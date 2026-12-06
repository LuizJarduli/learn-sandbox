# Guia de Referência: Parâmetros, Módulos Bicep e Segurança de Segredos

## 1. Referência de Decorators de Parâmetro no Bicep

| Decorator | Aplica-se a | Comportamento e Validação | Uso em Produção |
|---|---|---|---|
| `@allowed([ ... ])` | `string`, `int`, `array`, `object` | Falha no preflight do ARM se o valor estiver fora da lista | Restringir ambientes (`'dev'`, `'prod'`) e SKUs aprovados |
| `@secure()` | `string`, `object` | Oculta o valor no Deployment History, Portal e logs da CLI | Chaves de API, certificados e senhas (nunca defina valor default) |
| `@description('...')` | `param`, `var`, `output`, `module` | Anexa metadados ao JSON do ARM e tooltips da IDE | Documentar contratos para o time e arquivos `.bicepparam` |
| `@minLength(n)` / `@maxLength(n)` | `string`, `array` | Garante limites de caracteres ou elementos no preflight | Nomes de Storage Account (`3`–`24` chars), prefixos obrigatórios |
| `@minValue(n)` / `@maxValue(n)` | `int` | Garante intervalo numérico inclusivo | Quantidade de réplicas (`1`–`30`), retenção em dias (`7`–`90`) |
| `@sealed()` | `type` customizado | Rejeita propriedades não declaradas em objetos | Objetos de configuração estritos entre módulos compartilhados |

## 2. Composição de Módulos e Schema `.bicepparam`

| Construto | Padrão de Sintaxe | Regras Principais |
|---|---|---|
| **Declaração de módulo** | `module <alias> './modules/<arquivo>.bicep' = { ... }` | Exige `name` (nome único de deploy no ARM) e `params` compatíveis |
| **Escopo do módulo** | `scope: resourceGroup('rg-shared')` | Opcional; herda o escopo do arquivo pai (resource group, subscription etc.) |
| **Leitura de output** | `<alias>.outputs.<nomeOutput>` | O Bicep infere dependências automaticamente; dispensa `dependsOn` manual |
| **Arquivo de parâmetros** | `using './main.bicep'` em `prod.bicepparam` | Suporta `param foo = 'bar'` e `readEnvironmentVariable('...')` |
| **Segredo via Key Vault** | `kv.getSecret('nome-segredo')` | Injeta o segredo direto em parâmetro `@secure()` do módulo sem texto claro |

## 3. Templates Bicep Genéricos Prontos para Copiar

### Orquestrador (`main.bicep`) com `@allowed`, `@secure()` e Módulos

```bicep
@description('Ambiente alvo do deployment.')
@allowed(['dev', 'staging', 'prod'])
param envTier string = 'dev'

@description('Segredo de assinatura injetado pelo CI/CD ou Key Vault.')
@secure()
param signingSecret string

param location string = resourceGroup().location

module cache './modules/redis.bicep' = {
  name: 'deploy-redis-${envTier}'
  params: {
    location: location
    envTier: envTier
    cacheName: 'redis-platform-${envTier}'
  }
}

output cacheHostName string = cache.outputs.hostName
// Verificação booleana segura em vez de ecoar um parâmetro @secure()
output hasSigningSecret bool = !empty(signingSecret)
```

### Arquivo de Parâmetros (`prod.bicepparam`) com Variável de Ambiente

```bicep
using './main.bicep'

param envTier = 'prod'
// Em pipelines reais, combine com referência ao Key Vault ou secret de CI
param signingSecret = readEnvironmentVariable('PLATFORM_SIGNING_SECRET')
```

### Contrato do Módulo Filho (`modules/redis.bicep`)

```bicep
@allowed(['dev', 'staging', 'prod'])
param envTier string
param location string
param cacheName string

resource redis 'Microsoft.Cache/redis@2023-08-01' = {
  name: cacheName
  location: location
  properties: {
    sku: { name: envTier == 'prod' ? 'Standard' : 'Basic', family: 'C', capacity: envTier == 'prod' ? 1 : 0 }
    minimumTlsVersion: '1.2'
  }
}

output hostName string = redis.properties.hostName
```

## 4. Regras de Linter e Armadilhas de Segurança

- **`secure-parameter-default`:** Nunca coloque valor padrão literal em um parâmetro `@secure()`; qualquer pessoa com acesso ao Git lê o segredo de fallback, e o pipeline pode usá-lo silenciosamente se esquecer de passar o valor real.
- **`outputs-should-not-contain-secrets`:** O ARM grava todo `output` em texto claro no Deployment History (legível por qualquer usuário `Reader`). Nunca exponha um `@secure()` ou retorno de `listKeys()` em `output`; use `!empty(...)` ou a URI do segredo no Key Vault.
- **Colisões de `name` e limite de 64 caracteres:** Cada `module` cria um deploy aninhado no ARM. Inclua `${envTier}` ou `uniqueString(...)` em `name` para evitar conflitos paralelos e respeite o limite de 64 caracteres.
- **Validação preflight antes de aplicar:** Compile e visualize alterações sem tocar no Azure com `az bicep build --file main.bicep` e `az deployment group what-if -g <rg> -f main.bicep -p prod.bicepparam`.
