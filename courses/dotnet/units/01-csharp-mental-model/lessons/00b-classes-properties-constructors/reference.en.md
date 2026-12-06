# Classes, Properties, Constructors & Interfaces: .NET 10 Reference

Quick-reference digest for C# encapsulation, auto-property accessors, nominal `interface` contracts, guard clauses, and the `Try*` pattern.

---

## 1. Class, Constructor & Property Accessors

```csharp
namespace Logistics.Inventory;

public interface IStockLot
{
    string Sku { get; }
    int Available { get; }
    void Receive(int units);
    bool TryReserve(int units);
}

public class StockLot : IStockLot
{
    public string Sku { get; }
    public int Available { get; private set; }

    public StockLot(string sku, int initialUnits)
    {
        if (string.IsNullOrWhiteSpace(sku))
            throw new ArgumentException("SKU cannot be blank.", nameof(sku));
        if (initialUnits < 0)
            throw new ArgumentOutOfRangeException(nameof(initialUnits), "Cannot start negative.");

        Sku = sku.Trim().ToUpperInvariant();
        Available = initialUnits;
    }

    public void Receive(int units)
    {
        if (units <= 0)
            throw new ArgumentOutOfRangeException(nameof(units), "Units must be positive.");
        Available += units;
    }

    public bool TryReserve(int units)
    {
        if (units <= 0)
            throw new ArgumentOutOfRangeException(nameof(units), "Units must be positive.");
        if (units > Available)
            return false;

        Available -= units;
        return true;
    }
}
```

---

## 2. Auto-Property Access Matrix

| Declaration | Read Access | Write Access | Typical Use |
|---|---|---|---|
| `public string Id { get; }` | Public | Constructor only | Identity, immutable dependencies |
| `public int Count { get; private set; }` | Public | Methods inside this class | Encapsulated domain state |
| `public int Limit { get; protected set; }` | Public | This class & subclasses | Base-class controlled state |
| `public string Tag { get; init; }` | Public | Constructor or object initializer `{ Tag = "a" }` | Immutable DTOs & options |
| `public string Name { get; set; }` | Public | Any caller, anytime | Serializer/ORM models only |

---

## 3. Nominal Interfaces (`I*`)

- C# interfaces are **nominal**, not structural: a class must declare `: IContract` even if its member signatures already match.
- Interface names begin with `I` (`IStockLot`, `IClock`, `IPaymentGateway`).
- Every interface member implemented implicitly must be `public` on the implementing class.
- Interface members have no access modifier in the interface body (implicitly `public`).

---

## 4. Guard Clauses & Standard Exceptions vs `Try*`

| Condition | Pattern | API / Exception |
|---|---|---|
| Null object reference | Guard throw | `ArgumentNullException.ThrowIfNull(arg)` |
| Null, empty, or whitespace `string` | Guard throw | `if (string.IsNullOrWhiteSpace(s)) throw new ArgumentException(..., nameof(s))` |
| Numeric argument out of domain (`<= 0`, `< 0`) | Guard throw | `ArgumentOutOfRangeException` (`nameof(param)`) |
| Invalid state for current object lifecycle | Guard throw | `InvalidOperationException` |
| Expected business rejection (e.g., low stock) | Return `bool` | `bool TryReserve(int units)` (no mutation on `false`) |

> Modern `.NET 8+` / `.NET 10` helpers on `ArgumentOutOfRangeException`: `ThrowIfNegative(val)`, `ThrowIfNegativeOrZero(val)`, `ThrowIfZero(val)`, and `ArgumentException.ThrowIfNullOrWhiteSpace(s)`.

---

## 5. Production Gotchas

- **Exposing `{ get; set; }` on domain entities:** Public setters let any caller bypass constructor and method validation (`lot.Available = -50;`). Use `{ get; private set; }` and mutate through domain methods.
- **Throwing exceptions for normal business outcomes:** Using exceptions for expected cases like "insufficient stock" or "cache miss" hurts throughput and clutters telemetry; reserve exceptions for invalid arguments or broken invariants and use `Try*` for expected rejections.
- **Hardcoding parameter name strings:** Always pass `nameof(paramName)` to `ArgumentException` / `ArgumentOutOfRangeException` so renames stay refactor-safe.
