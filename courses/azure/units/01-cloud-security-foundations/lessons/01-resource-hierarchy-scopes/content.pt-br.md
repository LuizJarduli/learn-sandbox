# Management Groups, Subscriptions & Resource Groups

## 1. Por Que Isso Importa em um Time Real

Em uma organização real na nuvem, governança no Azure existe para **controlar o raio de impacto (blast radius)**. Se todos os times compartilham uma única Subscription com permissão de `Owner`, um único script mal configurado pode apagar bancos de produção, ou um dev testando uma POC pode subir uma Storage Account pública em uma região proibida. Acertar a hierarquia de quatro níveis de escopo permite que o time de plataforma aplique guardrails de segurança uma única vez no topo enquanto os times de produto entregam rápido em fronteiras isoladas.

---

## 2. Conceitos e Arquitetura na Prática

Todo recurso no Azure vive dentro de uma árvore estrita de quatro níveis de escopo. Políticas (`Azure Policy`), permissões (`RBAC`) e `Resource Locks` **sempre herdam de cima para baixo** para todos os filhos abaixo deles:

```text
Tenant Root Group
  └── Management Group: mg-engineering       <-- Aplique Azure Policy corporativa aqui!
        ├── Management Group: mg-prod            (herda políticas de mg-engineering)
        │     └── Subscription: sub-orders-prod  <-- Fronteira de billing, cotas e blast radius
        │           └── Resource Group: rg-orders-api-prod  <-- Container de ciclo de vida
        │                 ├── App Service: app-orders-prod
        │                 ├── Storage Account: stordersprod01
        │                 └── Key Vault: kv-orders-prod
        └── Management Group: mg-nonprod         (também herda políticas de mg-engineering!)
              └── Subscription: sub-orders-dev
                    └── Resource Group: rg-orders-api-dev
```

### Os Quatro Níveis de Escopo em Resumo

| Nível de Escopo | O Que Representa | Melhor Uso na Prática |
|---|---|---|
| **Management Group** | Agrupamento corporativo acima das Subscriptions (aninhável em até 6 níveis) | Guardrails corporativos de **Azure Policy** (ex.: `Allowed locations`, negar blobs públicos) e RBAC de auditoria central |
| **Subscription** | Contrato de faturamento, limite de cotas e parede rígida de blast radius | Separar ambientes (`prod` vs `dev/staging`) ou domínios de negócio independentes |
| **Resource Group** | Container lógico para recursos com o **mesmo ciclo de vida** | Fazer deploy, atualizar e remover uma pilha de aplicação junta (API + seu App Insights/Storage dedicado) |
| **Resource** | Instância concreta de serviço (`Storage Account`, `Key Vault`, `Container App`) | RBAC granular de data plane e locks específicos no recurso |

### Regra #1: Acoplamento de Ciclo de Vida Define um Resource Group

Nunca agrupe recursos por tipo de serviço (como `rg-todos-os-bancos`) ou por tier de preço. Deletar um Resource Group apaga permanentemente **tudo o que está dentro dele**. Faça uma pergunta antes de juntar dois recursos no mesmo Resource Group: *"Eles nascem, evoluem e morrem juntos?"* Uma API de Pedidos e seu App Insights dedicado pertencem ao mesmo RG; já uma Hub VNet compartilhada pela empresa inteira precisa ficar no próprio RG de rede para que apagar um app nunca derrube a rede corporativa.

### Regra #2: Azure Policy Herda de Cima para Baixo

Atribuir uma Azure Policy em um **Management Group** garante que todas as Subscriptions atuais E futuras abaixo dele herdem essas regras de compliance automaticamente — ninguém precisa lembrar de aplicar a política manualmente em cada novo Resource Group.

```bash
# Aplica "Allowed locations" uma única vez no escopo do Management Group
az policy assignment create \
  --name "enforce-allowed-regions" \
  --scope "/providers/Microsoft.Management/managementGroups/mg-engineering" \
  --policy "e56962a6-4747-49cd-b67b-bf8b01975c4c" \
  --params '{"listOfAllowedLocations":{"value":["eastus2","brazilsouth"]}}'
```

### Regra #3: Resource Locks (`CanNotDelete` vs `ReadOnly`)

Resource Locks protegem infraestrutura crítica contra alterações acidentais — inclusive por contas `Owner` — até que o lock seja removido explicitamente. Porém, os dois tipos de lock têm comportamentos muito diferentes em produção:

| Tipo de Lock | Operações Permitidas | Operações Bloqueadas | Impacto em Produção |
|---|---|---|---|
| **`CanNotDelete`** | `GET` (leitura), `PUT`/`PATCH` (atualizar, escalar, alterar config), `POST` (`listKeys`) | `DELETE` | Seguro para Resource Groups de produção ativos que precisam de deploys e autoscaling |
| **`ReadOnly`** | Apenas `GET` (leitura) | `DELETE`, `PUT`/`PATCH` **e ações `POST` no control plane** | **Quebra** escala do App Service, atualização de app settings e `listKeys` em Storage Accounts! |

---

## 3. Alerta de Sênior (Pegadinha de Produção)

> **Nunca Coloque Lock `ReadOnly` em um Resource Group de Produção Ativo**
> Como o Azure Resource Manager trata `listKeys`, operações de escala e atualizações de configuração como operações de escrita (`POST`/`PUT`) no control plane, aplicar um lock `ReadOnly` em um Resource Group com uma Storage Account ou App Service em produção quebra imediatamente deploys, autoscaling e leitura de chaves.
>
> ```bash
> # ❌ Evite: bloqueia listKeys do Storage, escala do App Service e updates de app settings
> az lock create --name "protect-prod" --lock-type ReadOnly \
>   --resource-group rg-orders-api-prod
>
> # ✅ Prefira: impede exclusão acidental mantendo operação normal e escala
> az lock create --name "protect-prod" --lock-type CanNotDelete \
>   --resource-group rg-orders-api-prod
> ```

---

## 4. Tour Guiado pelos Cenários de Governança

À direita, você tem **3 cenários reais de governança** inspirados em incidentes de produção e pegadinhas clássicas de `AZ-900`/`AZ-104`:
1. **Escopo de Policy Multi-Subscription:** Onde atribuir regras corporativas de `Allowed locations` e bloqueio de blobs públicos para que Subscriptions de produção e homologação herdem automaticamente.
2. **Efeito Colateral de Lock em Produção:** O que realmente quebra quando um operador aplica `ReadOnly` em um Resource Group com Storage Account e App Service.
3. **Fronteira de Resource Group:** A regra arquitetural que decide se dois recursos do Azure pertencem ao mesmo Resource Group.

---

## 5. Sua Missão Guiada

Resolva os três cenários usando o modelo mental da árvore de escopos:

1. Na **Pergunta 1**, siga a herança descendente para escolher o escopo que protege todas as Subscriptions presentes e futuras automaticamente.
2. Na **Pergunta 2**, lembre como o ARM avalia locks `ReadOnly` contra ações `POST`/`PUT` do control plane, como `listKeys` e escalabilidade.
3. Na **Pergunta 3**, aplique a regra de **acoplamento de ciclo de vida** para definir o pertencimento ao Resource Group.
4. Envie suas respostas e revise cada explicação para consolidar os fundamentos de governança.
