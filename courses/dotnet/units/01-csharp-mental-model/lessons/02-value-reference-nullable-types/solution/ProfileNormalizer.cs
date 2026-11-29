namespace LearnSandbox.Dotnet.Unit01;

public struct WalletBalance
{
    public int Cents { get; set; }

    public WalletBalance(int cents)
    {
        Cents = cents;
    }
}

public static class ProfileNormalizer
{
    public static WalletBalance WithBonusCents(WalletBalance balance, int bonusCents)
    {
        return new WalletBalance(balance.Cents + bonusCents);
    }

    public static string FormatDisplayName(string? nickname, string fallback)
    {
        var chosen = string.IsNullOrWhiteSpace(nickname) ? fallback : nickname;
        return chosen.Trim().ToUpperInvariant();
    }
}
