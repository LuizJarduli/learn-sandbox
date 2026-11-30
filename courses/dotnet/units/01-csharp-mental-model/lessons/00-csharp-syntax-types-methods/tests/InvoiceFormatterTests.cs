using Xunit;

namespace LearnSandbox.CSharpBasics;

public class InvoiceFormatterTests
{
    [Fact]
    public void FormatInvoiceLine_NormalizesSkuAndFormatsTwoDecimals()
    {
        string line = InvoiceFormatter.FormatInvoiceLine("  pro-seat ", 19.5m, 2);
        Assert.Equal("PRO-SEAT x2 = $39.00", line);
    }

    [Fact]
    public void ApplyVolumeDiscount_KeepsOriginalPriceBelowTenUnits()
    {
        decimal result = InvoiceFormatter.ApplyVolumeDiscount(149.95m, 5);
        Assert.Equal(149.95m, result);
    }

    [Fact]
    public void ApplyVolumeDiscount_AppliesTenPercentAtTenUnits()
    {
        decimal result = InvoiceFormatter.ApplyVolumeDiscount(200.00m, 10);
        Assert.Equal(180.00m, result);
    }

    [Fact]
    public void ApplyVolumeDiscount_AppliesFifteenPercentAtTwentyUnitsWithRounding()
    {
        decimal result = InvoiceFormatter.ApplyVolumeDiscount(99.99m, 25);
        Assert.Equal(84.99m, result);
    }
}
