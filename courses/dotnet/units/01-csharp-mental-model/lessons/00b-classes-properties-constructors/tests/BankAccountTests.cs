using Xunit;

namespace LearnSandbox.ClassesFundamentals;

public class BankAccountTests
{
    [Fact]
    public void Constructor_TrimsOwnerAndSetsInitialBalance()
    {
        IBankAccount account = new BankAccount("  Ana Silva ", 250.00m);
        Assert.Equal("Ana Silva", account.Owner);
        Assert.Equal(250.00m, account.Balance);
    }

    [Fact]
    public void Constructor_RejectsBlankOwnerOrNegativeBalance()
    {
        Assert.Throws<ArgumentException>(() => new BankAccount("   ", 10m));
        Assert.Throws<ArgumentOutOfRangeException>(() => new BankAccount("Ana", -1m));
    }

    [Fact]
    public void Deposit_IncreasesBalanceAndRejectsNonPositiveAmounts()
    {
        var account = new BankAccount("Ana", 100.00m);
        account.Deposit(45.50m);
        Assert.Equal(145.50m, account.Balance);
        Assert.Throws<ArgumentOutOfRangeException>(() => account.Deposit(0m));
    }

    [Fact]
    public void TryWithdraw_ReturnsFalseWhenInsufficientFundsAndSubtractsWhenAvailable()
    {
        var account = new BankAccount("Ana", 100.00m);
        Assert.False(account.TryWithdraw(150.00m));
        Assert.Equal(100.00m, account.Balance);

        Assert.True(account.TryWithdraw(40.00m));
        Assert.Equal(60.00m, account.Balance);
        Assert.Throws<ArgumentOutOfRangeException>(() => account.TryWithdraw(-5m));
    }
}
