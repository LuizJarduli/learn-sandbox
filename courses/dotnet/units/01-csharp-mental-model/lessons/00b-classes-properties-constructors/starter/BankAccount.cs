namespace LearnSandbox.ClassesFundamentals;

public interface IBankAccount
{
    string Owner { get; }
    decimal Balance { get; }
    void Deposit(decimal amount);
    bool TryWithdraw(decimal amount);
}

public class BankAccount : IBankAccount
{
    public string Owner { get; }
    public decimal Balance { get; private set; }

    public BankAccount(string owner, decimal initialBalance)
    {
        // TODO 1: Guard against null/whitespace owner (ArgumentException)
        // and negative initialBalance (ArgumentOutOfRangeException).
        // Then assign Owner = owner.Trim() and Balance = initialBalance.
        Owner = string.Empty;
        Balance = 0m;
    }

    public void Deposit(decimal amount)
    {
        // TODO 2: Reject amount <= 0 with ArgumentOutOfRangeException, then add to Balance.
        throw new NotImplementedException("Implement Deposit.");
    }

    public bool TryWithdraw(decimal amount)
    {
        // TODO 3: Reject amount <= 0 with ArgumentOutOfRangeException.
        // Return false if amount > Balance; otherwise subtract and return true.
        throw new NotImplementedException("Implement TryWithdraw.");
    }
}
