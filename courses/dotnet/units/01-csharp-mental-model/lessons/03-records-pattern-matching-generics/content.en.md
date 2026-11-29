# Records, Pattern Matching & Generics

TypeScript discriminated unions and spread copies (`{ ...user, role: 'admin' }`) map directly to C# **`record`** types and **`with` expressions**, with one extra superpower: **value-based equality** out of the box.

```csharp
public record PlanQuote(PlanTier Tier, int Seats);
var upgraded = quote with { Seats = quote.Seats + 5 };
```

## Your Task (`DiscountPolicy.cs`)

Implement two pieces:
1. `ComputeDiscountRate(Subscription sub)` using a C# `switch` expression:
   - `PlanTier.Free` -> `0.00m`
   - `PlanTier.Pro` with `Seats >= 10` -> `0.15m`, otherwise `PlanTier.Pro` -> `0.05m`
   - `PlanTier.Enterprise` with `Seats >= 10` -> `0.25m`, otherwise `PlanTier.Enterprise` -> `0.20m`
2. `UpgradeSeats(Subscription sub, int extraSeats)` returning a new `Subscription` via `with` (`Seats = sub.Seats + extraSeats`), throwing `ArgumentOutOfRangeException` if `extraSeats < 0`.
3. `ResultBox<T>` generic wrapper: implement `ResultBox<T>.Ok(T value)` and `ResultBox<T>.Fail(string error)`.
