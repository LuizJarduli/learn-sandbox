# DI Lifetimes & Captive Dependencies

`.NET` ships a built-in **Dependency Injection (DI)** container in every app. Choosing the right lifetime prevents subtle concurrency and memory bugs:

| Lifetime | Created when | Common use cases |
|---|---|---|
| **`Singleton`** | Once per application process | Config (`IOptions<T>`), `HttpClientFactory`, stateless caches, `ILogger` |
| **`Scoped`** | Once per HTTP request (or `CreateAsyncScope()`) | EF Core `DbContext`, request user context, Unit of Work |
| **`Transient`** | Every time a service is injected | Lightweight stateless mappers, validators |

## The Golden Rule: No Captive Dependencies

Never inject a **shorter-lived** service (`Scoped`) into a **longer-lived** service (`Singleton`). If a `Singleton` needs a `Scoped` service, inject `IServiceScopeFactory` and open a scope explicitly per operation.

Diagnose the three production DI scenarios below.
