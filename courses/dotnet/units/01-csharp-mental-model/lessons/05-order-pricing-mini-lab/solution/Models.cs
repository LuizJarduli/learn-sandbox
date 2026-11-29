namespace LearnSandbox.Dotnet.Unit01.MiniLab;

public enum CustomerTier
{
    Standard,
    Gold,
    Enterprise,
}

public sealed record OrderLine(string Sku, decimal UnitPrice, int Quantity)
{
    public decimal LineTotal => UnitPrice * Quantity;
}

public sealed record OrderRequest(
    CustomerTier Tier,
    string Region,
    IReadOnlyList<OrderLine> Lines,
    string? CouponCode = null);

public sealed record PriceQuote(
    decimal Subtotal,
    decimal DiscountAmount,
    decimal TaxAmount,
    decimal Total);
