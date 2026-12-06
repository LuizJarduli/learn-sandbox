# Reference: Minimal APIs, Routing & `TypedResults`

**Namespaces:** `Microsoft.AspNetCore.Builder`, `Microsoft.AspNetCore.Http`, `Microsoft.AspNetCore.Http.HttpResults`

## Route Mapping & Parameter Binding Sources

| API / Parameter Source | Example | Behavior |
|---|---|---|
| `app.MapGroup("/prefix")` | `var group = app.MapGroup("/products");` | Shares route prefix, filters, tags, and auth across endpoints |
| `MapGet` / `MapPost` / `MapPut` / `MapDelete` | `group.MapGet("/{id}", Handler)` | Maps HTTP verb + route template to static/lambda handler |
| Route parameter | `string id` with `"/{id}"` (or `Guid id` with `"/{id:guid}"`) | Bound from URL segments; constraints return `404` on mismatch |
| Query string | `int page = 1` or `[FromQuery] string? q` | Bound automatically for primitive/parseable types |
| JSON body | `CreateProductInput input` on `POST`/`PUT` | Deserialized from request JSON (`400` if malformed JSON) |
| DI service & special types | `IProductStore store, CancellationToken ct` | Resolved from DI container or `HttpContext` automatically |

## `TypedResults` Factory Methods & `Results<...>` Unions

| Factory Call | Concrete `IResult` Type | Status Code & Payload |
|---|---|---|
| `TypedResults.Ok(value)` | `Ok<T>` | `200 OK` with JSON body |
| `TypedResults.Created(uri, value)` | `Created<T>` | `201 Created` + `Location` header + JSON body |
| `TypedResults.NoContent()` | `NoContent` | `204 No Content` |
| `TypedResults.ValidationProblem(errors)` | `ValidationProblem` | `400 Bad Request` (`HttpValidationProblemDetails` RFC 9457) |
| `TypedResults.NotFound()` | `NotFound` | `404 Not Found` |
| `TypedResults.Conflict(error)` | `Conflict<T>` | `409 Conflict` with optional payload |
| `Results<T1, T2, ...>` (up to 6 types) | Implements `IResult`, `INestedHttpResult` | Compile-time verified union; emits OpenAPI metadata automatically |

## Copy-Pasteable Patterns

### 1. Route Group + `Results<...>` Handler with Multi-Field Validation

```csharp
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;

public sealed record ProductItem(string Code, string Name, decimal UnitPrice);
public sealed record CreateProductInput(string Code, string Name, decimal UnitPrice);

// Program.cs:
var catalog = app.MapGroup("/products").WithTags("Catalog");
catalog.MapGet("/{code}", CatalogHandlers.GetByCode);
catalog.MapPost("/", CatalogHandlers.Create);

public static class CatalogHandlers
{
    public static Results<Ok<ProductItem>, NotFound, ValidationProblem> GetByCode(
        string code,
        IReadOnlyDictionary<string, ProductItem> store)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["code"] = ["Product code is required."],
            });
        }

        return store.TryGetValue(code, out var item)
            ? TypedResults.Ok(item)
            : TypedResults.NotFound();
    }

    public static Results<Created<ProductItem>, ValidationProblem> Create(
        CreateProductInput input,
        IDictionary<string, ProductItem> store)
    {
        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(input.Name))
            errors["name"] = ["Product name is required."];
        if (input.UnitPrice <= 0m)
            errors["unitPrice"] = ["Unit price must be positive."];

        if (errors.Count > 0)
            return TypedResults.ValidationProblem(errors);

        var item = new ProductItem(input.Code.Trim(), input.Name.Trim(), input.UnitPrice);
        store[item.Code] = item;
        return TypedResults.Created($"/products/{item.Code}", item);
    }
}
```

### 2. Inspecting `Results<...>` Directly in xUnit

```csharp
var response = CatalogHandlers.Create(new CreateProductInput("P-1", "SSD", 199.90m), store);
var created = Assert.IsType<Created<ProductItem>>(response.Result);
Assert.Equal("/products/P-1", created.Location);
Assert.Equal(199.90m, created.Value!.UnitPrice);
```

## Common Production Gotchas

- **Using `Results.*` with `IResult` return types:** `Results.Ok(...)` returns an internal type and erases OpenAPI status codes. Prefer `TypedResults.*` paired with `Results<T1, T2, ...>`.
- **Returning on the first invalid field:** Returning immediately on the first `if` forces clients to play whack-a-mole. Collect all field errors into `Dictionary<string, string[]>` before returning `TypedResults.ValidationProblem(errors)`.
- **Using `double` or `float` for currency:** Binary floating-point types introduce rounding drift (`0.1 + 0.2 != 0.3`). Always use `decimal` with the `m` suffix (`0m`, `19.99m`).
- **Missing `TryGetValue` check:** Indexing `store[id]` directly throws `KeyNotFoundException` (`500`) instead of cleanly returning `TypedResults.NotFound()`.
