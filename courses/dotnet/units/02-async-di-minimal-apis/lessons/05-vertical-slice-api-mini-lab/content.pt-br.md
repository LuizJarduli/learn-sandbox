# Mini-Lab: Minimal API em Fatia Vertical & Testes de DI

## Por Que Isso Importa em um Time Real

APIs `.NET` em produção raramente falham dentro de uma função isolada — elas quebram nas **costuras** onde lifetimes de DI, configuração via `IOptions<T>`, regras de negócio assíncronas com `CancellationToken` e mapeamento de status HTTP se encontram. Organizar uma feature como uma **fatia vertical** (opções + registro de DI + serviço assíncrono + handler de Minimal API) mantém tudo coeso e permite testar a fatia inteira de ponta a ponta em uma `ServiceCollection` real com `validateScopes: true` em milissegundos — pegando erros de lifetime e de status HTTP muito antes do deploy.

## Guia de Sintaxe e Conceitos

Este mini-lab reúne tudo da Unidade 02 em uma única fatia vertical. Compare cada peça de um módulo Express/Fastify com o equivalente em `.NET`:

| Módulo Express / Fastify | Fatia Vertical em .NET | Papel |
|---|---|---|
| Helper `registerTasksFeature(app, cfg)` | `AddTaskSlice(this IServiceCollection services, int max)` | **Extension method** (o parâmetro `this` permite chamar `services.AddTaskSlice(2)`) |
| Objeto de configuração da feature | `services.Configure<TaskOptions>(o => o.MaxOpenTasks = max)` | Registra `IOptions<TaskOptions>` no DI |
| Store compartilhado + serviço por request | `AddSingleton<InMemoryTaskRepository>()` + `AddScoped<ITaskService, TaskService>()` | Compartilha estado com segurança entre escopos mantendo o serviço isolado por request |
| Handler `async` tratando erro de domínio | `async Task<Results<Created<TaskItem>, ValidationProblem, Conflict<string>>>` | Mapeia entrada vazia → `400`, limite excedido → `409`, sucesso → `201` |
| Setup de teste de integração | `services.BuildServiceProvider(validateScopes: true)` + `provider.CreateScope()` | Valida lifetimes de DI e isolamento de escopo sem subir o Kestrel |

Veja a anatomia de uma fatia vertical usando extension method, `services.Configure<T>` e handler `async` com `TypedResults`:

```csharp
// 1. Extension method em IServiceCollection (classe estática + `this` no 1º parâmetro)
public static class BookingSliceRegistration
{
    public static IServiceCollection AddBookingSlice(this IServiceCollection services, int maxActive)
    {
        services.Configure<BookingOptions>(opts => opts.MaxActive = maxActive);
        services.AddSingleton<InMemoryBookingRepo>();           // store em memória compartilhado
        services.AddScoped<IBookingService, BookingService>();  // nova instância por escopo/request
        return services;                                        // retorna services para encadeamento
    }
}

// 2. Handler async de Minimal API mapeando exceção de domínio para TypedResults
public static async Task<Results<Created<Booking>, ValidationProblem, Conflict<string>>> PostBooking(
    CreateBookingInput input,
    IBookingService service,
    CancellationToken ct)
{
    if (string.IsNullOrWhiteSpace(input.GuestName))
    {
        return TypedResults.ValidationProblem(new Dictionary<string, string[]>
        {
            ["guestName"] = ["Guest name is required."],
        });
    }

    try
    {
        var created = await service.BookAsync(input.GuestName, ct);
        return TypedResults.Created($"/bookings/{created.Id}", created);
    }
    catch (InvalidOperationException ex)
    {
        return TypedResults.Conflict(ex.Message); // HTTP 409 Conflict com mensagem
    }
}
```

## Alerta Sênior (Pegadinha de Produção)

> **Sinal Vermelho #1 em Code Review: Inverter `Singleton` e `Scoped` dentro da fatia vertical**
> Registrar `ITaskService` como `Singleton` quebra o isolamento por requisição (e vira uma captive dependency instantaneamente assim que um `DbContext` `Scoped` entrar no construtor). Por outro lado, registrar o repositório em memória como `Scoped` cria um dicionário vazio novo a cada escopo, zerando silenciosamente o limite de tarefas abertas! Sempre teste seu DI com `validateScopes: true` e valide `Assert.NotSame(service1, service2)` entre escopos.
>
> ```csharp
> // ❌ Evite: serviço como Singleton (compartilhado) ou repositório como Scoped (perde dados!)
> services.AddScoped<InMemoryTaskRepository>();
> services.AddSingleton<ITaskService, TaskService>();
>
> // ✅ Prefira: repositório thread-safe como Singleton, serviço por request como Scoped
> services.AddSingleton<InMemoryTaskRepository>();
> services.AddScoped<ITaskService, TaskService>();
> ```

## Tour Guiado pelo Workspace Inicial

Você tem **três arquivos editáveis** compondo a fatia vertical completa, mais a suíte xUnit:

- **`TaskOptions.cs`**: Define `TaskOptions` (`MaxOpenTasks`) e `TaskSliceRegistration.AddTaskSlice(this IServiceCollection services, int maxOpenTasks)`, atualmente um stub que apenas retorna `services`.
- **`TaskService.cs`**: Já fornece `TaskItem`, o `InMemoryTaskRepository` thread-safe (`CountOpenAsync`, `SaveAsync` com `ConcurrentDictionary`) e `ITaskService`. `TaskService` já injeta `InMemoryTaskRepository` e `IOptions<TaskOptions>`, mas `CreateAsync(string title, CancellationToken ct)` retorna um stub fixo.
- **`TaskEndpoints.cs`**: Define `CreateTaskInput(string Title)` e `TaskEndpoints.PostTask(...)`, atualmente retornando um `ValidationProblem` vazio com `Task.FromResult`.
- **`TodoSliceTests.cs`** (suíte xUnit somente leitura):
  - `TaskSlice_WiresDiEnforcesLimitAndReturnsTypedResults` registra `AddTaskSlice(maxOpenTasks: 2)`, monta o container com `validateScopes: true`, testa título em branco → `ValidationProblem`, `"  Wire DI  "` → `Created<TaskItem>` com título aparado `"Wire DI"`, abre um segundo escopo conferindo `Assert.NotSame(service1, service2)`, cria a 2ª tarefa (`Created<TaskItem>`) e confirma que a 3ª retorna `Conflict<string>`.
  - `TaskService_RespectsCancellationToken` cancela um `CancellationTokenSource` e exige `OperationCanceledException` em `CreateAsync`.

## Sua Missão Guiada

Conecte os três arquivos da fatia vertical nesta ordem:

1. **`TaskOptions.cs`**: Dentro de `AddTaskSlice`, configure `TaskOptions` com `services.Configure<TaskOptions>(...)` definindo `MaxOpenTasks = maxOpenTasks`, registre `InMemoryTaskRepository` como `Singleton`, registre `ITaskService` → `TaskService` como `Scoped` e retorne `services`.
2. **`TaskService.cs`**: Torne `CreateAsync` `async`. Chame `ct.ThrowIfCancellationRequested()`, lance `ArgumentException` se `title` estiver em branco, aguarde `await _repository.CountOpenAsync(ct)` e lance `InvalidOperationException` se `openCount >= _options.MaxOpenTasks`. Caso contrário, crie um `TaskItem` com ID único (ex.: `Guid.NewGuid().ToString("N")[..8]`) e `title.Trim()`, salve com `await _repository.SaveAsync(item, ct)` e retorne o item.
3. **`TaskEndpoints.cs`**: Torne `PostTask` `async`. Retorne `TypedResults.ValidationProblem(...)` se `input.Title` estiver vazio; senão chame `await service.CreateAsync(input.Title, ct)` dentro de um `try/catch (InvalidOperationException ex)`, retornando `TypedResults.Created($"/tasks/{created.Id}", created)` no sucesso e `TypedResults.Conflict(ex.Message)` quando o limite for atingido.
4. Execute os testes e confirme que ambos os testes de `TodoSliceTests` passam com `validateScopes: true`.
