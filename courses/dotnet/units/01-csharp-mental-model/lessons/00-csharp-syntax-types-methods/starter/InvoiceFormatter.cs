namespace LearnSandbox.CSharpBasics;

public static class InvoiceFormatter
{
    // TODO 1: Trim and uppercase `sku`, compute `decimal total = unitPrice * quantity`,
    // and return FormattableString.Invariant($"{normalizedSku} x{quantity} = ${total:0.00}").
    public static string FormatInvoiceLine(string sku, decimal unitPrice, int quantity)
    {
        throw new NotImplementedException("Implement FormatInvoiceLine using string interpolation.");
    }

    // TODO 2: Apply 15% discount when quantity >= 20, 10% when quantity >= 10, else 0%.
    // Round to 2 decimal places using Math.Round(value, 2, MidpointRounding.AwayFromZero).
    public static decimal ApplyVolumeDiscount(decimal subtotal, int quantity)
    {
        throw new NotImplementedException("Implement ApplyVolumeDiscount using decimal arithmetic.");
    }
}
