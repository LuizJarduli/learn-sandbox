# Mini-Lab: Vertical-Slice Minimal API & DI Tests

Wire a complete vertical slice across three files (`TaskOptions.cs`, `TaskService.cs`, `TaskEndpoints.cs`) combining **DI registration**, **`IOptions<TaskOptions>`**, **`async`/`CancellationToken`**, and **`TypedResults`**:

1. **`TaskOptions.cs`:** Complete `AddTaskSlice(IServiceCollection services, int maxOpenTasks)` registering:
   - `IOptions<TaskOptions>` configured with `MaxOpenTasks = maxOpenTasks`
   - `InMemoryTaskRepository` as `Singleton`
   - `ITaskService` -> `TaskService` as `Scoped`
2. **`TaskService.cs`:** In `CreateAsync(string title, CancellationToken ct)`:
   - Guard blank `title` (`ArgumentException`) and respect `ct.ThrowIfCancellationRequested()`.
   - Reject creating a new task when open task count `>= _options.MaxOpenTasks` by throwing `InvalidOperationException`.
3. **`TaskEndpoints.cs`:** Implement `PostTask` returning `Results<Created<TaskItem>, ValidationProblem, Conflict<string>>` (`400` on blank title, `409 Conflict` on capacity exceeded, `201 Created` on success).
