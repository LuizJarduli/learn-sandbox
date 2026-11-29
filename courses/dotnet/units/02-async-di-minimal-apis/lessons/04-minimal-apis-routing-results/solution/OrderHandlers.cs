using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;

namespace LearnSandbox.Dotnet.Unit02;

public sealed record OrderDto(string Id, string Sku, decimal Amount);

public sealed record CreateOrderRequest(string Id, string Sku, decimal Amount);

public static class OrderHandlers
{
    public static Results<Ok<OrderDto>, NotFound, ValidationProblem> GetById(
        string id,
        IReadOnlyDictionary<string, OrderDto> store)
    {
        if (string.IsNullOrWhiteSpace(id))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["id"] = ["Order id is required."],
            });
        }

        return store.TryGetValue(id, out var order)
            ? TypedResults.Ok(order)
            : TypedResults.NotFound();
    }

    public static Results<Created<OrderDto>, ValidationProblem> Create(
        CreateOrderRequest request,
        IDictionary<string, OrderDto> store)
    {
        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(request.Sku))
        {
            errors["sku"] = ["SKU is required."];
        }
        if (request.Amount <= 0m)
        {
            errors["amount"] = ["Amount must be greater than zero."];
        }

        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var order = new OrderDto(request.Id, request.Sku.Trim(), request.Amount);
        store[order.Id] = order;
        return TypedResults.Created($"/orders/{order.Id}", order);
    }
}
