# Collections, `IEnumerable<T>` & Deferred LINQ

In JavaScript, `items.filter(...).map(...)` allocates intermediate arrays immediately. In C#, **`IEnumerable<T>` LINQ chains are lazy**: nothing runs until you iterate (`foreach`), call `.Count()`, or materialize (`.ToList()`, `.ToArray()`).

Calling `.Any()` and then `.Sum()` on an unmaterialized `IEnumerable<T>` **executes the source iterator twice**—a classic bug when the source wraps a database cursor, file stream, or stateful generator.

## Your Task (`MetricsPipeline.cs`)

In `SummarizeErrors(IEnumerable<MetricEvent> events)`:
1. Filter events with `StatusCode >= 500` and **materialize once** into a `List<MetricEvent>` so the input `IEnumerable<MetricEvent>` is enumerated **only once**.
2. Group by `Service`, compute `Count`, and order descending by `Count` (then ascending by `Service` on ties).
3. Return `MetricsSummary(TotalErrors, TopServices)`.
