using LearnSandbox.Dotnet.Unit01;
using Xunit;

public class ProfileNormalizerTests
{
    [Fact]
    public void WithBonusCents_ReturnsUpdatedStructValue()
    {
        var initial = new WalletBalance(1000);
        var updated = ProfileNormalizer.WithBonusCents(initial, 250);

        Assert.Equal(1000, initial.Cents);
        Assert.Equal(1250, updated.Cents);
    }

    [Fact]
    public void FormatDisplayName_UsesFallbackWhenNullOrWhitespace()
    {
        Assert.Equal("GUEST", ProfileNormalizer.FormatDisplayName(null, " guest "));
        Assert.Equal("GUEST", ProfileNormalizer.FormatDisplayName("   ", "guest"));
    }

    [Fact]
    public void FormatDisplayName_TrimsAndUppercasesNickname()
    {
        Assert.Equal("LUIZ", ProfileNormalizer.FormatDisplayName("  luiz ", "guest"));
    }
}
