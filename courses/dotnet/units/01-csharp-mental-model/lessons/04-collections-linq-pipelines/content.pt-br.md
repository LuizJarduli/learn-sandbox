# Coleções, `IEnumerable<T>` & LINQ Lazy

## 1. Por Que Isso Importa em um Time Real

Se você vem de JavaScript, encadear `.filter().map()` aloca um novo array a cada etapa — então ler `.length` e depois rodar `.map()` no resultado não causa surpresas. Em C#, **pipelines LINQ sobre `IEnumerable<T>` são lazy (execução adiada)**: eles guardam apenas a *receita* da consulta, não os resultados. Chamar `.Count()` e depois iterar a mesma query sem materializar executa a fonte original **duas vezes**, o que em produção pode duplicar queries no banco, reler um stream de rede ou disparar efeitos colaterais repetidos! Dominar execução lazy e materialização é um dos maiores diferenciais em code reviews `.NET`.

---

## 2. Walkthrough de Sintaxe e Conceitos

### Coleções & LINQ: Arrays JS/TS → C# 13

| Conceito | TypeScript / JS | C# 13 / `.NET 10` | Execução / Comportamento |
|---|---|---|---|
| Sequência lazy | `Iterable<T>` / generator | **`IEnumerable<T>`** | Stream forward-only; **lazy** até ser iterado |
| Lista mutável em memória | `T[]` | **`List<T>`** | Lista concreta em memória; propriedade `.Count` em O(1) |
| Contrato somente leitura | `readonly T[]` | **`IReadOnlyList<T>`** | Permite ler/indexar sem expor `.Add()` (`List<T>` implementa!) |
| Filtrar | `.filter(x => ...)` | **`.Where(x => ...)`** | **Adiado** (não percorre nada ainda!) |
| Transformar / mapear | `.map(x => ...)` | **`.Select(x => ...)`** | **Adiado** (não percorre nada ainda!) |
| Agrupar por chave | `reduce` / `Map` manual | **`.GroupBy(x => x.Key)`** | **Adiado**; cada grupo expõe `.Key` e `.Count()` |
| Ordenar + desempate | `.sort(...)` (muta!) | **`.OrderByDescending(...).ThenBy(...)`** | **Adiado** e não destrutivo |
| Materializar em memória | Já é eager | **`.ToList()` / `.ToArray()`** | **Imediato** — roda o pipeline uma vez e guarda os itens |

### Execução Adiada vs Execução Imediata

Lambdas em C# são quase idênticos às arrow functions do JS (`e => e.StatusCode >= 500`), e `<ImplicitUsings>enable</ImplicitUsings>` já importa `System.Linq` automaticamente. Veja a diferença crucial entre montar uma query e executá-la:

```csharp
// Suponha que `logs` seja um IEnumerable<LogEntry> em streaming (yield return ou banco)

// 1. ADIADO (DEFERRED): ZERO itens foram lidos de `logs` até aqui!
IEnumerable<LogEntry> failures = logs.Where(entry => entry.IsError);

// 2. IMEDIATO: `.ToList()` percorre `logs` UMA VEZ e salva os itens em memória
List<LogEntry> materialized = logs
    .Where(entry => entry.IsError)
    .ToList();

// Agora `materialized.Count` é leitura O(1) de propriedade — `logs` nunca mais é tocado!
int total = materialized.Count;
```

### Agrupamento, Projeção e Ordenação com Desempate

Com uma `List<T>` materializada em mãos, você pode agrupar, resumir e ordenar com desempate determinístico:

```csharp
var summary = materialized
    .GroupBy(entry => entry.Category) // Cria grupos com `.Key` e seus elementos
    .Select(group => new CategoryTotal(
        group.Key,                    // A chave do grupo (ex.: "payments")
        group.Count()))               // Quantidade de itens no grupo
    .OrderByDescending(item => item.Count)
    .ThenBy(item => item.Category, StringComparer.Ordinal) // Desempate alfabético!
    .ToList();
```

Dois detalhes que seniores sempre conferem em PRs:
- Use **`.ThenBy(...)`** para a segunda chave de ordenação — chamar outro `.OrderBy(...)` **sobrescreve** a ordenação anterior!
- Passe **`StringComparer.Ordinal`** ao ordenar identificadores técnicos (como nomes de serviços) para que a ordem alfabética não mude conforme o locale do sistema operacional.

---

## 3. Alerta de Sênior (Armadilha de Produção)

> **Múltipla Enumeração Acidental de `IEnumerable<T>`**
> Chamar `.Count()` (ou `.Any()`) e depois `.Select(...).ToList()` sobre o mesmo `IEnumerable<T>` sem materializar percorre a fonte original **duas vezes**. Se a entrada for um generator `yield return`, um cursor de banco ou uma API paginada, você acabou de dobrar o I/O — ou quebrar um stream que só pode ser lido uma vez!
>
> ```csharp
> // ❌ Evite: `events` é enumerado DUAS VEZES (uma em .Count(), outra em .ToList())
> var errors = events.Where(e => e.StatusCode >= 500);
> var total = errors.Count();
> var list = errors.Select(e => e.Service).ToList();
>
> // ✅ Prefira: materialize UMA VEZ com .ToList() e reutilize a List<T> concreta
> var errors = events.Where(e => e.StatusCode >= 500).ToList();
> var total = errors.Count; // Propriedade O(1), zero re-enumeração!
> ```

---

## 4. Tour Guiado pelo Workspace Inicial

Abra `MetricsPipeline.cs` à direita:
- Três `sealed record` já estão prontos: `MetricEvent(string Service, int StatusCode)`, `ServiceErrorCount(string Service, int ErrorCount)` e `MetricsSummary(int TotalErrors, IReadOnlyList<ServiceErrorCount> TopServices)`.
- **`MetricsPipeline.SummarizeErrors(IEnumerable<MetricEvent> events)`** traz o código inicial com bug: deixa `errors` sem materializar, chama `errors.Count()` e `errors.Select(...).ToList()` separadamente (enumerando `events` duas vezes) e não agrupa nem ordena.
- **`MetricsPipelineTests.cs`** valida dois comportamentos com testes `[Fact]` do xUnit:
  1. `SummarizeErrors_EnumeratesInputOnlyOnce`: passa um generator com `yield return` que conta quantas vezes foi iterado e exige `enumerations == 1` e `TotalErrors == 2`.
  2. `SummarizeErrors_GroupsAndOrdersDescendingWithAlphabeticalTieBreak`: envia 6 eventos misturando 200/5xx e exige `TotalErrors == 5` com `TopServices` na ordem `[("catalog", 2), ("orders", 2), ("auth", 1)]`.

---

## 5. Sua Missão Guiada (`MetricsPipeline.cs`)

Corrija `MetricsPipeline.SummarizeErrors(IEnumerable<MetricEvent> events)` em três passos:

1. **Filtre e materialize uma única vez**: Filtre `events` com `StatusCode >= 500` e chame `.ToList()` imediatamente para percorrer o `IEnumerable<MetricEvent>` **apenas uma vez**.
2. **Agrupe, projete e ordene**:
   - Agrupe a lista materializada por `Service` (`.GroupBy(...)`).
   - Projete cada grupo em `new ServiceErrorCount(group.Key, group.Count())`.
   - Ordene de forma decrescente por `ErrorCount` (`.OrderByDescending(...)`), desempate em ordem alfabética por `Service` usando `.ThenBy(..., StringComparer.Ordinal)` e materialize com `.ToList()`.
3. **Retorne o resumo**: Retorne `new MetricsSummary(errors.Count, topServices)` (`List<ServiceErrorCount>` já implementa `IReadOnlyList<ServiceErrorCount>`).
4. Clique em **Executar Testes** para confirmar enumeração única e ordenação determinística!
