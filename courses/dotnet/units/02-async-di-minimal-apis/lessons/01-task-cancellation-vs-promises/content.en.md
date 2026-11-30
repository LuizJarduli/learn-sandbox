# `Task<T>` & `CancellationToken` vs Promises

## Why This Matters on a Real Team

In Node.js, a `Promise<T>` runs on a single event loop; blocking CPU stalls the whole process. In `.NET`, ASP.NET Core schedules requests and async continuations across a shared **ThreadPool**. When someone calls `.Result` or `.Wait()` on a `Task` (known as **sync-over-async**), a ThreadPool worker sits frozen waiting for I/O instead of serving other requests. Under a traffic spike, the pool runs out of workers, latency explodes, and healthy endpoints time out (**thread pool starvation**). Worse, if you ignore `CancellationToken`, your API keeps running SQL queries and HTTP calls long after the client closed the tab or a gateway timeout already fired.

## Syntax & Concept Walkthrough

Think of `Task<T>` as C#'s `Promise<T>` and `CancellationToken` as `AbortSignal`—with a few syntax rules that differ from TypeScript:

| JavaScript / TypeScript | C# / .NET | What to Remember |
|---|---|---|
| `async function(): Promise<T>` | `async Task<T>` | `async` lets you `await` and auto-wraps return values in `Task<T>` |
| `Promise.all(ids.map(fn))` | `await Task.WhenAll(ids.Select(fn))` | Starts all tasks concurrently and preserves input order |
| `AbortSignal` | `CancellationToken` | Value type (`struct`); default is `CancellationToken.None` (never `null`) |
| `signal.throwIfAborted()` | `ct.ThrowIfCancellationRequested()` | Throws `OperationCanceledException` immediately when canceled |
| `new AbortController()` | `new CancellationTokenSource()` | Owns `.Token` and `.Cancel()`; always dispose with `using` |
| `Promise.resolve(value)` | `Task.FromResult(value)` | Only needed in non-`async` methods returning an already-computed value |

Here is how those pieces fit together in an async batch helper:

```csharp
// Func<string, CancellationToken, Task<string>> is C#'s type for:
// (id: string, signal: AbortSignal) => Promise<string>
public static async Task<IReadOnlyList<string>> LoadUsersAsync(
    IReadOnlyList<string> userIds,
    Func<string, CancellationToken, Task<string>> fetchUser,
    CancellationToken cancellationToken = default) // optional, defaults to CancellationToken.None
{
    // 1. Fail fast before kicking off any I/O if the caller already canceled
    cancellationToken.ThrowIfCancellationRequested();

    // 2. Project each ID into an in-flight Task<string> (forward the token!)
    IEnumerable<Task<string>> pendingTasks =
        userIds.Select(id => fetchUser(id, cancellationToken));

    // 3. Await all tasks concurrently; Task.WhenAll returns string[] in input order
    //    (string[] already implements IReadOnlyList<string>)
    return await Task.WhenAll(pendingTasks);
}
```

Notice two subtle details that trip up TypeScript developers:
1. **`ids.Select(...)` is lazy**—each `loader` call only begins when `Task.WhenAll(...)` enumerates the sequence, launching all tasks before awaiting their completion.
2. **An `async` method does not need `Task.FromResult(...)`.** Once you add the `async` modifier, `return await Task.WhenAll(tasks);` unwraps `string[]` and returns `Task<IReadOnlyList<string>>` cleanly.

## Senior Watch-Out (Production Gotcha)

> **PR Review Red Flag #1: Sync-over-async (`.Result` / `.Wait()`) & dropped tokens**
> Never block on a `Task` with `.Result` or `.Wait()`, and never replace an incoming `cancellationToken` with `CancellationToken.None`. Also watch out for `await` inside a `foreach` loop when you actually want concurrency—it won't block a thread, *but* it runs every call one after another instead of in parallel.
>
> ```csharp
> // ❌ Avoid: pins a ThreadPool thread per item, runs sequentially, ignores cancellation
> foreach (var orderId in orderIds)
> {
>     results.Add(fetchOrderAsync(orderId, CancellationToken.None).Result);
> }
>
> // ✅ Prefer: fail fast on cancellation, fan out concurrently, await end-to-end
> ct.ThrowIfCancellationRequested();
> var pending = orderIds.Select(orderId => fetchOrderAsync(orderId, ct));
> return await Task.WhenAll(pending);
> ```

## Guided Tour of the Starter Workspace

Open the files in the workspace pane to see what is wired up:

- **`BatchFetcher.cs`** (editable): Contains `public static class BatchFetcher` and `FetchAllAsync(IReadOnlyList<string> ids, Func<string, CancellationToken, Task<string>> loader, CancellationToken cancellationToken = default)`. Right now it is **not** `async`, loops sequentially using `.Result`, passes `CancellationToken.None`, and wraps the list with `Task.FromResult`.
- **`BatchFetcherTests.cs`** (read-only xUnit suite):
  - `FetchAllAsync_RunsConcurrentlyAndPreservesOrder` invokes `FetchAllAsync` with `["a", "b", "c"]` and a 35 ms `Task.Delay`, asserting both exact output order `["val:a", "val:b", "val:c"]` **and** `maxConcurrent >= 2` (proving genuine parallel execution).
  - `FetchAllAsync_RespectsCancellationToken` cancels a `CancellationTokenSource` before calling `FetchAllAsync` and asserts an `OperationCanceledException` is thrown.

## Your Guided Mission

Refactor `BatchFetcher.FetchAllAsync` in `BatchFetcher.cs` without changing its public signature:

1. Add the `async` modifier to `FetchAllAsync` so you can `await` directly instead of returning `Task.FromResult`.
2. Call `cancellationToken.ThrowIfCancellationRequested()` at the top of the method so already-canceled callers exit immediately.
3. Replace the `foreach` + `.Result` loop with a LINQ `.Select(...)` projection that calls `loader(id, cancellationToken)`—making sure `cancellationToken` is forwarded instead of `CancellationToken.None`.
4. Await all projected tasks together with `await Task.WhenAll(...)` and return the result directly (input order is preserved automatically).
5. Run the tests and confirm both concurrency and cancellation checks pass.
