# Minimal APIs, `TypedResults` & Validation

In Node/Express or Hono, returning `res.status(404).json(...)` doesn't tell TypeScript what every route branch can return. In ASP.NET Core Minimal APIs, **`Results<T1, T2, ...>` + `TypedResults`** gives you compile-time response unions **and** automatic OpenAPI status metadata—plus handlers are plain static functions you can unit-test directly without spinning up Kestrel.

## Your Task (`OrderHandlers.cs`)

Implement two endpoint handlers:
1. `GetById(string id, IReadOnlyDictionary<string, OrderDto> store)`:
   - Return `TypedResults.ValidationProblem(...)` with key `"id"` if `string.IsNullOrWhiteSpace(id)`.
   - Return `TypedResults.NotFound()` if `id` is not in `store`.
   - Otherwise return `TypedResults.Ok(order)`.
2. `Create(CreateOrderRequest request, IDictionary<string, OrderDto> store)`:
   - Collect validation errors into `Dictionary<string, string[]>` for blank `Sku` (`"sku"`) and `Amount <= 0` (`"amount"`). If any exist, return `TypedResults.ValidationProblem(errors)`.
   - Otherwise store `new OrderDto(request.Id, request.Sku.Trim(), request.Amount)` and return `TypedResults.Created($"/orders/{request.Id}", order)`.
