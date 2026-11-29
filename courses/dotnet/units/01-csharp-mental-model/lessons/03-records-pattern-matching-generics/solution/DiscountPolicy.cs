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
    public static ResultBox<T> Fail(string error) => new(false, default, error);
}

public static class DiscountPolicy
{
    public static decimal ComputeDiscountRate(Subscription sub) => sub switch
    {
        { Tier: PlanTier.Free } => 0.00m,
        { Tier: PlanTier.Pro, Seats: >= 10 } => 0.15m,
        { Tier: PlanTier.Pro } => 0.05m,
        { Tier: PlanTier.Enterprise, Seats: >= 10 } => 0.25m,
        { Tier: PlanTier.Enterprise } => 0.20m,
        _ => throw new ArgumentOutOfRangeException(nameof(sub), "Unsupported plan tier"),
    };

    public static Subscription UpgradeSeats(Subscription sub, int extraSeats)
    {
        if (extraSeats < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(extraSeats), "Extra seats cannot be negative");
        }

        return sub with { Seats = sub.Seats + extraSeats };
    }
}
