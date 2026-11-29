# Minimal APIs, `TypedResults` & Validação

No Express ou Hono, retornar `res.status(404)` não informa todas as respostas possíveis no tipo da rota. Nas Minimal APIs do ASP.NET Core, **`Results<T1, T2, ...>` + `TypedResults`** cria unions de resposta checadas em compilação e documenta o OpenAPI automaticamente — além de permitir testes unitários diretos do handler.

## Sua Tarefa (`OrderHandlers.cs`)

Implemente dois handlers:
1. `GetById(string id, IReadOnlyDictionary<string, OrderDto> store)`:
   - Retorne `TypedResults.ValidationProblem(...)` com chave `"id"` se `id` for vazio/espaços.
   - Retorne `TypedResults.NotFound()` se não existir em `store`.
   - Caso contrário retorne `TypedResults.Ok(order)`.
2. `Create(CreateOrderRequest request, IDictionary<string, OrderDto> store)`:
   - Valide `Sku` não vazio (`"sku"`) e `Amount > 0` (`"amount"`), retornando `TypedResults.ValidationProblem(errors)` se houver falhas.
   - Caso válido, salve em `store` e retorne `TypedResults.Created($"/orders/{request.Id}", order)`.
