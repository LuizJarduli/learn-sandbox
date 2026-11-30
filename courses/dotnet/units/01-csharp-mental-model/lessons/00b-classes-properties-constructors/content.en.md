# Classes, Properties, Constructors & Interfaces

In the last lesson we wrote standalone `static` functions. Real `.NET` systems, however, organize business rules and state inside **classes** behind clean **interfaces**. If you've written TypeScript classes, C# adds one killer feature you'll immediately love: **first-class properties** with asymmetric access (`{ get; private set; }`) that protect your domain invariants at compile time.

---

## 1. Anatomy of a Class & Auto-Properties

In TypeScript, you often write public fields or verbose getter/setter methods. In C#, you use **auto-properties**:

```csharp
namespace Inventory.Domain;

public class WarehouseBin
{
    // Read-only after construction (`get;` only — backed by an immutable field)
    public string Code { get; }

    // Anyone can read `Quantity`, ONLY methods inside WarehouseBin can modify it!
    public int Quantity { get; private set; }

    // Constructor runs when someone calls `new WarehouseBin("A-01", 10)`
    public WarehouseBin(string code, int initialQuantity)
    {
        if (string.IsNullOrWhiteSpace(code))
            throw new ArgumentException("Bin code is required.", nameof(code));

        if (initialQuantity < 0)
            throw new ArgumentOutOfRangeException(nameof(initialQuantity), "Cannot start negative.");

        Code = code.Trim().ToUpperInvariant();
        Quantity = initialQuantity;
    }

    public void Restock(int count)
    {
        if (count <= 0)
            throw new ArgumentOutOfRangeException(nameof(count), "Restock must be positive.");

        Quantity += count;
    }
}
```

Compare the three most common property patterns you'll see in C# codebases:

| Declaration | Who can read? | Who can write? | When seniors use it |
|---|---|---|---|
| `public string Id { get; }` | Anyone | Constructor only | Identity & immutable inputs |
| `public decimal Balance { get; private set; }` | Anyone | Methods on this class only | Protected state (balances, status) |
| `public string Label { get; init; }` | Anyone | Constructor or `new { Label = "..." }` | Immutable DTOs & config objects |
| `public string Name { get; set; }` | Anyone | Anyone, anytime | Rare — mostly EF Core / form models |

---

## 2. Interfaces: Naming & Implementing Contracts

In C#, interfaces always start with a capital **`I`** (`IBankAccount`, `IOrderRepository`, `ILogger`). Unlike TypeScript's structural typing ("if it has the same shape, it fits"), C# interfaces are **nominal** — a class must explicitly declare `: IInterfaceName`:

```csharp
public interface IInventoryItem
{
    string Code { get; }
    int Quantity { get; }
    void Restock(int count);
}

// Explicit contract implementation using `:`
public class WarehouseBin : IInventoryItem
{
    public string Code { get; }
    public int Quantity { get; private set; }
    // ...must implement every member declared in IInventoryItem
}
```

Why does this matter? Later in Unit 02 (Dependency Injection), ASP.NET Core wires `services.AddScoped<IBankAccount, BankAccount>()` and tests can pass lightweight fakes without touching real databases!

---

## 3. Guard Clauses & `Try*` Pattern

Seniors protect object state using two idiomatic C# patterns:
1. **Guard Clauses with `throw`** for **programmer errors / invalid arguments** (e.g., depositing `-$50`, or passing an empty account owner):
   ```csharp
   if (amount <= 0)
       throw new ArgumentOutOfRangeException(nameof(amount), "Amount must be positive.");
   ```
   Notice `nameof(amount)` — the compiler verifies the parameter name so it never goes stale during refactoring!
2. **`bool TryDoSomething(...)`** for **expected business rejections** (e.g., withdrawing more money than the account currently holds — not an exception, just a normal `false` outcome!):
   ```csharp
   public bool TryWithdraw(decimal amount)
   {
       if (amount <= 0)
           throw new ArgumentOutOfRangeException(nameof(amount));

       if (amount > Balance)
           return false; // Business rule: insufficient funds (don't crash!)

       Balance -= amount;
       return true;
   }
   ```

> **Senior Watch-Out — Public Setters Break Domain Invariants**
> Never expose `public decimal Balance { get; set; }` on a domain entity!
>
> ```csharp
> // ❌ Avoid: any caller anywhere can bypass validation and set Balance = -9999m
> public decimal Balance { get; set; }
>
> // ✅ Prefer: read-only outside, controlled mutation through domain methods
> public decimal Balance { get; private set; }
> ```

---

## 4. Guided Tour of the Starter Code

Open `BankAccount.cs` on the right:
- `IBankAccount` is already defined at the top of the file so you can see the exact contract (`Owner`, `Balance`, `Deposit`, `TryWithdraw`).
- `BankAccount : IBankAccount` has the class skeleton with TODOs for the constructor, `Deposit`, and `TryWithdraw`.
- `BankAccountTests.cs` verifies construction, trimming `Owner`, rejecting negative inputs, depositing, and handling both successful and insufficient-funds withdrawals.

## 5. Your Guided Mission (`BankAccount.cs`)

Complete `BankAccount`:
1. **Constructor `BankAccount(string owner, decimal initialBalance)`**:
   - Throw `ArgumentException` if `string.IsNullOrWhiteSpace(owner)`.
   - Throw `ArgumentOutOfRangeException` if `initialBalance < 0`.
   - Assign `Owner = owner.Trim();` and `Balance = initialBalance;`.
2. **`Deposit(decimal amount)`**:
   - Throw `ArgumentOutOfRangeException` if `amount <= 0`.
   - Add `amount` to `Balance`.
3. **`TryWithdraw(decimal amount)`**:
   - Throw `ArgumentOutOfRangeException` if `amount <= 0`.
   - If `amount > Balance`, leave `Balance` unchanged and return `false`.
   - Otherwise subtract `amount` from `Balance` and return `true`.

Click **Run Tests** to verify your object encapsulation and guard clauses!
