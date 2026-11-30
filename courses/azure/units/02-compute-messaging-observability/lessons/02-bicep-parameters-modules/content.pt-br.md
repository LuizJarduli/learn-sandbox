# Parâmetros, Módulos Bicep & Segurança de Deploy

## 1. Por Que Isso Importa em um Time Real

Arquivos `.bicep` monolíticos, com parâmetros `string` sem validação e valores padrão inseguros, são um desastre silencioso esperando para acontecer no CI/CD. Um simples erro de digitação como `-p environment=prd` em vez de `prod` passa despercebido em um operador ternário e provisiona um namespace Service Bus `Basic` em produção — sem tópicos, sem sessões e com vazão limitada. Pior ainda: qualquer segredo passado em um `param` comum (ou deixado como texto fixo no arquivo) fica gravado em texto claro no histórico do Git, no Deployment History do Azure e nos logs do ARM. Engenheiros sênior protegem toda fronteira de template com **decorators de parâmetro** (`@allowed`, `@secure`) e compõem a infraestrutura a partir de **módulos Bicep** pequenos e coesos.

## 2. Conceito, Arquitetura e Sintaxe na Prática

Pense no `main.bicep` como a **raiz de composição** que valida entradas, protege segredos e orquestra módulos filhos. Cada módulo filho cuida de uma fatia coesa de infraestrutura e exporta apenas os outputs necessários para os recursos seguintes:

```text
  Pipeline CI/CD (dev.bicepparam / prod.bicepparam + segredo do Key Vault)
         │
         ▼
  ┌──────────────────────────────────────────────────────────┐
  │ main.bicep (Orquestrador)                                │
  │  • @allowed(['dev', 'prod']) param environment string    │
  │  • @secure() param webhookToken string  (sem default!)   │
  │                                                          │
  │  module messaging './modules/servicebus.bicep' ──────────┼──► Deploy ARM Aninhado
  └──────────────────────────────────────────────────────────┘         │
         ▲                                                             ▼
         │  output namespaceId  ◄─────────────────── modules/servicebus.bicep
                                                     • SKU: prod ? 'Standard' : 'Basic'
                                                     • minimumTlsVersion: '1.2'
```

### Principais Decorators de Parâmetro no Bicep

| Decorator | O que ele impõe | Benefício real de segurança |
|---|---|---|
| `@allowed(['dev', 'prod'])` | Falha o preflight do deploy imediatamente se outro valor for passado | Bloqueia typos (`prd`, `production`) e SKUs caros não aprovados antes do ARM alterar o Azure |
| `@secure()` | Marca um parâmetro `string` ou `object` como sensível | O ARM oculta automaticamente o valor no Deployment History, no Portal e nos logs da CLI |
| `@description('...')` | Documenta a intenção nos metadados do ARM e no tooltip da IDE | Torna os templates autoexplicativos para o time e para quem consome o módulo |

### Sintaxe Exata: Decorators + Chamada de Módulo

Repare que os decorators ficam imediatamente acima da declaração `param`, e que `module` referencia um arquivo `.bicep` relativo passando um `name` de deploy e o bloco `params`:

```bicep
@allowed(['dev', 'prod'])
param environment string = 'dev'

@secure()
param apiSigningKey string   // Sem valor padrão fixo! Injetado no deploy ou via Key Vault.

module auditStorage './modules/storage.bicep' = {
  name: 'deploy-storage-${environment}'
  params: {
    location: resourceGroup().location
    environment: environment
    accountName: 'staudit${environment}01'
  }
}

output storageAccountId string = auditStorage.outputs.accountId
output hasSigningKey bool = !empty(apiSigningKey)
```

Regras importantes de sintaxe:
- **`name` do módulo:** Precisa ser um nome único de deployment dentro do resource group (incluir `${environment}` evita colisões entre ambientes).
- **Lendo outputs de módulos:** Use `<nomeSimbolico>.outputs.<nomeOutput>` — o Bicep infere automaticamente a ordem de dependência.
- **Nunca exponha segredos em `output`:** Outputs ficam sempre em texto claro no histórico do ARM (e disparam o alerta `outputs-should-not-contain-secrets` do linter Bicep). Se precisar apenas confirmar preenchimento, exponha um booleano seguro como `!empty(paramName)`.

## 3. Atenção de Sênior: Segredos em Texto Claro e Vazamento via Output

> **Bloqueador em Code Review:** Dois erros reprovam um PR de Bicep na hora em times maduros: (1) deixar uma senha fixa como valor padrão de um parâmetro, e (2) esquecer `@secure()` ou devolver o segredo em um `output`. Mesmo que você remova a senha num commit futuro, o histórico de deploys do ARM mantém valores antigos legíveis para qualquer pessoa com permissão `Reader`.
>
> ```bicep
> // ❌ Evite: senha hardcoded + sem @secure() + output vazando o segredo
> param webhookToken string = 'SuperSecret123!'
> output leakedToken string = webhookToken
>
> // ✅ Prefira: @secure() sem valor fixo + output booleano sem dados sensíveis
> @secure()
> param webhookToken string
> output hasToken bool = !empty(webhookToken)
> ```

## 4. Tour Guiado pelo Workspace Inicial

Observe os dois arquivos editáveis no painel à direita:

- **`main.bicep`** *(arquivo de entrada)*: Atualmente declara `location`, um parâmetro `environment` sem restrição e um `webhookToken` com o valor fixo `'SuperSecret123!'` — e ainda não chama o módulo do Service Bus.
- **`modules/servicebus.bicep`**: Já traz um módulo reutilizável pronto para o Service Bus. Ele recebe `location`, `environment` (já protegido com `@allowed(['dev', 'prod'])`) e `namespaceName`, escolhe SKU `'Standard'` em `prod` ou `'Basic'` em `dev`, exige `minimumTlsVersion: '1.2'` e exporta `output namespaceId string`.

## 5. Sua Missão Guiada

1. Abra o `main.bicep` e adicione `@allowed(['dev', 'prod'])` logo acima de `param environment string = 'dev'`.
2. Adicione `@secure()` acima de `param webhookToken string` e **remova completamente** o valor fixo `= 'SuperSecret123!'`.
3. Declare um bloco `module` chamando `'./modules/servicebus.bicep'` (por exemplo, `module messaging './modules/servicebus.bicep' = { ... }`), definindo um `name` de deploy e passando `location`, `environment` e `namespaceName: 'sb-orders-${environment}'` em `params`.
4. Atualize os `output` do `main.bicep` para expor `messaging.outputs.namespaceId` de forma limpa (e substitua `length(webhookToken)` por uma verificação segura como `output hasToken bool = !empty(webhookToken)`).
5. Execute a validação para confirmar que todas as quatro verificações de segurança passaram.
