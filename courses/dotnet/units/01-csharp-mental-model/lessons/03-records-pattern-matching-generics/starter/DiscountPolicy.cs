namespace LearnSandbox.Dotnet.Unit01;

public enum PlanTier
{
    Free,
    Pro,
    Enterprise,
}

public sealed record Subscription(string AccountId, PlanTier Tier, int Seats);

public sealed record ResultBox<T>(bool IsSuccess, T? Value, string? Error)
{
    public static ResultBox<T> Ok(T value) => new(true, value, null);

    // Fix: return a failure ResultBox with IsSuccess = false.
    public static ResultBox<T> Fail(string error) => new(true, default, error);
}

public static class DiscountPolicy
{
    public static decimal ComputeDiscountRate(Subscription sub)
    {
        // Fix: implement exhaustive property pattern matching.
        return 0m;
    }

    public static Subscription UpgradeSeats(Subscription sub, int extraSeats)
    {
        // Fix: validate extraSeats >= 0 and return a non-destructive copy via `with`.
        return sub;
    }
}
