# Records, Pattern Matching & Generics

## 1. Why This Matters on a Real Team

Modern `.NET` backends don't mutate sprawling classes by hand or nest five levels of `if`/`else if` blocks for pricing and workflow rules. Instead, senior teams model domain snapshots with **immutable `record` types**, branch on structured state with **exhaustive `switch` expressions**, and reuse container shapes like `Result<T>` via **generics**. Together, these three C# features eliminate accidental state mutation, shrink boilerplate by half, and make business-rule tables read like a clean specification during code review.

---

## 2. Syntax & Concept Walkthrough

### JS/TS → C# 13 Feature Mapping

| Concept | TypeScript / JS | C# 13 / `.NET 10` | Why Seniors Love It |
|---|---|---|---|
| Closed set of options | `type Tier = 'Free' \| 'Pro'` | **`enum PlanTier { Free, Pro }`** | Strongly typed constants (`PlanTier.Pro`) |
| Immutable data object | `readonly` interface + `{ ...obj, x }` | **`sealed record` + `with`** | Concise 1-line declaration + built-in copy |
| Structural equality | Custom `deepEqual(a, b)` | **`a == b` on `record`** | Compares property values out of the box |
| Complex branching | Nested `if` / `else` chains | **`switch` expression** | Returns a value; supports property & range patterns |
| Reusable wrapper | `type Result<T> = ...` | **`record ResultBox<T>`** | Type-safe generic wrapper enforced at runtime too |

### `enum`, `sealed record`, Value Equality & `with`

In lesson `00b`, you wrote a mutable `class BankAccount` with constructors and properties. When you only need an **immutable value snapshot** (DTOs, quotes, subscriptions, events), a **positional `record`** generates the constructor, `init`-only properties, readable `ToString()`, and **value-based equality** automatically:

```csharp
// 1. Named set of discrete values
public enum ShippingSpeed { Standard, Express }

// 2. Positional `sealed record` (`sealed` prevents unintended inheritance)
public sealed record Shipment(string OrderId, ShippingSpeed Speed, int WeightKg);

var s1 = new Shipment("ord-1", ShippingSpeed.Standard, 4);
var s2 = new Shipment("ord-1", ShippingSpeed.Standard, 4);

bool same = s1 == s2; // true! Unlike `class`, records compare VALUES, not memory addresses.

// 3. Non-destructive copy with `with` (like JS `{ ...s1, weightKg: s1.weightKg + 2 }`)
var heavier = s1 with { WeightKg = s1.WeightKg + 2 };
// s1.WeightKg is STILL 4; heavier.WeightKg is 6!
```

### `switch` Expressions & Property Pattern Matching

Unlike a classic `switch` statement, a C# **`switch` expression** evaluates to a value and can inspect **multiple properties and numeric ranges** inside `{ ... }`:

```csharp
public static decimal ShippingFee(Shipment s) => s switch
{
    { Speed: ShippingSpeed.Express, WeightKg: >= 10 } => 35.00m,
    { Speed: ShippingSpeed.Express }                  => 20.00m,
    { Speed: ShippingSpeed.Standard }                 => 10.00m,
    _ => throw new ArgumentOutOfRangeException(nameof(s), "Unsupported speed"),
};
```

Key syntax pieces:
- **`s switch { ... }`**: matches `s` against each arm top-to-bottom.
- **`{ Speed: ..., WeightKg: >= 10 }`**: **property pattern** + **relational pattern** (`>= 10`).
- **`_ => ...`**: the **discard** catch-all arm, ensuring every possible input is handled cleanly.

### Generics `<T>`, `default`, and Target-Typed `new(...)`

Generics parameterize a type by `<T>` so one definition works for `int`, `string`, `Subscription`, or any custom type:

```csharp
public sealed record Outcome<T>(bool IsOk, T? Data, string? Error)
{
    // Target-typed `new(...)` infers `new Outcome<T>(...)` from the return type!
    public static Outcome<T> Success(T data) => new(true, data, null);

    // `default` yields `0` for int, `false` for bool, and `null` for reference types
    public static Outcome<T> Failure(string error) => new(false, default, error);
}
```

---

## 3. Senior Watch-Out (Production Gotcha)

> **Pattern Arm Order Shadows More-Specific Rules**
> A `switch` expression always picks the **first** matching arm from top to bottom. Placing a broad pattern before a narrower one silently shadows (or fails compilation on) the specific tier rule!
>
> ```csharp
> // ❌ Avoid: `{ Tier: PlanTier.Pro }` matches ALL Pro plans, so `Seats: >= 10` is unreachable!
> var rate = sub switch
> {
>     { Tier: PlanTier.Pro } => 0.05m,
>     { Tier: PlanTier.Pro, Seats: >= 10 } => 0.15m, // Compiler error CS8510: unreachable!
>     _ => 0m,
> };
>
> // ✅ Prefer: always order most-specific patterns FIRST, general fallback AFTER
> var rate = sub switch
> {
>     { Tier: PlanTier.Pro, Seats: >= 10 } => 0.15m,
>     { Tier: PlanTier.Pro } => 0.05m,
>     _ => 0m,
> };
> ```

---

## 4. Guided Tour of the Starter Workspace

Inspect `DiscountPolicy.cs` on the right:
- **`PlanTier`** (`enum`) defines `Free`, `Pro`, and `Enterprise`.
- **`Subscription`** is a `public sealed record(string AccountId, PlanTier Tier, int Seats)`.
- **`ResultBox<T>`** is a generic `sealed record` with `Ok(T value)` already working and a subtle bug in `Fail(string error)` (check the `IsSuccess` flag!).
- **`DiscountPolicy`** contains stub implementations of `ComputeDiscountRate(Subscription sub)` and `UpgradeSeats(Subscription sub, int extraSeats)`.
- **`DiscountPolicyTests.cs`** uses xUnit `[Theory]` + `[InlineData]` to verify all 5 tier/seat discount rules, plus `[Fact]` tests for `UpgradeSeats` (immutability, record value equality, negative-input guard) and `ResultBox<int>.Ok` / `.Fail`.

---

## 5. Your Guided Mission (`DiscountPolicy.cs`)

Complete all three parts in `DiscountPolicy.cs`:

1. **Fix `ResultBox<T>.Fail(string error)`**:
   - Return a failure `ResultBox<T>` with `IsSuccess` set to `false`, `Value` set to `default`, and `Error` set to `error`.
2. **Implement `DiscountPolicy.ComputeDiscountRate(Subscription sub)`** using a `switch` expression (remember: specific arms first!):
   - `PlanTier.Free` → `0.00m`
   - `PlanTier.Pro` with `Seats >= 10` → `0.15m`; otherwise `PlanTier.Pro` → `0.05m`
   - `PlanTier.Enterprise` with `Seats >= 10` → `0.25m`; otherwise `PlanTier.Enterprise` → `0.20m`
   - Default discard `_` → throw `ArgumentOutOfRangeException`.
3. **Implement `DiscountPolicy.UpgradeSeats(Subscription sub, int extraSeats)`**:
   - Guard against `extraSeats < 0` by throwing `ArgumentOutOfRangeException(nameof(extraSeats), ...)`.
   - Return a new `Subscription` using `sub with { ... }` with `Seats` increased by `extraSeats`.
4. Click **Run Tests** to verify every `[Theory]` case and `[Fact]` assertion passes!
