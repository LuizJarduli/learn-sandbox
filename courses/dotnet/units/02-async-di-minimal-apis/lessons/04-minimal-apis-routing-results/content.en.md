# Minimal APIs, TypedResults & Validation

## Why This Matters on a Real Team

In Express, handlers call `res.status(404).json(...)` imperatively, so TypeScript cannot guarantee which status codes an endpoint can actually return—and OpenAPI docs quickly drift out of sync with the code. ASP.NET Core **Minimal APIs** pair lightweight route handlers with **`TypedResults`** and union return types like `Results<Ok<OrderDto>, NotFound, ValidationProblem>`. That single return signature gives you compile-time verification of every HTTP outcome, automatic OpenAPI/Swagger response metadata, and fast in-memory xUnit tests without booting a web server.

## Syntax & Concept Walkthrough

Compare how HTTP routing and typed responses look in Express/Fastify vs ASP.NET Core Minimal APIs:

| Express / Fastify | ASP.NET Core Minimal APIs | HTTP Outcome |
|---|---|---|
| `app.get('/orders/:id', fn)` | `app.MapGet("/orders/{id}", OrderHandlers.GetById)` | Route mapping with automatic parameter binding |
| `res.status(200).json(dto)` | `TypedResults.Ok(dto)` (`Ok<OrderDto>`) | `200 OK` with JSON body |
| `res.status(201).location(url).json(dto)` | `TypedResults.Created(url, dto)` (`Created<OrderDto>`) | `201 Created` + `Location` header + JSON body |
| `res.status(404).end()` | `TypedResults.NotFound()` (`NotFound`) | `404 Not Found` |
| `res.status(400).json({ errors })` | `TypedResults.ValidationProblem(errors)` (`ValidationProblem`) | `400 Bad Request` in RFC 9457 ProblemDetails format |
| TS union `Ok \| NotFound \| BadReq` | `Results<Ok<OrderDto>, NotFound, ValidationProblem>` | Strongly typed union; inspect `.Result` in unit tests |

Here is how a Minimal API group wires static handlers and how `Results<...>` + `TypedResults` work in C#:

```csharp
// Wiring routes in Program.cs
var orders = app.MapGroup("/orders");
orders.MapGet("/{id}", OrderHandlers.GetById);
orders.MapPost("/", OrderHandlers.Create);

// Handler returning a closed union of HTTP result types
public static Results<Ok<ProductDto>, NotFound, ValidationProblem> GetProduct(
    string code,
    IReadOnlyDictionary<string, ProductDto> catalog)
{
    if (string.IsNullOrWhiteSpace(code))
    {
        // Dictionary<string, string[]> maps field name -> array of error messages
        // C# 12 collection expression ["..."] creates string[] concisely
        var errors = new Dictionary<string, string[]>
        {
            ["code"] = ["Product code is required."],
        };
        return TypedResults.ValidationProblem(errors); // implicitly converts into Results<...>
    }

    // TryGetValue avoids throwing KeyNotFoundException on missing keys
    return catalog.TryGetValue(code, out var product)
        ? TypedResults.Ok(product)
        : TypedResults.NotFound();
}
```

Three C# details to keep in mind for this exercise:
1. **Implicit union conversion:** You never construct `Results<T1, T2, T3>` directly—just `return TypedResults.Ok(order);`, `TypedResults.NotFound();`, or `TypedResults.ValidationProblem(errors);` and the compiler verifies the type is listed in the return signature.
2. **Testing `Results<...>`:** In xUnit, the union exposes an `.Result` property holding the active concrete `IResult` (`Ok<OrderDto>`, `Created<OrderDto>`, `ValidationProblem`, `NotFound`), so `Assert.IsType<Created<OrderDto>>(response.Result)` checks both type and payload directly.
3. **`decimal` literals:** Money values in C# use `decimal` with the `m` suffix (`0m`, `99.50m`) to avoid binary floating-point rounding bugs.

## Senior Watch-Out (Production Gotcha)

> **PR Review Red Flag #1: Returning untyped `IResult` + `Results.*` instead of `TypedResults.*`**
> Returning plain `IResult` hides every possible status code from Swagger/OpenAPI and lets undocumented responses slip past the compiler. Worse, `Results.Ok(...)` returns an internal implementation type that makes direct handler unit tests awkward.
>
> ```csharp
> // ❌ Avoid: opaque return type — OpenAPI can't infer 200/400/404 and tests lose static typing
> public static IResult GetById(string id, IReadOnlyDictionary<string, OrderDto> store) =>
>     store.TryGetValue(id, out var order) ? Results.Ok(order) : Results.NotFound();
>
> // ✅ Prefer: explicit Results<...> union + TypedResults factory methods
> public static Results<Ok<OrderDto>, NotFound, ValidationProblem> GetById(
>     string id, IReadOnlyDictionary<string, OrderDto> store) => ...
> ```

## Guided Tour of the Starter Workspace

Inspect the two files on the right pane:

- **`OrderHandlers.cs`** (editable): Declares `OrderDto(string Id, string Sku, decimal Amount)`, `CreateOrderRequest(string Id, string Sku, decimal Amount)`, and `OrderHandlers` with stubbed `GetById` and `Create` methods already wearing their exact `Results<...>` return signatures.
- **`OrderHandlersTests.cs`** (read-only xUnit suite):
  - `GetById_ReturnsValidationProblemNotFoundAndOk` asserts `"  "` returns `ValidationProblem`, `"ord-999"` returns `NotFound`, and `"ord-1"` returns `Ok<OrderDto>` with `Sku == "AZURE-101"`.
  - `Create_ValidatesPayloadAndStoresOrder` passes `new CreateOrderRequest("ord-2", "", 0m)` and expects a `ValidationProblem` whose `ProblemDetails.Errors` contains **both** `"sku"` and `"amount"`. Then it passes `" DOTNET-10 "` and `99.50m`, asserting `Created<OrderDto>` with `Location == "/orders/ord-2"` and `store["ord-2"].Sku == "DOTNET-10"` (trimmed!).

## Your Guided Mission

Implement both Minimal API handlers in `OrderHandlers.cs`:

1. In `GetById`, check `string.IsNullOrWhiteSpace(id)` first and return `TypedResults.ValidationProblem(...)` with a validation error dictionary (e.g., key `"id"`).
2. Otherwise, look up `id` using `store.TryGetValue(id, out var order)` and return `TypedResults.Ok(order)` if found or `TypedResults.NotFound()` if missing.
3. In `Create`, create a `Dictionary<string, string[]>` to collect **all** validation errors at once: add key `"sku"` when `string.IsNullOrWhiteSpace(request.Sku)` and key `"amount"` when `request.Amount <= 0m`.
4. If `errors.Count > 0`, return `TypedResults.ValidationProblem(errors)`.
5. Otherwise, build an `OrderDto` with `request.Sku.Trim()`, save it to `store[order.Id]`, and return `TypedResults.Created($"/orders/{order.Id}", order)`.
6. Run the tests and confirm all HTTP result types, error keys, trimmed SKU, and `Location` header match.
