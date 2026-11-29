# Records, Pattern Matching & Generics

Unions discriminadas e cópias com spread em TypeScript (`{ ...user, role: 'admin' }`) mapeiam direto para **`record`** e **expressões `with`** em C#, com um superpoder extra: **igualdade por valor** nativa.

```csharp
public record PlanQuote(PlanTier Tier, int Seats);
var upgraded = quote with { Seats = quote.Seats + 5 };
```

## Sua Tarefa (`DiscountPolicy.cs`)

Implemente três pontos:
1. `ComputeDiscountRate(Subscription sub)` usando `switch` expression:
   - `PlanTier.Free` -> `0.00m`
   - `PlanTier.Pro` com `Seats >= 10` -> `0.15m`, caso contrário `PlanTier.Pro` -> `0.05m`
   - `PlanTier.Enterprise` com `Seats >= 10` -> `0.25m`, caso contrário `PlanTier.Enterprise` -> `0.20m`
2. `UpgradeSeats(Subscription sub, int extraSeats)` retornando um novo `Subscription` com `with` (`Seats = sub.Seats + extraSeats`), lançando `ArgumentOutOfRangeException` se `extraSeats < 0`.
3. Wrapper genérico `ResultBox<T>`: implemente `ResultBox<T>.Ok(T value)` e `ResultBox<T>.Fail(string error)`.
