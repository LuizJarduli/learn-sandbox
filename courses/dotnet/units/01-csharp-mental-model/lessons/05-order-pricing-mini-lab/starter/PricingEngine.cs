namespace LearnSandbox.Dotnet.Unit01.MiniLab;

public static class PricingEngine
{
    public static PriceQuote Quote(OrderRequest request)
    {
        // Fix: validate lines, compute subtotal, apply tier+coupon discount (capped at 0.25m), apply regional tax, and round.
        return new PriceQuote(0m, 0m, 0m, 0m);
    }
}
