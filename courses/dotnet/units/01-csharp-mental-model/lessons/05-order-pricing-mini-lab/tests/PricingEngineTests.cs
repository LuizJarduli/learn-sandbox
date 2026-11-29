using LearnSandbox.Dotnet.Unit01.MiniLab;
using Xunit;

public class PricingEngineTests
{
    [Fact]
    public void Quote_ComputesStandardOrderWithRegionalTax()
    {
        var request = new OrderRequest(
            CustomerTier.Standard,
            "BR",
            [new OrderLine("SDK-PRO", 100.00m, 2)]);

        var quote = PricingEngine.Quote(request);

        Assert.Equal(200.00m, quote.Subtotal);
        Assert.Equal(0.00m, quote.DiscountAmount);
        Assert.Equal(24.00m, quote.TaxAmount);
        Assert.Equal(224.00m, quote.Total);
    }

    [Fact]
    public void Quote_CapsCombinedTierAndCouponDiscountAtTwentyFivePercent()
    {
        var request = new OrderRequest(
            CustomerTier.Enterprise,
            "US",
            [new OrderLine("ENT-SEAT", 100.00m, 1)],
            CouponCode: "dev10");

        var quote = PricingEngine.Quote(request);

        Assert.Equal(100.00m, quote.Subtotal);
        Assert.Equal(25.00m, quote.DiscountAmount);
        Assert.Equal(6.00m, quote.TaxAmount);
        Assert.Equal(81.00m, quote.Total);
    }

    [Fact]
    public void Quote_AppliesGoldTierAndCouponAdditiveWhenBelowCap()
    {
        var request = new OrderRequest(
            CustomerTier.Gold,
            "EU",
            [new OrderLine("MOD-1", 50.00m, 2)],
            CouponCode: "DEV10");

        var quote = PricingEngine.Quote(request);

        Assert.Equal(100.00m, quote.Subtotal);
        Assert.Equal(20.00m, quote.DiscountAmount);
        Assert.Equal(16.00m, quote.TaxAmount);
        Assert.Equal(96.00m, quote.Total);
    }

    [Fact]
    public void Quote_RejectsUnknownCouponOrRegion()
    {
        var badCoupon = new OrderRequest(
            CustomerTier.Standard,
            "US",
            [new OrderLine("A", 10m, 1)],
            CouponCode: "FREE99");

        var badRegion = new OrderRequest(
            CustomerTier.Standard,
            "JP",
            [new OrderLine("A", 10m, 1)]);

        Assert.Throws<ArgumentException>(() => PricingEngine.Quote(badCoupon));
        Assert.Throws<ArgumentOutOfRangeException>(() => PricingEngine.Quote(badRegion));
    }

    [Fact]
    public void Quote_RejectsEmptyLinesOrInvalidQuantity()
    {
        var empty = new OrderRequest(CustomerTier.Standard, "US", []);
        var zeroQty = new OrderRequest(CustomerTier.Standard, "US", [new OrderLine("A", 10m, 0)]);

        Assert.Throws<ArgumentException>(() => PricingEngine.Quote(empty));
        Assert.Throws<ArgumentOutOfRangeException>(() => PricingEngine.Quote(zeroQty));
    }
}
