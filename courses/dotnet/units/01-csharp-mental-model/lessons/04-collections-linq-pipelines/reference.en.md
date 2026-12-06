# Collections, `IEnumerable<T>` & Deferred LINQ: .NET 10 Reference

Quick-reference digest for .NET collection contracts, deferred vs immediate LINQ execution, `GroupBy`, and deterministic multi-key sorting.

---

## 1. Core Collection Contracts (`System.Collections.Generic`)

| Type / Interface | Mutability | Indexing (`[i]`) | `.Count` Complexity | Typical Role |
|---|---|---|---|---|
| `IEnumerable<T>` | Read-only forward stream | No | `O(n)` via `.Count()` (may re-enumerate!) | Lazy query pipelines, streaming inputs |
| `IReadOnlyCollection<T>` | Read-only | No | `O(1)` property | Countable read-only collections |
| `IReadOnlyList<T>` | Read-only | Yes | `O(1)` property | Public API / DTO return lists |
| `List<T>` | Mutable (`Add`, `Remove`) | Yes | `O(1)` property | Materialized in-memory working lists |
| `Dictionary<TKey, TValue>` | Mutable | By key (`[key]`) | `O(1)` lookup & count | Key-indexed lookup tables |
| `HashSet<T>` | Mutable | No | `O(1)` `.Contains(x)` | Deduplication and membership checks |

---

## 2. Deferred vs Immediate LINQ Operators (`System.Linq`)

| Execution Mode | Operators | When Work Runs |
|---|---|---|
| **Deferred (Streaming)** | `Where`, `Select`, `SelectMany`, `Take`, `Skip`, `Distinct` | Pulls one item at a time when iterated (`foreach` / `.ToList()`) |
| **Deferred (Buffering)** | `OrderBy`, `OrderByDescending`, `ThenBy`, `ThenByDescending`, `GroupBy` | Buffers elements on first iteration to sort or group |
| **Immediate (Materializing)** | `ToList`, `ToArray`, `ToDictionary`, `ToHashSet` | Executes pipeline immediately and caches concrete collection |
| **Immediate (Scalar)** | `Count`, `Any`, `First`, `FirstOrDefault`, `SingleOrDefault`, `Sum`, `Max` | Executes pipeline immediately to produce one result |

---

## 3. Single-Enumeration Materialize + `GroupBy` + Tie-Break Pattern

```csharp
public sealed record LogRow(string Endpoint, int DurationMs);
public sealed record EndpointStats(string Endpoint, int Hits);

public static IReadOnlyList<EndpointStats> SummarizeSlowCalls(
    IEnumerable<LogRow> rows,
    int thresholdMs)
{
    // 1. Materialize incoming IEnumerable<T> ONCE
    List<LogRow> slowCalls = rows
        .Where(r => r.DurationMs >= thresholdMs)
        .ToList();

    // 2. Group, project, and sort with deterministic Ordinal tie-breaker
    return slowCalls
        .GroupBy(r => r.Endpoint)
        .Select(g => new EndpointStats(g.Key, g.Count()))
        .OrderByDescending(s => s.Hits)
        .ThenBy(s => s.Endpoint, StringComparer.Ordinal)
        .ToList();
}
```

| `StringComparer` | Behavior | Use Case |
|---|---|---|
| `StringComparer.Ordinal` | Byte-level UTF-16 sort (`"A" < "a"`) | Deterministic technical IDs, service names, keys |
| `StringComparer.OrdinalIgnoreCase` | Case-insensitive byte-level sort | Case-insensitive codes, headers, SKUs |
| `StringComparer.CurrentCulture` | OS locale rules (varies across hosts) | User-facing UI lists only |

---

## 4. Production Gotchas

- **Multiple enumeration of `IEnumerable<T>`:** Calling `.Any()` or `.Count()` and then `.Select(...).ToList()` on an unmaterialized sequence iterates the source **twice** — re-running `yield return` generators, database queries, or failing on single-pass streams. Materialize once with `.ToList()`.
- **Chaining `.OrderBy()` instead of `.ThenBy()`:** `seq.OrderByDescending(x => x.Hits).OrderBy(x => x.Name)` **discards** the first sort! Always chain secondary keys with `.ThenBy(...)` or `.ThenByDescending(...)`.
- **`First()` vs `FirstOrDefault()` vs `SingleOrDefault()`:** `First()` throws `InvalidOperationException` on empty sequences; `SingleOrDefault()` throws if more than one match exists; `FirstOrDefault()` returns `default` (`null` for reference types) when empty.
