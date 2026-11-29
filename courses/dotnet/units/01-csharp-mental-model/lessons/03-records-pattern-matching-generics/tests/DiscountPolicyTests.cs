using LearnSandbox.Dotnet.Unit01;
using Xunit;

public class DiscountPolicyTests
{
    [Theory]
    [InlineData(PlanTier.Free, 50, 0.00)]
    [InlineData(PlanTier.Pro, 4, 0.05)]
    [InlineData(PlanTier.Pro, 10, 0.15)]
    [InlineData(PlanTier.Enterprise, 5, 0.20)]
    [InlineData(PlanTier.Enterprise, 12, 0.25)]
    public void ComputeDiscountRate_MatchesTierAndSeats(PlanTier tier, int seats, double expected)
    {
        var sub = new Subscription("acct-1", tier, seats);
        Assert.Equal((decimal)expected, DiscountPolicy.ComputeDiscountRate(sub));
    }

    [Fact]
    public void UpgradeSeats_PreservesImmutabilityAndValidatesNegativeInput()
    {
        var original = new Subscription("acct-1", PlanTier.Pro, 5);
        var upgraded = DiscountPolicy.UpgradeSeats(original, 5);

        Assert.Equal(5, original.Seats);
        Assert.Equal(10, upgraded.Seats);
        Assert.Equal(new Subscription("acct-1", PlanTier.Pro, 10), upgraded);
        Assert.Throws<ArgumentOutOfRangeException>(() => DiscountPolicy.UpgradeSeats(original, -1));
    }

    [Fact]
    public void ResultBox_BuildsSuccessAndFailureStates()
    {
        var ok = ResultBox<int>.Ok(42);
        var fail = ResultBox<int>.Fail("invalid");

        Assert.True(ok.IsSuccess);
        Assert.Equal(42, ok.Value);
        Assert.False(fail.IsSuccess);
        Assert.Equal("invalid", fail.Error);
    }
}
