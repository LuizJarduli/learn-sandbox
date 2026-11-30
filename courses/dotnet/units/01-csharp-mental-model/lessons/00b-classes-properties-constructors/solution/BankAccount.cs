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
        if (string.IsNullOrWhiteSpace(owner))
        {
            throw new ArgumentException("Owner name is required.", nameof(owner));
        }

        if (initialBalance < 0m)
        {
            throw new ArgumentOutOfRangeException(nameof(initialBalance), "Initial balance cannot be negative.");
        }

        Owner = owner.Trim();
        Balance = initialBalance;
    }

    public void Deposit(decimal amount)
    {
        if (amount <= 0m)
        {
            throw new ArgumentOutOfRangeException(nameof(amount), "Deposit amount must be positive.");
        }

        Balance += amount;
    }

    public bool TryWithdraw(decimal amount)
    {
        if (amount <= 0m)
        {
            throw new ArgumentOutOfRangeException(nameof(amount), "Withdrawal amount must be positive.");
        }

        if (amount > Balance)
        {
            return false;
        }

        Balance -= amount;
        return true;
    }
}
