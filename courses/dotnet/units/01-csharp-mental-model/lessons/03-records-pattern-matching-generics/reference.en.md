# Records, Pattern Matching & Generics: .NET 10 Reference

Quick-reference digest for `record` declarations, `with` expressions, `switch` expression patterns, and generic `<T>` types.

---

## 1. `record` vs `record struct` vs `class`

| Feature | `class` | `sealed record` (`record class`) | `readonly record struct` |
|---|---|---|---|
| Kind | Reference type (heap) | Reference type (heap) | Value type (inline) |
| Default equality (`==`, `Equals`) | Reference identity | **Value-based** (all properties) | **Value-based** (all properties) |
| `with` expression support | No | **Yes** (non-destructive copy) | **Yes** (non-destructive copy) |
| `ToString()` output | Type name only | `Type { Prop = val, ... }` | `Type { Prop = val, ... }` |
| Positional parameters | Primary constructor only | Generates `init` properties + `Deconstruct` | Generates `init` properties (with `readonly`) |

```csharp
public enum FreightMode { Ground, Air }

public sealed record Parcel(string TrackingId, FreightMode Mode, int WeightKg);

var original = new Parcel("PKG-90", FreightMode.Ground, 5);
var upgraded = original with { Mode = FreightMode.Air };
bool same = original == new Parcel("PKG-90", FreightMode.Ground, 5); // true
```

---

## 2. `switch` Expressions & Pattern Catalog

```csharp
public static decimal CalculateFreight(Parcel parcel) => parcel switch
{
    { Mode: FreightMode.Air, WeightKg: >= 20 } => 95.00m,
    { Mode: FreightMode.Air }                  => 45.00m,
    { Mode: FreightMode.Ground, WeightKg: > 0 } => 18.00m,
    _ => throw new ArgumentOutOfRangeException(nameof(parcel), "Invalid parcel"),
};
```

| Pattern Form | Example | Matches When |
|---|---|---|
| Constant pattern | `0`, `FreightMode.Air`, `null` | Exact constant match |
| Relational pattern | `>= 10`, `< 0`, `> 0` | Numeric or `IComparable` comparison |
| Logical combinator | `>= 1 and <= 10`, `not null` | Combines or negates patterns (`and`, `or`, `not`) |
| Property pattern | `{ Mode: FreightMode.Air, WeightKg: >= 20 }` | Non-null input with matching property patterns |
| Type / declaration pattern | `string s when s.Length > 0` | Runtime type match with optional `when` guard |
| Discard pattern | `_` | Catch-all fallback arm (always matches) |

---

## 3. Generics `<T>`, `default`, and Target-Typed `new(...)`

```csharp
public sealed record ApiResult<T>(bool IsOk, T? Data, string? ErrorMessage)
{
    public static ApiResult<T> Success(T data) => new(true, data, null);
    public static ApiResult<T> Failure(string error) => new(false, default, error);
}
```

| Construct | Meaning |
|---|---|
| `TypeName<T>` | Parameterizes a `class`, `record`, `struct`, `interface`, or method by type `T` |
| `new(args...)` | Target-typed `new`: infers `ApiResult<T>` from the method/variable type |
| `default` / `default(T)` | `null` for reference types; zeroed value (`0`, `false`) for value types |
| `where T : notnull` / `class` / `struct` | Generic type constraints enforced at compile time |

---

## 4. Production Gotchas

- **Arm ordering (`CS8510`):** `switch` expressions evaluate top-to-bottom. A general arm (`{ Mode: FreightMode.Air }`) placed above `{ Mode: FreightMode.Air, WeightKg: >= 20 }` shadows the specific arm and triggers a compile error (`CS8510`).
- **Mutable collections inside a `record`:** `record` value equality compares collection properties (like `List<T>`) by **reference**, not element-by-element. Prefer `IReadOnlyList<T>` or `ImmutableArray<T>` and avoid mutating list contents after construction.
- **Unsealed domain records:** Prefer `public sealed record` unless inheritance is explicitly designed — inheritance complicates `Equals` symmetry in polymorphic hierarchies.
