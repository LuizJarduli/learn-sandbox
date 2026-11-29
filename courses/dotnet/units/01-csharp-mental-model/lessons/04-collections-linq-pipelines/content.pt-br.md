# Coleções, `IEnumerable<T>` & LINQ Lazy

Em JavaScript, `items.filter(...).map(...)` aloca arrays intermediários imediatamente. Em C#, **encadeamentos LINQ sobre `IEnumerable<T>` são lazy (adiados)**: nada executa até você iterar (`foreach`), chamar `.Count()` ou materializar (`.ToList()`, `.ToArray()`).

Chamar `.Any()` e depois `.Sum()` em um `IEnumerable<T>` não materializado **executa o iterador de origem duas vezes** — um bug clássico com cursores de banco ou streams.

## Sua Tarefa (`MetricsPipeline.cs`)

Em `SummarizeErrors(IEnumerable<MetricEvent> events)`:
1. Filtre eventos com `StatusCode >= 500` e **materialize uma única vez** em uma lista para enumerar o `IEnumerable<MetricEvent>` **apenas 1 vez**.
2. Agrupe por `Service`, calcule `Count` e ordene de forma decrescente por `Count` (desempatando por `Service` crescente).
3. Retorne `MetricsSummary(TotalErrors, TopServices)`.
