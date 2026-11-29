namespace LearnSandbox.Dotnet.Unit01.MiniLab;

public static class PricingEngine
{
    private static decimal RoundMoney(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);

    public static PriceQuote Quote(OrderRequest request)
    {
        if (request.Lines.Count == 0)
        {
            throw new ArgumentException("Order must include at least one line item.", nameof(request));
        }

        foreach (var line in request.Lines)
        {
            if (line.Quantity <= 0 || line.UnitPrice < 0m)
            {
                throw new ArgumentOutOfRangeException(nameof(request), $"Invalid line item {line.Sku}.");
            }
        }

        var subtotal = RoundMoney(request.Lines.Sum(line => line.LineTotal));

        var tierRate = request.Tier switch
        {
            CustomerTier.Standard => 0.00m,
            CustomerTier.Gold => 0.10m,
            CustomerTier.Enterprise => 0.18m,
            _ => throw new ArgumentOutOfRangeException(nameof(request.Tier)),
        };

        var couponRate = 0.00m;
        if (!string.IsNullOrWhiteSpace(request.CouponCode))
        {
            if (!string.Equals(request.CouponCode.Trim(), "DEV10", StringComparison.OrdinalIgnoreCase))
            {
                throw new ArgumentException("Invalid coupon code", nameof(request));
            }
            couponRate = 0.10m;
        }

        var combinedRate = Math.Min(0.25m, tierRate + couponRate);
        var discountAmount = RoundMoney(subtotal * combinedRate);
        var taxable = subtotal - discountAmount;

        var taxRate = request.Region.Trim().ToUpperInvariant() switch
        {
            "US" => 0.08m,
            "EU" => 0.20m,
            "BR" => 0.12m,
            _ => throw new ArgumentOutOfRangeException(nameof(request.Region), "Unsupported region"),
        };

        var taxAmount = RoundMoney(taxable * taxRate);
        var total = RoundMoney(taxable + taxAmount);

        return new PriceQuote(subtotal, discountAmount, taxAmount, total);
    }
}
