# `Task<T>` & `CancellationToken` vs Promises

Em Node.js, `Promise<T>` roda em um event loop single-thread e cancelamento usa `AbortSignal`. No `.NET`, `Task<T>` agenda continuações em um **ThreadPool** multi-thread:

- **Nunca bloqueie chamadas assíncronas (`.Result` ou `.Wait()`):** Isso prende threads do pool e causa **thread pool starvation** sob carga. Sempre propague `async`/`await`.
- **Propague `CancellationToken`:** Equivalente ao `AbortSignal` — se o cliente HTTP desconectar ou der timeout, o trabalho é cancelado imediatamente.
- **Fan-out em paralelo:** `Promise.all(...)` equivale a `await Task.WhenAll(...)`.

## Sua Tarefa (`BatchFetcher.cs`)

Corrija `FetchAllAsync`:
1. Substitua o loop sequencial com `.Result` por execução paralela com `await Task.WhenAll(...)`.
2. Chame `cancellationToken.ThrowIfCancellationRequested()` no início e repasse `cancellationToken` para `loader(id, cancellationToken)`.
3. Preserve a ordem dos IDs no `IReadOnlyList<string>` retornado.
