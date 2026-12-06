# Coleções, `IEnumerable<T>` e LINQ Lazy: Referência .NET 10

Resumo de referência rápida para contratos de coleção em .NET, execução adiada (deferred) vs imediata no LINQ, `GroupBy` e ordenação determinística com desempate.

---

## 1. Contratos Essenciais de Coleções (`System.Collections.Generic`)

| Tipo / Interface | Mutabilidade | Indexação (`[i]`) | Complexidade de `.Count` | Papel Típico |
|---|---|---|---|---|
| `IEnumerable<T>` | Fluxo somente leitura | Não | `O(n)` via `.Count()` (pode re-enumerar!) | Pipelines lazy e entradas em streaming |
| `IReadOnlyCollection<T>` | Somente leitura | Não | Propriedade `O(1)` | Coleções contáveis somente leitura |
| `IReadOnlyList<T>` | Somente leitura | Sim | Propriedade `O(1)` | Listas retornadas em APIs públicas / DTOs |
| `List<T>` | Mutável (`Add`, `Remove`) | Sim | Propriedade `O(1)` | Listas materializadas em memória |
| `Dictionary<TKey, TValue>` | Mutável | Por chave (`[key]`) | Busca e contagem `O(1)` | Tabelas de lookup indexadas por chave |
| `HashSet<T>` | Mutável | Não | `.Contains(x)` em `O(1)` | Deduplicação e checagem de pertinência |

---

## 2. Operadores LINQ: Execução Adiada vs Imediata (`System.Linq`)

| Modo de Execução | Operadores | Quando Executa |
|---|---|---|
| **Deferred (Streaming)** | `Where`, `Select`, `SelectMany`, `Take`, `Skip`, `Distinct` | Puxa um item por vez ao iterar (`foreach` / `.ToList()`) |
| **Deferred (Buffering)** | `OrderBy`, `OrderByDescending`, `ThenBy`, `ThenByDescending`, `GroupBy` | Faz buffer na primeira iteração para ordenar ou agrupar |
| **Imediata (Materialização)** | `ToList`, `ToArray`, `ToDictionary`, `ToHashSet` | Executa o pipeline na hora e guarda a coleção em memória |
| **Imediata (Escalar)** | `Count`, `Any`, `First`, `FirstOrDefault`, `SingleOrDefault`, `Sum`, `Max` | Executa o pipeline na hora para retornar um único valor |

---

## 3. Materialização Única + `GroupBy` + Desempate Determinístico

```csharp
public sealed record LogRow(string Endpoint, int DurationMs);
public sealed record EndpointStats(string Endpoint, int Hits);

public static IReadOnlyList<EndpointStats> SummarizeSlowCalls(
    IEnumerable<LogRow> rows,
    int thresholdMs)
{
    // 1. Materialize o IEnumerable<T> recebido UMA ÚNICA VEZ
    List<LogRow> slowCalls = rows
        .Where(r => r.DurationMs >= thresholdMs)
        .ToList();

    // 2. Agrupe, projete e ordene com desempate determinístico Ordinal
    return slowCalls
        .GroupBy(r => r.Endpoint)
        .Select(g => new EndpointStats(g.Key, g.Count()))
        .OrderByDescending(s => s.Hits)
        .ThenBy(s => s.Endpoint, StringComparer.Ordinal)
        .ToList();
}
```

| `StringComparer` | Comportamento | Caso de Uso |
|---|---|---|
| `StringComparer.Ordinal` | Ordenação exata por código UTF-16 (`"A" < "a"`) | IDs técnicos, nomes de serviços, chaves determinísticas |
| `StringComparer.OrdinalIgnoreCase` | Ordenação exata ignorando maiúsculas/minúsculas | Códigos, headers HTTP, SKUs |
| `StringComparer.CurrentCulture` | Regras da cultura do SO (varia entre máquinas) | Apenas listas exibidas para usuário final |

---

## 4. Armadilhas Comuns de Produção

- **Enumeração múltipla de `IEnumerable<T>`:** Chamar `.Any()` ou `.Count()` e depois `.Select(...).ToList()` sobre a mesma sequência não materializada percorre a fonte **duas vezes** — reexecutando geradores `yield return`, queries de banco ou falhando em streams de leitura única. Materialize uma vez com `.ToList()`.
- **Encadear `.OrderBy()` no lugar de `.ThenBy()`:** `seq.OrderByDescending(x => x.Hits).OrderBy(x => x.Name)` **sobrescreve** a primeira ordenação! Sempre use `.ThenBy(...)` ou `.ThenByDescending(...)` para critérios secundários.
- **`First()` vs `FirstOrDefault()` vs `SingleOrDefault()`:** `First()` lança `InvalidOperationException` em sequência vazia; `SingleOrDefault()` lança exceção se houver mais de um item; `FirstOrDefault()` retorna `default` (`null` para reference types) quando vazio.
