# Reference: `Task<T>`, `Task.WhenAll` & `CancellationToken`

**Namespaces:** `System.Threading`, `System.Threading.Tasks`, `System.Linq`

## Core Async & Cancellation APIs

| Member | Signature / Purpose | Notes |
|---|---|---|
| `Task` | Represents an async operation with no return value | Use `Task.CompletedTask` for synchronous fast paths |
| `Task<TResult>` | Represents an async operation producing `TResult` | Use `Task.FromResult(val)` only in non-`async` methods |
| `Task.WhenAll` | `Task<T[]> WhenAll<T>(IEnumerable<Task<T>> tasks)` | Awaits all tasks concurrently; preserves input order |
| `Task.WhenAny` | `Task<Task<T>> WhenAny<T>(IEnumerable<Task<T>> tasks)` | Completes when the first task finishes (races/timeouts) |
| `Task.Delay` | `Task Delay(TimeSpan delay, CancellationToken ct)` | Non-blocking timer; throws `TaskCanceledException` on cancel |
| `CancellationToken` | Value type (`struct`); default is `CancellationToken.None` | Pass as last parameter (`ct = default`) to all async APIs |
| `ThrowIfCancellationRequested()` | `void ThrowIfCancellationRequested()` | Throws `OperationCanceledException` immediately if canceled |
| `CancellationTokenSource` | Owns `.Token`, `.Cancel()`, `.CancelAfter(TimeSpan)` | Always dispose (`using`); implements `IDisposable` |

## JS/TS `Promise<T>` to .NET `Task<T>` Mapping

| JavaScript / TypeScript | .NET / C# | Key Behavioral Difference |
|---|---|---|
| `async () => Promise<T>` | `async Task<T>` | Method executes synchronously up to the first incomplete `await` |
| `Promise.all(items.map(fn))` | `await Task.WhenAll(items.Select(fn))` | `Select` is lazy; `WhenAll` materializes and starts all tasks together |
| `Promise.race(...)` | `await Task.WhenAny(...)` | Returns the winning `Task`, which you must still `await` |
| `AbortSignal` | `CancellationToken` | Struct (never `null`); cooperative—must be forwarded down |
| `signal.throwIfAborted()` | `ct.ThrowIfCancellationRequested()` | Standard cooperative cancellation check |
| `AbortSignal.any([a, b])` | `CancellationTokenSource.CreateLinkedTokenSource(a, b)` | Links multiple tokens (e.g., HTTP request abort + timeout) |

## Copy-Pasteable Patterns

### 1. Cooperative Fan-Out with `Task.WhenAll` and `CancellationToken`

```csharp
using System.Threading;
using System.Threading.Tasks;

public sealed class PriceQuoteAggregator
{
    public static async Task<IReadOnlyList<decimal>> FetchQuotesAsync(
        IReadOnlyList<string> skuCodes,
        Func<string, CancellationToken, Task<decimal>> quoteProvider,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (skuCodes.Count == 0)
        {
            return [];
        }

        // Project lazily; Task.WhenAll enumerates and launches all tasks concurrently
        IEnumerable<Task<decimal>> pending =
            skuCodes.Select(sku => quoteProvider(sku, cancellationToken));

        // Returns decimal[] in the exact order of skuCodes
        return await Task.WhenAll(pending);
    }
}
```

### 2. Linking Request Cancellation with a Per-Call Timeout

```csharp
using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(3));
using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(
    httpContext.RequestAborted,
    timeoutCts.Token);

try
{
    var quotes = await PriceQuoteAggregator.FetchQuotesAsync(
        skus, client.GetQuoteAsync, linkedCts.Token);
}
catch (OperationCanceledException) when (httpContext.RequestAborted.IsCancellationRequested)
{
    // Client disconnected — exit quietly without logging an error spike
}
```

## Common Production Gotchas

- **Sync-over-async (`.Result` / `.Wait()` / `.GetAwaiter().GetResult()`):** Blocks a ThreadPool worker waiting for I/O, causing **thread pool starvation** and cascading timeouts under load. Always `await` end-to-end.
- **Accidental sequential `await` in a loop:** Writing `await FetchAsync(id, ct)` inside `foreach` does not block a thread, but it serializes independent network calls instead of running them concurrently with `Task.WhenAll`.
- **Swallowing or replacing `CancellationToken`:** Passing `CancellationToken.None` instead of the caller's token wastes database connections and external API quota after a client disconnects.
- **`async void` methods:** Exceptions thrown in `async void` crash the process instead of faulting a `Task`. Use `async Task` everywhere (except UI event handlers).
- **Throwing `OperationCanceledException` vs `TaskCanceledException`:** `TaskCanceledException` inherits from `OperationCanceledException`; always catch or assert `OperationCanceledException`.
