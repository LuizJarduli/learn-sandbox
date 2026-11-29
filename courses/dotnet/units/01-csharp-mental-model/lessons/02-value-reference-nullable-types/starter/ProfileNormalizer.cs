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
        // Bug: mutating a struct parameter only changes the local copy.
        AddCentsInPlace(balance, bonusCents);
        return balance;
    }

    private static void AddCentsInPlace(WalletBalance copy, int delta)
    {
        copy.Cents += delta;
    }

    public static string FormatDisplayName(string? nickname, string fallback)
    {
        // Bug: calling Trim() when nickname is null throws NullReferenceException.
        return nickname!.Trim().ToUpperInvariant();
    }
}
