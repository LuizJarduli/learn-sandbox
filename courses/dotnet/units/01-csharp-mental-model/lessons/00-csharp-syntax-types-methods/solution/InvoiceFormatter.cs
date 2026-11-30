namespace LearnSandbox.CSharpBasics;

public static class InvoiceFormatter
{
    public static string FormatInvoiceLine(string sku, decimal unitPrice, int quantity)
    {
        string normalizedSku = sku.Trim().ToUpperInvariant();
        decimal total = unitPrice * quantity;
        return FormattableString.Invariant($"{normalizedSku} x{quantity} = ${total:0.00}");
    }

    public static decimal ApplyVolumeDiscount(decimal subtotal, int quantity)
    {
        decimal discountRate = 0.00m;
        if (quantity >= 20)
        {
            discountRate = 0.15m;
        }
        else if (quantity >= 10)
        {
            discountRate = 0.10m;
        }

        decimal discounted = subtotal * (1.00m - discountRate);
        return Math.Round(discounted, 2, MidpointRounding.AwayFromZero);
    }
}
