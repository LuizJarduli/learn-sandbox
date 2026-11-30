# Collections, `IEnumerable<T>` & Deferred LINQ

## 1. Why This Matters on a Real Team

If you come from JavaScript, chaining `.filter().map()` allocates a fresh array at every step, so running `.length` and then `.map()` over the result is harmless. In C#, **LINQ pipelines over `IEnumerable<T>` are lazy (deferred)** — they store a query recipe instead of results. That means checking `.Count()` and then iterating the same unmaterialized query executes the upstream source **twice**, which in production can re-query a database, re-read a network stream, or duplicate side effects! Mastering deferred execution and materialization is one of the highest-signal skills in `.NET` code reviews.

---

## 2. Syntax & Concept Walkthrough

### Collections & LINQ: JS/TS Arrays → C# 13

| Concept | TypeScript / JS | C# 13 / `.NET 10` | Execution / Behavior |
|---|---|---|---|
| Lazy sequence contract | `Iterable<T>` / generator | **`IEnumerable<T>`** | Forward-only stream; **lazy** until iterated |
| Mutable in-memory list | `T[]` | **`List<T>`** | Concrete array-backed list; O(1) `.Count` property |
| Read-only list contract | `readonly T[]` | **`IReadOnlyList<T>`** | Callers can read & index, never `.Add()` (`List<T>` implements it!) |
| Filter | `.filter(x => ...)` | **`.Where(x => ...)`** | **Deferred** (runs nothing yet!) |
| Transform / map | `.map(x => ...)` | **`.Select(x => ...)`** | **Deferred** (runs nothing yet!) |
| Group by key | Manual `reduce` / `Map` | **`.GroupBy(x => x.Key)`** | **Deferred**; each group exposes `.Key` and `.Count()` |
| Sort + tie-break | `.sort(...)` (mutates!) | **`.OrderByDescending(...).ThenBy(...)`** | **Deferred** & non-mutating |
| Materialize into memory | Already eager | **`.ToList()` / `.ToArray()`** | **Immediate** — runs the pipeline once and caches items |

### Deferred vs Immediate Execution

C# lambdas look just like JS arrow functions (`e => e.StatusCode >= 500`), and `<ImplicitUsings>enable</ImplicitUsings>` automatically imports `System.Linq`. Watch the crucial difference between building a query and executing it:

```csharp
// Suppose `logs` is a streaming IEnumerable<LogEntry> (e.g., yield return or DB reader)

// 1. DEFERRED: ZERO items have been read from `logs` yet!
IEnumerable<LogEntry> failures = logs.Where(entry => entry.IsError);

// 2. IMMEDIATE: `.ToList()` pulls through `logs` ONCE and stores matches in memory
List<LogEntry> materialized = logs
    .Where(entry => entry.IsError)
    .ToList();

// Now `materialized.Count` is an O(1) property read — `logs` is NEVER touched again!
int total = materialized.Count;
```

### Grouping, Projecting & Multi-Key Sorting

Once you have a materialized `List<T>`, you can cleanly group, summarize, and sort with deterministic tie-breaking:

```csharp
var summary = materialized
    .GroupBy(entry => entry.Category) // Produces groups with `.Key` and items
    .Select(group => new CategoryTotal(
        group.Key,                    // The grouping key (e.g., "payments")
        group.Count()))               // Number of items in this group
    .OrderByDescending(item => item.Count)
    .ThenBy(item => item.Category, StringComparer.Ordinal) // Alphabetical tie-breaker!
    .ToList();
```

Two important details seniors always check:
- Use **`.ThenBy(...)`** for a secondary sort key — chaining a second `.OrderBy(...)` **overwrites** the first sort!
- Pass **`StringComparer.Ordinal`** when sorting technical identifiers (like service names) so alphabetical order never shifts across OS locales.

---

## 3. Senior Watch-Out (Production Gotcha)

> **Accidental Multiple Enumeration of `IEnumerable<T>`**
> Calling `.Count()` (or `.Any()`) and then `.Select(...).ToList()` on the same unmaterialized `IEnumerable<T>` walks the upstream iterator **twice**. If that input is a `yield return` stream, a database reader, or a paginated API cursor, you just doubled your I/O — or worse, crashed on a stream that can only be read once!
>
> ```csharp
> // ❌ Avoid: `events` is enumerated TWICE (once by .Count(), once by .ToList())
> var errors = events.Where(e => e.StatusCode >= 500);
> var total = errors.Count();
> var list = errors.Select(e => e.Service).ToList();
>
> // ✅ Prefer: materialize ONCE with .ToList(), then reuse the concrete List<T>
> var errors = events.Where(e => e.StatusCode >= 500).ToList();
> var total = errors.Count; // O(1) property, zero re-enumeration!
> ```

---

## 4. Guided Tour of the Starter Workspace

Open `MetricsPipeline.cs` on the right:
- Three `sealed record` types are already defined for you: `MetricEvent(string Service, int StatusCode)`, `ServiceErrorCount(string Service, int ErrorCount)`, and `MetricsSummary(int TotalErrors, IReadOnlyList<ServiceErrorCount> TopServices)`.
- **`MetricsPipeline.SummarizeErrors(IEnumerable<MetricEvent> events)`** currently holds the buggy starter code: it leaves `errors` unmaterialized, calls `errors.Count()` and `errors.Select(...).ToList()` separately (enumerating `events` twice), and skips grouping and sorting.
- **`MetricsPipelineTests.cs`** verifies two key behaviors with xUnit `[Fact]` tests:
  1. `SummarizeErrors_EnumeratesInputOnlyOnce`: passes a `yield return` generator that counts how many times it is iterated and asserts `enumerations == 1` and `TotalErrors == 2`.
  2. `SummarizeErrors_GroupsAndOrdersDescendingWithAlphabeticalTieBreak`: feeds 6 mixed 200/5xx events and asserts `TotalErrors == 5` with `TopServices` ordered as `[("catalog", 2), ("orders", 2), ("auth", 1)]`.

---

## 5. Your Guided Mission (`MetricsPipeline.cs`)

Fix `MetricsPipeline.SummarizeErrors(IEnumerable<MetricEvent> events)` in three clean steps:

1. **Filter & materialize once**: Filter `events` for `StatusCode >= 500` and immediately call `.ToList()` so the incoming `IEnumerable<MetricEvent>` is walked **only once**.
2. **Group, project, and sort**:
   - Group the materialized error list by `Service` (`.GroupBy(...)`).
   - Project each group into `new ServiceErrorCount(group.Key, group.Count())`.
   - Sort descending by `ErrorCount` (`.OrderByDescending(...)`), then break ties alphabetically by `Service` using `.ThenBy(..., StringComparer.Ordinal)`, and materialize with `.ToList()`.
3. **Return the summary**: Return `new MetricsSummary(errors.Count, topServices)` (since `List<ServiceErrorCount>` satisfies `IReadOnlyList<ServiceErrorCount>`).
4. Click **Run Tests** to confirm single enumeration and exact tie-broken ordering!
