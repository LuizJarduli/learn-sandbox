# Mini-Lab: Minimal API em Fatia Vertical & Testes de DI

Conecte uma fatia vertical completa em três arquivos (`TaskOptions.cs`, `TaskService.cs`, `TaskEndpoints.cs`) unindo **registro de DI**, **`IOptions<TaskOptions>`**, **`async`/`CancellationToken`** e **`TypedResults`**:

1. **`TaskOptions.cs`:** Complete `AddTaskSlice(IServiceCollection services, int maxOpenTasks)` registrando:
   - `IOptions<TaskOptions>` com `MaxOpenTasks = maxOpenTasks`
   - `InMemoryTaskRepository` como `Singleton`
   - `ITaskService` -> `TaskService` como `Scoped`
2. **`TaskService.cs`:** Em `CreateAsync(string title, CancellationToken ct)`:
   - Valide `title` não vazio (`ArgumentException`) e `ct.ThrowIfCancellationRequested()`.
   - Lance `InvalidOperationException` se o total de tarefas abertas for `>= _options.MaxOpenTasks`.
3. **`TaskEndpoints.cs`:** Implemente `PostTask` retornando `Results<Created<TaskItem>, ValidationProblem, Conflict<string>>` (`400` para título vazio, `409 Conflict` para capacidade excedida, `201 Created` no sucesso).
