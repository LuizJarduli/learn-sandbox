# `Task<T>` & `CancellationToken` vs Promises

In Node.js, `Promise<T>` runs on a single event loop and cancellation requires passing an `AbortSignal`. In `.NET`, `Task<T>` schedules continuations onto a multi-threaded **ThreadPool**:

- **Never block on async work (`task.Result` or `.Wait()`):** Blocking wastes ThreadPool worker threads and causes **thread pool starvation** under load. Always `await` end-to-end (`async Task<T>`).
- **Propagate `CancellationToken` everywhere:** Equivalent to `AbortSignal`—when an HTTP client disconnects or a timeout fires, `CancellationToken` cancels pending work immediately instead of burning CPU/DB capacity.
- **Parallel fan-out:** `Promise.all(items.map(...))` maps directly to `await Task.WhenAll(items.Select(...))`.

## Your Task (`BatchFetcher.cs`)

Fix `FetchAllAsync`:
1. Make it truly non-blocking (`await Task.WhenAll(...)`) rather than calling `.Result` sequentially.
2. Call `cancellationToken.ThrowIfCancellationRequested()` at entry and forward `cancellationToken` into `loader(id, cancellationToken)`.
3. Preserve input order in the returned `IReadOnlyList<string>`.
